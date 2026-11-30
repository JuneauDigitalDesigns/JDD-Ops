/**
 * Three palettes from a logo ("Colors from a logo", Xander approved the mockup 2026-11-28,
 * claude.ai/artifact/6b4tSqxfpZWXu6a9cGdZHS).
 *
 * The model is asked once, with the logo, the colours measured from it (extract.ts), the designer's
 * note and what each slot paints on this template (roles.ts). Its answer is never trusted as it
 * stands: every option is validated (all eight slots, six-digit hex), its button label is set to the
 * one the page renders, it is fixed until every contrast pair passes (fix.ts) or dropped, and a near
 * copy of another option, or one whose name is already taken (D2: a name is how the site keeps a
 * palette), is dropped. When fewer than three survive, the model is asked once more for
 * the rest. Nothing unchecked is ever returned, so a short batch comes back short.
 *
 * The call itself is injected (`ask`), so the route supplies the real Sonnet call and the test replays
 * a recorded answer. No key, SDK or network here.
 *
 * Pure and CLIENT-SAFE (the route is the only caller that talks to Anthropic).
 */
import { PALETTE_SLOTS, type PaletteSlot, type PresetPalette, defaultColorPreset, presetsForTemplate } from '@/data/palette-presets';
import { paletteRolesFor, type TemplatePaletteRoles } from './roles';
import { fixPalette, type PaletteFix } from './fix';
import type { PairCheck } from './check';
import { deltaE } from './oklch';

export const NOTE_MAX = 300;
export const MAX_COLORS_IN = 12;
export const OPTIONS = 3;
/** The image, base64, after the browser has resized it to 1024px: 5 MB is generous. */
export const IMAGE_MAX_BASE64 = Math.ceil((5 * 1024 * 1024 * 4) / 3);
export const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;

const HEX = /^#[0-9A-Fa-f]{6}$/;

export type PickedColor = { hex: string; share: number | null; source: 'image' | 'picked' | 'hand' };

export type GenerateInput = {
  templateId: string;
  image: { mediaType: (typeof IMAGE_TYPES)[number]; data: string };
  colors: PickedColor[];
  note: string;
  /** Hexes of the options already shown, so a regenerate differs. */
  avoid: string[];
  /**
   * The first batch (not a regenerate). Its first palette is built straight on the brand colours —
   * the logo's colours in their roles, the rest derived to suit (Xander, 2026-11-29). A regenerate
   * sends false, so later batches are free to reinterpret.
   */
  firstFromLogo: boolean;
  /**
   * Names already in use: every option shown so far and the site's own generated palette. A name is
   * how the site keeps a palette (D2 as answered 2026-11-28), so no two may share one; the template's
   * preset names are added here too.
   */
  takenNames: string[];
};

export type PaletteOption = {
  name: string;
  why: string;
  palette: PresetPalette;
  fixes: PaletteFix[];
  pairs: Pick<PairCheck, 'label' | 'fg' | 'bg' | 'ratio' | 'min' | 'pass'>[];
  sources: Partial<Record<PaletteSlot, string>>;
};

export type AskResult = { stopReason: string | null; text: string | null };
export type Ask = (req: { system: string; brief: string; image: GenerateInput['image'] }) => Promise<AskResult>;

export class PaletteGenError extends Error {
  constructor(public code: 'INPUT' | 'TEMPLATE' | 'REFUSED' | 'CUT_OFF' | 'BAD_ANSWER' | 'NONE_PASSED', message: string) {
    super(message);
  }
}

// ── The prompt ───────────────────────────────────────────────────────────────

