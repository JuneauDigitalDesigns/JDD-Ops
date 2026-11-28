/**
 * Fixes a generated palette until every pair check.ts measures passes, before the option is shown.
 *
 * For a failing pair it moves the one slot the pair names, a step of 0.01 in OKLCH lightness at a time,
 * away from the colour on the other side of the pair, keeping the slot's hue and chroma (chroma only
 * drops when the colour would leave sRGB). It stops at the first step that passes, so the colour moves
 * no further than it has to. One fix can break another pair, so the whole check runs again, up to
 * three rounds. A palette still failing after that is not fixable and fixPalette says so; the caller
 * drops it rather than showing it.
 *
 * The button label is the authored one: a failing white label moves the accent darker (as D6 did for
 * HVAC's orange) rather than being swapped for a dark label. At the end `accentFg` is set to the label
 * the page renders, which is the authored one once it passes, so what is saved is what is seen.
 *
 * Pure and CLIENT-SAFE.
 */
import { PALETTE_SLOTS, type PaletteSlot, type PresetPalette } from '@/data/palette-presets';
import type { TemplatePaletteRoles } from './roles';
import { palettePairs, renderedTokens, type PairCheck } from './check';
import { hexToOklch, oklchToHex } from './oklch';

export const FIX_STEP = 0.01;
export const FIX_MAX_STEPS = 40;
export const FIX_ROUNDS = 3;

export type PaletteFix = {
  slot: PaletteSlot;
  from: string;
  to: string;
  /** The pair that made it move, and its ratio before and after. */
  pair: string;
  before: number;
  after: number;
};

export type FixResult = { palette: PresetPalette; fixes: PaletteFix[]; ok: boolean; pairs: PairCheck[] };

const lum = (hex: string) => {
  const c = hex.replace('#', '');
  const ch = (i: number) => { const v = parseInt(c.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * ch(0) + 0.7152 * ch(2) + 0.0722 * ch(4);
};

const up = (h: string) => h.trim().toUpperCase();

/** Every slot as upper-case hex. */
export function normalizePalette(palette: PresetPalette): PresetPalette {
  return Object.fromEntries(PALETTE_SLOTS.map((s) => [s, up(palette[s])])) as PresetPalette;
}

/** accentFg set to the label the page renders (the authored one once it passes, so normally unchanged). */
function withRenderedLabel(palette: PresetPalette): PresetPalette {
  return { ...palette, accentFg: up(renderedTokens(palette)['--accent-fg']) };
}

/** Moves one slot until `pairId` passes, or gives up. Returns the new palette, or null if it can't. */
function moveUntilPass(palette: PresetPalette, roles: TemplatePaletteRoles, failing: PairCheck): PresetPalette | null {
  const other = failing.moves === 'fg' ? failing.bg : failing.fg;
  const start = hexToOklch(palette[failing.slot]);
  const dir = lum(palette[failing.slot]) <= lum(other) ? -1 : 1;
  for (let i = 1; i <= FIX_MAX_STEPS; i++) {
    const L = start.L + dir * FIX_STEP * i;
    if (L < 0 || L > 1) return null;
    const next = normalizePalette({ ...palette, [failing.slot]: oklchToHex({ ...start, L }) });
    const pair = palettePairs(next, roles).find((x) => x.id === failing.id);
    if (pair?.pass) return next;
  }
  return null;
}

export function fixPalette(input: PresetPalette, roles: TemplatePaletteRoles): FixResult {
  const original = normalizePalette(input);
  let palette = original;
  const fixes = new Map<PaletteSlot, PaletteFix>();
  for (let round = 0; round < FIX_ROUNDS; round++) {
    const failing = palettePairs(palette, roles).filter((x) => !x.pass);
    if (failing.length === 0) break;
    for (const f of failing) {
      // An earlier move this round may already have fixed it.
      const now = palettePairs(palette, roles).find((x) => x.id === f.id);
      if (!now || now.pass) continue;
      const next = moveUntilPass(palette, roles, now);
      if (!next) continue;
      const after = palettePairs(next, roles).find((x) => x.id === f.id)!;
      const prev = fixes.get(f.slot);
      fixes.set(f.slot, {
        slot: f.slot,
        from: prev?.from ?? original[f.slot],
        to: next[f.slot],
        pair: prev?.pair ?? now.label,
        before: prev?.before ?? now.ratio,
        after: after.ratio,
      });
      palette = next;
    }
  }
  palette = withRenderedLabel(palette);
  const pairs = palettePairs(palette, roles);
  // A record whose slot ended where it started (moved and came back) is not a change.
  const changed = [...fixes.values()].filter((f) => f.from !== f.to).map((f) => {
    const final = pairs.find((x) => x.label === f.pair);
    return final ? { ...f, after: final.ratio } : f;
  });
  return { palette, fixes: changed, ok: pairs.every((x) => x.pass), pairs };
}
