// Colour presets (Xander, approved 2026-11-15: D1–D3, D6). Each trade template gets four designed
// presets that set the accent and the backgrounds together. These tests hold every preset to the
// contrast the rendered pages were measured against, and hold the template default to being the
// palette presetFor() actually renders, so the two can't drift into two authorities.
//
// Bugs this encodes:
// - the e2e fixture's own palette (no accent2) on the HVAC template turned the hero and eyebrows a mid
//   grey and failed 13 texts on the rendered page. A preset must name every slot.
// - HVAC's hero "today." used --accent-text (darkened for the light ground) on the dark band: 2.2:1 on
//   every HVAC palette. --accent-on-ink (@jdd/ui v1.7.0) must clear AA on both dark bands.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrast } from '@jdd/ui/palette';
import {
  COLOR_PRESETS, PALETTE_SLOTS, presetsForTemplate, defaultColorPreset, matchColorPreset, colorPresetById,
} from '../src/data/palette-presets.ts';
import { presetFor } from '../src/lib/verticals.ts';
import { VERTICAL_TEMPLATES } from '../src/app/c/[slug]/build/vertical-templates.tsx';
import { assertPaletteAA, varsFor, AA } from './helpers/contrast.mjs';

const HEX = /^#[0-9A-Fa-f]{6}$/;
const all = Object.entries(COLOR_PRESETS).flatMap(([v, list]) => list.map((p) => ({ v, p })));

/** on-ink at 70% (the --on-ink-soft token) composited over the band it sits on. */
function over(fgHex, alpha, bgHex) {
  const n = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  const c = [0, 1, 2].map((i) => Math.round(n(fgHex, i) * alpha + n(bgHex, i) * (1 - alpha)));
  return '#' + c.map((x) => x.toString(16).padStart(2, '0')).join('');
}

test('every trade template has exactly four presets, and nothing else has any', () => {
  assert.deepEqual(Object.keys(COLOR_PRESETS).sort(), Object.keys(VERTICAL_TEMPLATES).sort());
  for (const [v, list] of Object.entries(COLOR_PRESETS)) assert.equal(list.length, 4, v);
});

test('preset ids are unique across trades (a lead stores only the id)', () => {
  const ids = all.map(({ p }) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const { v, p } of all) assert.equal(colorPresetById(p.id)?.vertical, v);
});

test('every preset names all eight slots as a six-digit hex', () => {
  assert.deepEqual([...PALETTE_SLOTS], ['accent', 'accentFg', 'accent2', 'bg', 'bgSoft', 'ink', 'inkSoft', 'rule']);
  for (const { v, p } of all) for (const s of PALETTE_SLOTS) assert.match(p.palette[s] ?? '', HEX, `${v}/${p.id}.${s}`);
});

test('the template default is exactly the palette presetFor renders (one authority)', () => {
  for (const v of Object.keys(COLOR_PRESETS)) {
    const rendered = presetFor(v).brand.palette;
    const def = defaultColorPreset(v).palette;
    for (const s of PALETTE_SLOTS) assert.equal(rendered[s], def[s], `${v}.${s}`);
  }
});

test('HVAC Northstar is the deepened orange #C84B1A (approved 2026-11-15) and passes with a white label', () => {
  const n = defaultColorPreset('hvac');
  assert.equal(n.id, 'northstar');
  assert.equal(n.palette.accent, '#C84B1A');
  assert.equal(varsFor(n.palette)['--accent-fg'], '#FFFFFF');
  assert.ok(contrast('#FFFFFF', n.palette.accent) >= AA);
});

for (const { v, p } of all) {
  test(`${v}/${p.id}: contrast on every surface its tokens land on`, () => {
    assertPaletteAA(p.palette, `${v}/${p.id}`);
    const t = varsFor(p.palette);
    const on = (fg, bg, what, min = AA) =>
      assert.ok(contrast(fg, bg) >= min, `${v}/${p.id}: ${what} ${fg} on ${bg} = ${contrast(fg, bg).toFixed(2)}`);
    on(p.palette.ink, p.palette.bg, 'ink on bg');
    on(p.palette.ink, p.palette.bgSoft, 'ink on bgSoft');
    on(t['--accent-fg'], p.palette.accent, '--accent-fg (button label)');
    for (const band of ['--ink-panel', '--ink-panel-2']) {
      on(t['--on-ink'], t[band], `--on-ink on ${band}`);
      on(over(t['--on-ink'], 0.7, t[band]), t[band], `--on-ink-soft on ${band}`);
      on(t['--accent-on-ink'] ?? '#000000', t[band], `--accent-on-ink on ${band}`);
    }
    // accent2's job differs by trade: navy text on the light ground (HVAC eyebrows), or the emphasis
    // colour on the dark bands (roofing, plumbing, lawn: eyebrows, numerals, CTA emphasis).
    if (v === 'hvac') {
      on(p.palette.accent2, p.palette.bg, 'accent2 on bg');
      on(p.palette.accent2, p.palette.bgSoft, 'accent2 on bgSoft');
    } else if (v !== 'car-detailing') {
      on(p.palette.accent2, t['--ink-panel'], 'accent2 on --ink-panel');
      on(p.palette.accent2, t['--ink-panel-2'], 'accent2 on --ink-panel-2');
    }
  });
}

test('matchColorPreset finds a preset by its eight slots (case-insensitive) and nothing else', () => {
  const cedar = presetsForTemplate('roofing').find((p) => p.id === 'cedar');
  const lower = Object.fromEntries(Object.entries(cedar.palette).map(([k, x]) => [k, x.toLowerCase()]));
  assert.equal(matchColorPreset('roofing', lower)?.id, 'cedar');
  assert.equal(matchColorPreset('roofing', { ...cedar.palette, rule: '#000001' }), null);
  // the e2e fixture's own orange palette, which has no accent2: "Current colors"
  assert.equal(matchColorPreset('hvac', { accent: '#e08b29', accentFg: '#FFFFFF', bg: '#FFFFFF', bgSoft: '#FFF6F2', ink: '#1C1009', inkSoft: '#6B5344', rule: '#E8D5C8' }), null);
  // a preset from another trade is not this trade's
  assert.equal(matchColorPreset('hvac', cedar.palette), null);
});