export const PALETTE_SYSTEM = `You design website colour palettes for small local service businesses (HVAC, roofing, plumbing, lawn care, car detailing, pressure washing). You get the client's logo, the colours measured from its pixels, a note from the designer, and what each of the template's eight palette slots paints. Return exactly three palettes.

Rules:
- The measured colours are the brand. Build every palette from them. You may deepen, lighten or soften a brand colour so it works in its role, but keep its hue. Bring in a new hue only if the note asks for one. Neutrals (grounds, text, lines) may lean slightly toward a brand hue.
- Give every one of the eight slots a six-digit hex.
- Respect each slot's role as described. On a light site the grounds stay white or very near white and the text near black; on a dark site the reverse. Lines are a little darker than the soft bands. The accent is what people press, so it must stand out from the grounds.
- The designer's note is an instruction, not a hint. Do exactly what it asks on every palette: follow each thing it says to do, and never produce anything it says to avoid. If it names a colour for a slot, use that colour there. The note overrides every other rule here except the readability minimums. When the note is silent on something, use these defaults.
- Text must be readable: at least 4.5:1 for every text slot against what it sits on, and for the button text on the accent. Every palette is measured after you answer and a colour that falls short is moved lighter or darker, so choose colours that already pass. A palette that needs no fixing is better.
- The three palettes must differ in how they use the brand: one close to the logo, one lighter and airier, one warmer or quieter. They must look different at a glance: between any two, change at least two of the accent's shade, the soft band's tint and the warmth of the grounds and text. Two that look alike are thrown away.
- name: two or three plain words, never the name of a real company, and never one of the names listed as taken. why: one plain sentence under 25 words on how it uses the logo's colours. No dashes in either.
- sources: for each slot, the measured hex it came from, or "derived" if you made it.`;

const pct = (s: number | null) => (s == null ? '' : ` (${Math.round(s * 100)}% of the logo)`);
const SOURCE_WORDS: Record<PickedColor['source'], string> = { image: 'measured', picked: 'picked off the logo by the designer', hand: 'added by the designer' };

export function paletteBrief(input: GenerateInput, roles: TemplatePaletteRoles, need = OPTIONS): string {
  const note = input.note.trim();
  const lines = [`Template: ${roles.name}. A ${roles.dark ? 'dark' : 'light'} site.`, ''];
  // The note sits at the top, above the defaults, because it overrides them.
  if (note) lines.push("DESIGNER'S INSTRUCTIONS — follow exactly, both what to do and what to avoid:", note, '');
  lines.push(
    'What each slot paints on this template:',
    ...PALETTE_SLOTS.map((s) => `- ${s}: ${roles.slots[s].does}`),
    '',
    'Brand colours (measured from the logo):',
    ...input.colors.map((c) => `- ${c.hex.toUpperCase()}${pct(c.share)}, ${SOURCE_WORDS[c.source]}`),
  );
  if (!note) lines.push('', "Designer's note: (none)");
  // The first palette of the first batch is the logo's own colours, the rest derived to suit.
  if (input.firstFromLogo && need === OPTIONS) {
    lines.push('', "The FIRST palette must be the truest to the logo: put the brand colours into their roles unchanged (keep their hue and lightness) and choose only the neutral slots — the page, soft bands, text, muted text and lines — to work with them. Name it so it reads as the logo's own colours. The other two reinterpret the brand more freely.");
  }
  if (input.avoid.length) lines.push('', `Already shown, so make these clearly different from them: ${input.avoid.join(', ')}`);
  const taken = allTakenNames(input);
  if (taken.length) lines.push('', `Names already taken, so use none of them: ${taken.join(', ')}`);
  if (need !== OPTIONS) lines.push('', `Return ${OPTIONS} palettes; only ${need} more are needed, so make them unlike the ones already shown.`);
  return lines.join('\n');
}

const HEX_SCHEMA = { type: 'string', description: 'Six-digit hex, like #1C3D5E' };
export const PALETTE_OPTIONS_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['options'],
  properties: {
    options: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'why', 'palette', 'sources'],
        properties: {
          name: { type: 'string' },
          why: { type: 'string' },
          palette: {
            type: 'object',
            additionalProperties: false,
            required: [...PALETTE_SLOTS],
            properties: Object.fromEntries(PALETTE_SLOTS.map((s) => [s, HEX_SCHEMA])),
          },
          sources: {
            type: 'object',
            additionalProperties: false,
            required: [...PALETTE_SLOTS],
            properties: Object.fromEntries(PALETTE_SLOTS.map((s) => [s, { type: 'string' }])),
          },
        },
      },
    },
  },
} as const;

