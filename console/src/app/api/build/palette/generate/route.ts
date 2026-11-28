import Anthropic from '@anthropic-ai/sdk';
import { NextResponse } from 'next/server';
import { getAnthropicKey } from '@/lib/anthropic';
import {
  generatePalettes, validateInput, PaletteGenError, PALETTE_OPTIONS_SCHEMA, type Ask,
} from '@/lib/palette-gen/generate';

export const runtime = 'nodejs';

/**
 * POST /api/build/palette/generate: three palettes for a template from a logo ("Colors from a logo",
 * approved 2026-11-28). The Studio's Colors drawer is the only caller.
 *
 * Body: { templateId, image: { mediaType, data }, colors: [{ hex, share, source }], note, avoid }.
 * Answers { options } (each already contrast-checked and fixed, lib/palette-gen/generate.ts) or
 * { error } with a sentence the drawer shows as it stands.
 *
 * Writes nothing: the palette reaches the site only when the operator clicks "Use these colors",
 * through the Studio's normal undoable edit, so there is no audit line here. The key stays here.
 */

const DEFAULT_MODEL = 'claude-sonnet-5-5';

function claudeAsk(client: Anthropic, model: string): Ask {
  return async ({ system, brief, image }) => {
    const res = await client.beta.messages.create({
      model,
      max_tokens: 8000,
      // On a policy decline the API re-runs the request on Sonnet 5 inside the same call. Only named
      // for the default model: a fallback chain must suit the model it follows.
      ...(model === DEFAULT_MODEL ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: [{ model: 'claude-sonnet-5' }] } : {}),
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: PALETTE_OPTIONS_SCHEMA } },
      system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
      messages: [{
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: image.mediaType, data: image.data } },
          { type: 'text', text: brief },
        ],
      }],
    } as unknown as Anthropic.Beta.MessageCreateParamsNonStreaming);
    const text = res.content.find((b): b is Anthropic.Beta.BetaTextBlock => b.type === 'text')?.text ?? null;
    return { stopReason: res.stop_reason, text };
  };
}

const STATUS: Record<PaletteGenError['code'], number> = {
  INPUT: 400, TEMPLATE: 400, REFUSED: 422, CUT_OFF: 502, BAD_ANSWER: 502, NONE_PASSED: 422,
};

export async function POST(req: Request) {
  let input;
  try {
    input = validateInput(await req.json().catch(() => null));
  } catch (e) {
    if (e instanceof PaletteGenError) return NextResponse.json({ error: e.message }, { status: STATUS[e.code] });
    throw e;
  }

  let apiKey: string;
  try {
    apiKey = getAnthropicKey();
  } catch {
    return NextResponse.json({ error: 'No Anthropic key is set up for the console.' }, { status: 500 });
  }

  const model = process.env.CONSOLE_PALETTE_MODEL || DEFAULT_MODEL;
  try {
    const { options, dropped, asks } = await generatePalettes(input, claudeAsk(new Anthropic({ apiKey }), model));
    return NextResponse.json({ options, dropped, asks, model });
  } catch (e) {
    if (e instanceof PaletteGenError) return NextResponse.json({ error: e.message }, { status: STATUS[e.code] });
    if (e instanceof Anthropic.RateLimitError) return NextResponse.json({ error: 'Too many requests to Anthropic just now. Try again in a minute.' }, { status: 429 });
    if (e instanceof Anthropic.APIError) return NextResponse.json({ error: `Anthropic answered ${e.status ?? 'with an error'}. Try again.` }, { status: 502 });
    throw e;
  }
}
