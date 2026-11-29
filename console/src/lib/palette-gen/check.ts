/**
 * The contrast check every generated palette passes before it is shown ("Colors from a logo", approved
 * 2026-11-28).
 *
 * It runs paletteVars() and contrast() from @jdd/ui, the same functions the preset tests use, so it
 * judges the tokens the page really renders (--accent-text, --accent-fg, the dark bands), not the raw
 * slots. The pairs are the presets' own: test/helpers/contrast.mjs assertPaletteAA, the per-trade pairs
 * in test/color-presets.test.mjs and the second templates' tests (button text at 4.5:1, Lanes'
 * headings at 7:1). palette-gen.test.mjs holds every shipped preset to passing this with no fix.
 *
 * Each pair names the slot that is allowed to move when it fails, for fix.ts.
 *
 * Pure and CLIENT-SAFE.
 */
import { paletteVars, contrast } from '@jdd/ui/palette';
import type { PaletteSlot, PresetPalette } from '@/data/palette-presets';
import type { TemplatePaletteRoles } from './roles';

export const AA = 4.5;
const TYPO = { fontSans: 'x', fontHeading: 'x', headingWeight: 700, bodyWeight: 400 };

export type PairCheck = {
  id: string;
  /** What the pair is on the page, for the card's list. */
  label: string;
  fg: string;
  bg: string;
  min: number;
  ratio: number;
  pass: boolean;
  /** The slot fix.ts moves when this pair fails, and which side of the pair that slot sets. */
  slot: PaletteSlot;
  moves: 'fg' | 'bg';
};

/** The tokens the page renders from a palette. */
export function renderedTokens(palette: PresetPalette): Record<string, string> {
  return paletteVars({ palette, typography: TYPO } as Parameters<typeof paletteVars>[0]) as unknown as Record<string, string>;
}

/** `fg` at `alpha` over `bg`, as the browser composites --on-ink-soft. */
export function over(fg: string, alpha: number, bg: string): string {
  const n = (h: string, i: number) => parseInt(h.replace('#', '').slice(i * 2, i * 2 + 2), 16);
  const c = [0, 1, 2].map((i) => Math.round(n(fg, i) * alpha + n(bg, i) * (1 - alpha)));
  return '#' + c.map((x) => x.toString(16).padStart(2, '0')).join('');
}

/** Every text-on-ground pair this template draws, measured. */
export function palettePairs(palette: PresetPalette, roles: TemplatePaletteRoles): PairCheck[] {
  const t = renderedTokens(palette);
  const p = palette;
  // On a dark site the bands come from bg (paletteVars anchors --ink-panel there); on a light one, from ink.
  const bandSource: PaletteSlot = roles.dark ? 'bg' : 'ink';
  const out: PairCheck[] = [];
  const add = (id: string, label: string, fg: string, bg: string, slot: PaletteSlot, moves: 'fg' | 'bg', min = AA) => {
    const ratio = contrast(fg, bg);
    out.push({ id, label, fg, bg, min, ratio, pass: ratio >= min, slot, moves });
  };
  const inkMin = roles.inkMin ?? AA;

  add('ink-bg', 'Text on the page', p.ink, p.bg, 'ink', 'fg', inkMin);
  add('ink-soft-band', 'Text on soft bands', p.ink, p.bgSoft, 'ink', 'fg', inkMin);
  add('muted-bg', 'Muted text on the page', p.inkSoft, p.bg, 'inkSoft', 'fg');
  add('muted-soft-band', 'Muted text on soft bands', p.inkSoft, p.bgSoft, 'inkSoft', 'fg');
  // The AUTHORED label, not --accent-fg: paletteVars swaps a failing white label for a dark one without
  // a word, and the brand's choice (white on orange, as D6 kept it) would be lost. fix.ts moves the
  // accent until the authored label passes; then paletteVars honours it and the two are the same.
  add('button', 'Button text on the accent', p.accentFg, p.accent, 'accent', 'bg');
  add('accent-text-bg', 'Links and emphasis on the page', t['--accent-text'], p.bg, 'accent', 'fg');
  add('accent-text-soft-band', 'Links and emphasis on soft bands', t['--accent-text'], p.bgSoft, 'accent', 'fg');
  add('urgent-bg', 'Urgent notes on the page', t['--urgent'], p.bg, 'bg', 'bg');
  add('urgent-soft-band', 'Urgent notes on soft bands', t['--urgent'], p.bgSoft, 'bgSoft', 'bg');
  for (const [band, name] of [['--ink-panel', 'the dark band'], ['--ink-panel-2', 'the closing band']] as const) {
    add(`on-ink${band}`, `Headlines on ${name}`, t['--on-ink'], t[band], bandSource, 'bg');
    add(`on-ink-soft${band}`, `Soft text on ${name}`, over(t['--on-ink'], 0.7, t[band]), t[band], bandSource, 'bg');
    add(`accent-on-ink${band}`, `Accent words on ${name}`, t['--accent-on-ink'] ?? '#000000', t[band], bandSource, 'bg');
    if (roles.accent2 === 'onInk') add(`accent2${band}`, `${roles.slots.accent2.label} on ${name}`, p.accent2, t[band], 'accent2', 'fg');
  }
  if (roles.accent2 === 'structure') {
    add('accent2-bg', `${roles.slots.accent2.label} on the page`, p.accent2, p.bg, 'accent2', 'fg');
    add('accent2-soft-band', `${roles.slots.accent2.label} on soft bands`, p.accent2, p.bgSoft, 'accent2', 'fg');
  }
  return out;
}

export function checkPalette(palette: PresetPalette, roles: TemplatePaletteRoles): { pass: boolean; pairs: PairCheck[] } {
  const pairs = palettePairs(palette, roles);
  return { pass: pairs.every((x) => x.pass), pairs };
}