// ── Checking the input ───────────────────────────────────────────────────────

export function validateInput(body: unknown): GenerateInput {
  const b = (body ?? {}) as Record<string, unknown>;
  const templateId = typeof b.templateId === 'string' ? b.templateId : '';
  if (!paletteRolesFor(templateId)) throw new PaletteGenError('TEMPLATE', 'This template has no palette roles, so it cannot take colors from a logo.');
  const img = (b.image ?? {}) as Record<string, unknown>;
  const mediaType = img.mediaType as GenerateInput['image']['mediaType'];
  const data = typeof img.data === 'string' ? img.data : '';
  if (!IMAGE_TYPES.includes(mediaType) || !data) throw new PaletteGenError('INPUT', 'Add a logo image first.');
  if (data.length > IMAGE_MAX_BASE64) throw new PaletteGenError('INPUT', 'That image is too large. Use one under 5 MB.');
  const colors = (Array.isArray(b.colors) ? b.colors : [])
    .map((c) => c as Record<string, unknown>)
    .filter((c) => typeof c.hex === 'string' && HEX.test(c.hex))
    .slice(0, MAX_COLORS_IN)
    .map((c) => ({
      hex: (c.hex as string).toUpperCase(),
      share: typeof c.share === 'number' && c.share >= 0 && c.share <= 1 ? c.share : null,
      source: (['image', 'picked', 'hand'] as const).includes(c.source as PickedColor['source']) ? (c.source as PickedColor['source']) : 'hand',
    }));
  if (colors.length === 0) throw new PaletteGenError('INPUT', 'Keep at least one color to build from.');
  const note = typeof b.note === 'string' ? b.note.slice(0, NOTE_MAX) : '';
  const avoid = (Array.isArray(b.avoid) ? b.avoid : []).filter((h): h is string => typeof h === 'string' && HEX.test(h)).slice(0, 48);
  const takenNames = (Array.isArray(b.takenNames) ? b.takenNames : [])
    .filter((n): n is string => typeof n === 'string' && n.trim() !== '')
    .map((n) => n.replace(/\s+/g, ' ').trim().slice(0, 40))
    .slice(0, 60);
  const firstFromLogo = b.firstFromLogo === true;
  return { templateId, image: { mediaType, data }, colors, note, avoid, takenNames, firstFromLogo };
}

const nameKey = (n: string) => n.replace(/\s+/g, ' ').trim().toLowerCase();

/** The names an option may not use: those given, and this template's preset names. */
export function allTakenNames(input: Pick<GenerateInput, 'templateId' | 'takenNames'>): string[] {
  const all = [...input.takenNames, ...presetsForTemplate(input.templateId).map((p) => p.name)];
  return all.filter((n, i) => all.findIndex((m) => nameKey(m) === nameKey(n)) === i);
}

// ── Checking the answer ──────────────────────────────────────────────────────

type RawOption = { name: string; why: string; palette: PresetPalette; sources: Partial<Record<PaletteSlot, string>> };

/** The well-formed options in a model answer. A malformed one (a slot missing, a bad hex) is dropped. */
export function parseOptions(text: string): RawOption[] {
  let json: unknown;
  try { json = JSON.parse(text); } catch { throw new PaletteGenError('BAD_ANSWER', 'The palette answer was not valid JSON.'); }
  const list = (json as { options?: unknown })?.options;
  if (!Array.isArray(list)) throw new PaletteGenError('BAD_ANSWER', 'The palette answer had no options.');
  const out: RawOption[] = [];
  for (const o of list as Record<string, unknown>[]) {
    const p = (o?.palette ?? {}) as Record<string, unknown>;
    if (!PALETTE_SLOTS.every((s) => typeof p[s] === 'string' && HEX.test(p[s] as string))) continue;
    const name = typeof o.name === 'string' ? o.name.replace(/\s+/g, ' ').trim().slice(0, 40) : '';
    const why = typeof o.why === 'string' ? o.why.replace(/\s+/g, ' ').trim().slice(0, 240) : '';
    if (!name) continue;
    const src = (o.sources ?? {}) as Record<string, unknown>;
    const sources = Object.fromEntries(PALETTE_SLOTS.filter((s) => typeof src[s] === 'string').map((s) => [s, src[s] as string]));
    out.push({ name, why, palette: p as unknown as PresetPalette, sources });
  }
  return out;
}

