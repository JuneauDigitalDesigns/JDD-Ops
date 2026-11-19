import Anthropic from '@anthropic-ai/sdk';
import { BUILT_IN_VERTICALS, type CopyBrief } from '@jdd/schema';
import type { SiteContent } from '@/data/site';
import { getAnthropicKey } from '@/lib/anthropic';
import { buildCopySchema, ALL_SECTIONS, type Section, type CopyResult } from '@/lib/copy-schema';
import { resolveBrief } from '@/lib/copy-brief/resolve';
import { compileBriefPrompt } from '@/lib/copy-brief/compile-brief';
import { chunkSections } from '@/lib/copy-brief/chunking';
import { editsFrom } from '@/lib/copy-brief/grounded';
import { presetFor } from '@/lib/verticals';
import { applyGeneratedCopy } from '@/lib/copy-brief/apply-generated';
import { withoutCarriedCanonical } from '@/lib/placeholderCanonical';
import { guardDashes, dashRewriteMessage } from '@/lib/copy-brief/dash-guard';
import { pickServicePages } from '@/lib/servicePages';
import { PAGE_CAPS } from '@jdd/schema';
import { pickTownPages, pickTownServicePages } from '@/lib/townPages';
import { isValidModelId, DEFAULT_MODEL_ID } from '@/lib/model-pricing';
import { planRunSections, missingSubpageRoutes, SKIP_REASONS, type CopyPage } from '@/lib/copy-brief/run-sections';
import { sectionPreview } from '@/lib/copy-brief/section-preview';
import { COPY_MAX_TOKENS, COPY_HEARTBEAT_MS, COPY_REFUSAL, copyReplyText } from '@/lib/copy-brief/copy-call';

export const runtime = 'nodejs';

/**
 * Brief-driven, streaming replacement for the old details/url-based, single-JSON-response
 * route (P6 of the intake rebuild). The structured-output merge logic (turning the
 * copywriter's CopyResult into a Partial<SiteContent> overlay) is unchanged — it moved
 * verbatim to lib/copy-brief/apply-generated.ts. What changed is everything upstream of it:
 * the prompt is compiled per-chunk from the Brief's eleven resolved blocks
 * (compileBriefPrompt) instead of two fixed functions fed a free-text `details` string, and
 * results stream back as NDJSON so the Prompt stage can show per-section progress instead of
 * waiting on one opaque request.
 *
 * Scanning is NOT done here any more (D4 — the duplicated-scan defect): the Brief's Website
 * block already carries whatever notes /api/build/scan-site fetched, so this route never
 * calls web_fetch itself.
 */

