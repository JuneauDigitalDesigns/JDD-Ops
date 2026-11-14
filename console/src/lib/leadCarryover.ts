/**
 * Lead → client carryover (sales tool, 2026-11-14).
 *
 * When a lead becomes a client, what we really know about the business (lib/leadFacts.ts) becomes
 * the client's starting data in clients/<slug>/site.ts. Precedence, top wins:
 *
 *   console edits  >  onboarding answers (form or close)  >  lead  >  preset
 *
 * - Console edits are the Studio's `edits`, applied above the imported layer (effectiveContent),
 *   so nothing here can outrank them.
 * - The lead only FILLS: `applyLeadPatch` writes a lead value where the site has no value of its
 *   own (empty, or the preset's placeholder). A close's business name stays the close's.
 * - The intake import no longer replaces the envelope wholesale: `mergeIntakeOverLead` takes the
 *   form's envelope and puts back every lead value at a path the form left without a value of its
 *   own. Onboarding wins wherever it answered; the lead fills the gaps.
 *
 * Which paths hold lead data is recorded in the site's `_meta.lead_facts`, so the intake's source
 * chips can say 'lead' (lib/intake-sources.ts) and the import knows what to put back. A path the
 * form answers leaves the list.
 *
 * Placeholders never carry: the patch holds only leadFacts' real values, and a preview's sample
 * content is never on the lead to begin with.
 *
 * CLIENT-SAFE and pure, so the tests run the real functions.
 */
import type { IntakeEnvelope, SiteContent } from '@jdd/schema';
import { getPath, setPath } from '@/lib/merge';
import { hasValue, leadPaths, LEAD_FACTS_KEY } from '@/lib/intake-sources';

export { LEAD_FACTS_KEY, leadPaths, isLeadPath } from '@/lib/intake-sources';
import { VERTICAL_PRESETS } from '@/lib/verticals';
import { isSampleIdentity, isSampleList } from '@/lib/presetIdentity';
import { isSampleReview } from '@/lib/sampleReviews';

type Json = Record<string, unknown>;

const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

/** True when `value` is what some vertical preset holds at `path`. */
function isPresetValue(path: string, value: unknown): boolean {
  return Object.values(VERTICAL_PRESETS).some((preset) => same(getPath(preset, path), value));
}

const listHas = (v: unknown, key: string) =>
  Array.isArray(v) && v.some((x) => x && typeof x === 'object' && hasValue((x as Json)[key]));

/**
 * Does the site hold a value of its own at `path`? Not when it is empty, a preset's placeholder,
 * or a sample. Lists of records count only when one record has its main field: the form's
 * scaffold writes blank review slots with `stars: 5`, which is not a review.
 */
export function suppliedAt(path: string, value: unknown): boolean {
  if (!hasValue(value)) return false;
  if (isPresetValue(path, value)) return false;
  if (isSampleIdentity(path, value) || isSampleList(path, value)) return false;
  switch (path) {
    case 'testimonials.items':
      return Array.isArray(value) && value.some((t) => hasValue((t as Json)?.q) && !isSampleReview((t as Json).q));
    case 'services.items':
      return listHas(value, 't');
    case 'images.hero.slides':
      return listHas(value, 'url');
    case 'extensions.contactDetails':
      return hasValue((value as Json)?.address);
    case 'extensions.hours':
      return Object.values((value as Json) ?? {}).some(hasValue);
    default:
      return true;
  }
}

function withoutMissing(meta: Json, filled: string[]): string[] | undefined {
  const missing = meta.missing_fields;
  if (!Array.isArray(missing)) return undefined;
  return missing.filter(
    (m) => typeof m !== 'string' || !filled.some((p) => m === p || m.startsWith(`${p}.`) || p.startsWith(`${m}.`)),
  );
}

function stampMeta<T>(site: T, paths: string[], filled: string[]): T {
  const meta: Json = { ...(((site as Json)._meta as Json) ?? {}) };
  if (paths.length) meta[LEAD_FACTS_KEY] = paths;
  else delete meta[LEAD_FACTS_KEY];
  const missing = withoutMissing(meta, filled);
  if (missing) meta.missing_fields = missing;
  return { ...(site as Json), _meta: meta } as T;
}

/**
 * Fill the site from the lead wherever the site has no value of its own. Returns the new site and
 * the paths filled. Idempotent: a second run fills nothing new.
 */
export function applyLeadPatch<T extends SiteContent>(site: T, patch: Record<string, unknown>): { site: T; filled: string[] } {
  let out = site;
  const filled: string[] = [];
  for (const [path, value] of Object.entries(patch)) {
    if (!suppliedAt(path, value)) continue; // the lead has nothing real here
    if (suppliedAt(path, getPath(out, path))) continue; // the site's own value wins
    out = setPath(out, path, value);
    filled.push(path);
  }
  const paths = [...new Set([...leadPaths(site), ...filled])];
  return { site: stampMeta(out, paths, filled), filled };
}

/**
 * The intake import's merge: the onboarding envelope, with every lead value put back where the
 * form gave nothing of its own. Only the first site carries lead data (a lead is one business).
 * With no lead data on disk it returns `incoming` itself, the old wholesale behaviour.
 */
export function mergeIntakeOverLead(existing: { sites?: unknown[] } | null, incoming: IntakeEnvelope): IntakeEnvelope {
  const prev = existing?.sites?.[0];
  const next = incoming.sites?.[0];
  const paths = prev ? leadPaths(prev) : [];
  if (!next || !paths.length) return incoming;

  let site = next as SiteContent;
  const kept: string[] = [];
  for (const path of paths) {
    const fromLead = getPath(prev, path);
    if (!suppliedAt(path, fromLead)) continue;
    if (suppliedAt(path, getPath(site, path))) continue; // onboarding answered: it wins
    site = setPath(site, path, fromLead);
    kept.push(path);
  }
  const merged = stampMeta(site, [...new Set([...leadPaths(next), ...kept])], kept);
  return { ...incoming, sites: [merged, ...incoming.sites.slice(1)] };
}