/** Two options that look the same: accents and both grounds all within a hair of each other. */
export function nearCopy(a: PresetPalette, b: PresetPalette): boolean {
  return deltaE(a.accent, b.accent) < 0.04 && deltaE(a.bg, b.bg) < 0.015 && deltaE(a.bgSoft, b.bgSoft) < 0.015 && deltaE(a.ink, b.ink) < 0.04;
}

/** Each option checked and fixed; the unfixable, the near copies and the taken names dropped. */
export function checkOptions(raw: RawOption[], templateId: string, keep: PaletteOption[] = [], takenNames: string[] = []): { options: PaletteOption[]; dropped: number } {
  const roles = paletteRolesFor(templateId);
  if (!roles) throw new PaletteGenError('TEMPLATE', 'This template has no palette roles.');
  const unusedAccent2 = roles.accent2 === 'unused' ? defaultColorPreset(templateId)?.palette.accent2 : undefined;
  const options: PaletteOption[] = [];
  let dropped = 0;
  for (const o of raw) {
    const palette = unusedAccent2 ? { ...o.palette, accent2: unusedAccent2 } : o.palette;
    const r = fixPalette(palette, roles);
    const taken = new Set([...takenNames, ...keep.map((k) => k.name), ...options.map((k) => k.name)].map(nameKey));
    if (!r.ok || taken.has(nameKey(o.name)) || [...keep, ...options].some((k) => nearCopy(k.palette, r.palette))) { dropped++; continue; }
    options.push({
      name: o.name,
      why: o.why,
      palette: r.palette,
      fixes: r.fixes,
      pairs: r.pairs.map(({ label, fg, bg, ratio, min, pass }) => ({ label, fg, bg, ratio, min, pass })),
      sources: o.sources,
    });
  }
  return { options, dropped };
}

async function askOnce(ask: Ask, input: GenerateInput, roles: TemplatePaletteRoles, need: number): Promise<RawOption[]> {
  const res = await ask({ system: PALETTE_SYSTEM, brief: paletteBrief(input, roles, need), image: input.image });
  if (res.stopReason === 'refusal') throw new PaletteGenError('REFUSED', 'The model declined this image. Try another image of the logo.');
  if (res.stopReason === 'max_tokens') throw new PaletteGenError('CUT_OFF', 'The palette answer was cut off. Try again.');
  if (!res.text) throw new PaletteGenError('BAD_ANSWER', 'The palette answer was empty.');
  return parseOptions(res.text);
}

export async function generatePalettes(input: GenerateInput, ask: Ask): Promise<{ options: PaletteOption[]; dropped: number; asks: number }> {
  const roles = paletteRolesFor(input.templateId);
  if (!roles) throw new PaletteGenError('TEMPLATE', 'This template has no palette roles.');
  const taken = allTakenNames(input);
  let { options, dropped } = checkOptions(await askOnce(ask, input, roles, OPTIONS), input.templateId, [], taken);
  let asks = 1;
  if (options.length < OPTIONS) {
    const shown = options.flatMap((o) => [o.palette.accent, o.palette.bgSoft]);
    const again = checkOptions(
      await askOnce(ask, { ...input, avoid: [...input.avoid, ...shown], takenNames: [...input.takenNames, ...options.map((o) => o.name)] }, roles, OPTIONS - options.length),
      input.templateId, options, taken,
    );
    asks = 2;
    options = [...options, ...again.options].slice(0, OPTIONS);
    dropped += again.dropped;
  }
  if (options.length === 0) throw new PaletteGenError('NONE_PASSED', 'None of the palettes could be made readable. Try again, or add a darker brand color.');
  return { options, dropped, asks };
}