interface Body {
  vertical?: string;
  base?: SiteContent;
  imported?: SiteContent | null;
  /** The operator's edits by path. With `imported`, the only source of the brief's facts,
   *  promotion, proof points and reference: `base` is read for layout only (grounded.ts). */
  edits?: Record<string, unknown>;
  brief?: CopyBrief;
  sections?: Section[];
  model?: string;
  /** Non-home pages of a multi-page build. Enables the `subpages` section (per-route header +
   *  SEO) and page-aware prompting; omit/empty for a single-page site. */
  subpages?: CopyPage[];
}

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return new Response('Invalid JSON body.', { status: 400 });
  }

  const { base, brief } = body;
  if (!base || !base.brand) return new Response('Missing base content.', { status: 400 });
  if (!brief) return new Response('Missing brief.', { status: 400 });

  const vertical = BUILT_IN_VERTICALS.find((v) => v.id === body.vertical);
  if (!vertical) return new Response('Unknown vertical.', { status: 400 });

  const modelId = body.model && isValidModelId(body.model) ? body.model : DEFAULT_MODEL_ID;

  // Non-home pages, when this is a multi-page build. Drives the `subpages` section and the
  // page-aware prompt; without them we must never ask the model for subpage copy.
  const subpages = Array.isArray(body.subpages) ? body.subpages : [];

  const requested = Array.isArray(body.sections) ? body.sections.filter((s): s is Section => ALL_SECTIONS.includes(s)) : [];
  // `subpages` is only generable when the build has pages besides Home, and `servicePages` only
  // when a service earns its own page (service-page-spec.md §1): never ask for copy for a page that
  // will not exist. A requested section that is dropped is REPORTED as skipped, with its reason.
  // Dropping it silently is how the page headers looked written for the whole of the Tracewell
  // test while Generate never sent a page list (lib/copy-brief/run-sections.ts).
  const { sections, skipped } = planRunSections({
    requested, all: ALL_SECTIONS, subpages, hasServicePages: pickServicePages(base, PAGE_CAPS.service).length > 0,
    hasTownPages: pickTownPages(base).length > 0, hasTownServicePages: pickTownServicePages(base).length > 0,
  });
  const chunks = chunkSections(sections);
  const wantedSet = new Set<Section>(['brand', ...sections]);

  let key: string;
  try {
    key = getAnthropicKey();
  } catch (e) {
    return new Response(e instanceof Error ? e.message : 'No API key.', { status: 500 });
  }
  const client = new Anthropic({ apiKey: key });
  const imported = body.imported ?? null;

  const ctx = {
    vertical, effective: base, imported, preset: presetFor(vertical.id), edits: editsFrom(body.edits),
    brief, tickedSections: sections, subpages,
  };
  const blocks = resolveBrief(ctx);

  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (obj: unknown) => {
        if (closed) return;
        // The reader may have gone (a closed tab): enqueue then throws. Stop writing instead.
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(obj)}\n`));
        } catch {
          closed = true;
        }
      };
      // A heartbeat line while calls run: a call can think for minutes before it writes, and the
      // Prompt stage gives up after 90 s of silence (lib/copy-brief/copy-call.ts). Readers skip it.
      const heartbeat = setInterval(() => (closed ? clearInterval(heartbeat) : send({ type: 'heartbeat' })), COPY_HEARTBEAT_MS);
      const finish = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        controller.close();
      };

      send({ type: 'start', sections, skipped, chunks: chunks.length });
      for (const s of skipped) send({ type: 'section', section: s.section, status: 'skipped', error: s.reason });

      async function generateChunk(chunk: Section[]): Promise<{ chunk: Section[]; result: Partial<CopyResult> } | null> {
        for (const s of chunk) send({ type: 'section', section: s, status: 'writing' });
        try {
          const { system, user } = compileBriefPrompt(ctx, blocks, chunk);
          const schema = buildCopySchema(chunk, false);
          // Streamed, with room to think and write (lib/copy-brief/copy-call.ts): at 4000 tokens the
          // service and town pages chunk spent everything thinking and returned no copy.
          const ask = async (messages: Anthropic.MessageParam[]) => {
            const res = await client.messages.stream({
              model: modelId,
              max_tokens: COPY_MAX_TOKENS,
              system,
              output_config: { format: { type: 'json_schema', schema } },
              messages,
            }).finalMessage();
            // Billed whether or not it produced copy, so the run's cost counts it.
            send({ type: 'usage', model: modelId, input_tokens: res.usage.input_tokens, output_tokens: res.usage.output_tokens });
            return copyReplyText(res);
          };
          const firstText = await ask([{ role: 'user', content: user }]);
          // SEO plan D5 layer 2: a field with an em- or en-dash goes back to the model once, by
          // name. If one survives the rewrite the whole chunk is rejected as needing review; the
          // guard never edits the text itself (lib/copy-brief/dash-guard.ts).
          const guarded = await guardDashes(JSON.parse(firstText) as Partial<CopyResult>, async (paths) =>
            JSON.parse(await ask([
              { role: 'user', content: user },
              { role: 'assistant', content: firstText },
              { role: 'user', content: dashRewriteMessage(paths) },
            ])) as Partial<CopyResult>,
          );
          if (guarded.stillDashed.length) {
            throw new Error(`Needs review: still contains an em-dash or en-dash after one rewrite (${guarded.stillDashed.join(', ')}).`);
          }
          const result = guarded.result;
          // A page the model left out keeps its old header and SEO, so `subpages` is not done.
          const missing = chunk.includes('subpages') ? missingSubpageRoutes(subpages, result.subpages) : [];
          for (const s of chunk) {
            if (s === 'subpages' && missing.length) {
              send({ type: 'section', section: s, status: 'skipped', error: SKIP_REASONS.missingRoutes(missing) });
            } else {
              send({ type: 'section', section: s, status: 'done', preview: sectionPreview(s, result) });
            }
          }
          return { chunk, result };
        } catch (e) {
          const message =
            e instanceof Error && e.message === COPY_REFUSAL ? 'The model declined this request.'
            : e instanceof Anthropic.APIError ? `${e.status ?? ''} ${e.message}`.trim()
            : e instanceof Error ? e.message
            : 'Generation failed.';
          for (const s of chunk) send({ type: 'section', section: s, status: 'failed', error: message });
          return null;
        }
      }

      try {
        const settled = await Promise.all(chunks.map(generateChunk));
        const ok = settled.filter((r): r is NonNullable<typeof r> => r !== null);

        if (ok.length === 0) {
          send({
            type: 'error',
            message: chunks.length ? 'Every section failed. See the per-section errors above.' : SKIP_REASONS.nothingToWrite,
          });
          finish();
          return;
        }

        const merged: Partial<CopyResult> = Object.assign({}, ...ok.map((r) => r.result));
        // Never carry a canonical: applyGeneratedCopy spreads the base's seo, which is how the
        // HVAC preset's https://yourhvaccompany.com got written into a client's generated copy
        // (lib/placeholderCanonical.ts).
        const generated = withoutCarriedCanonical(applyGeneratedCopy(base, merged, wantedSet, { subpageRoutes: subpages.map((p) => p.route) }));
        send({ type: 'done', generated });
      } catch (e) {
        send({ type: 'error', message: e instanceof Error ? e.message : 'Generation failed.' });
      } finally {
        finish();
      }
    },
  });

  return new Response(stream, {
    headers: { 'content-type': 'application/x-ndjson; charset=utf-8', 'cache-control': 'no-store' },
  });
}
