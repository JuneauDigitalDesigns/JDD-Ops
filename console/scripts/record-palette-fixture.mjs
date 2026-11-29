// Records one real Sonnet answer for test/palette-gen.test.mjs ("Colors from a logo", 2026-11-28).
//
//   node --import tsx scripts/record-palette-fixture.mjs
//
// Sends the committed fixture logo (test/fixtures/palette-gen/logo.png), the colours the extractor
// measures from it and a short note, through the same prompt, schema and model the route uses, and
// writes the model's answer to test/fixtures/palette-gen/sonnet-answer.json. The test replays that
// answer through the real checker and fixer: a recorded answer can contradict us, a hand-written one
// can't. Costs about 2 cents. The key is read from ANTHROPIC_API_KEY or the nearest jdd-ops .env, and is
// never printed or written.
import Anthropic from '@anthropic-ai/sdk';
import sharp from 'sharp';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractColors } from '../src/lib/palette-gen/extract.ts';
import { PALETTE_SYSTEM, PALETTE_OPTIONS_SCHEMA, paletteBrief } from '../src/lib/palette-gen/generate.ts';
import { paletteRolesFor } from '../src/lib/palette-gen/roles.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIX = path.join(ROOT, 'test/fixtures/palette-gen');
export const RECORD_INPUT = { templateId: 'hvac', note: 'Navy leads. Orange only on buttons. Bright and clean, not corporate.' };

function findKey() {
  if (process.env.ANTHROPIC_API_KEY) return process.env.ANTHROPIC_API_KEY;
  for (let dir = ROOT; ; dir = path.dirname(dir)) {
    const env = path.join(dir, '.env');
    if (existsSync(env)) {
      const line = readFileSync(env, 'utf8').split(/\r?\n/).find((l) => l.trim().startsWith('ANTHROPIC_API_KEY='));
      if (line) return line.slice(line.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '');
    }
    if (path.dirname(dir) === dir) throw new Error('No ANTHROPIC_API_KEY in the environment or any .env above this folder.');
  }
}

const png = readFileSync(path.join(FIX, 'logo.png'));
const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const colors = extractColors(data, info.width, info.height)
  .filter((c) => !c.background)
  .map((c) => ({ hex: c.hex, share: c.share, source: 'image' }));
const input = { ...RECORD_INPUT, image: { mediaType: 'image/png', data: png.toString('base64') }, colors, avoid: [] };

const model = 'claude-sonnet-5-5';
const client = new Anthropic({ apiKey: findKey() });
const res = await client.beta.messages.create({
  model,
  max_tokens: 8000,
  betas: ['server-side-fallback-2026-07-01'],
  fallbacks: [{ model: 'claude-sonnet-5' }],
  output_config: { effort: 'medium', format: { type: 'json_schema', schema: PALETTE_OPTIONS_SCHEMA } },
  system: [{ type: 'text', text: PALETTE_SYSTEM, cache_control: { type: 'ephemeral' } }],
  messages: [{ role: 'user', content: [
    { type: 'image', source: { type: 'base64', media_type: 'image/png', data: input.image.data } },
    { type: 'text', text: paletteBrief(input, paletteRolesFor('hvac')) },
  ] }],
});
const text = res.content.find((b) => b.type === 'text')?.text ?? null;
const out = { recordedAt: new Date().toISOString(), model: res.model, stopReason: res.stop_reason, colors, note: RECORD_INPUT.note, templateId: 'hvac', text };
writeFileSync(path.join(FIX, 'sonnet-answer.json'), JSON.stringify(out, null, 2) + '\n');
console.log(`recorded ${res.model}, stop ${res.stop_reason}, ${res.usage.input_tokens} in / ${res.usage.output_tokens} out`);
