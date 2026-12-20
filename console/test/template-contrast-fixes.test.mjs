// Four contrast failures in the trade templates, measured on the rendered pages on 2026-11-15 (colour
// presets, D6). They failed on the APPROVED palettes, so every preset of that trade inherited them.
// Each test pins the component to the fixed colour formula AND computes that formula for every preset
// of the trade, so a later preset or a reverted formula fails here.
//   1. HVAC hero "today." and CTA emphasis: --accent-text (darkened for a light ground) on the dark
//      band, 2.2 to 2.9:1. Now --accent-on-ink (@jdd/ui v1.7.0).
//   2. HVAC Northstar button label 4.15:1: the accent moved to #C84B1A (color-presets.test.mjs).
//   3. Plumbing final CTA: the band's top stop was 92% accent plus a 16% off-white glow; the emphasis,
//      eyebrow and body text measured 2.4 to 3.2:1. Since the visual upgrade (Xander, 2026-11-21:
//      "flat Plumbing blue") the band is the plain accent with no glow, so its text is built from
//      --accent-fg, which the palette keeps readable on any accent.
//   4. Lawn hero: the "Plan:" chip (4.3:1). The selected frequency's subtitle ("Mar to Oct", 3.7 to
//      4.0:1) was fixed here too, then removed on 2026-11-27 (template-fixes-1127.test.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { contrast } from '@jdd/ui/palette';
import { mix } from '@jdd/ui/color';
import { presetsForTemplate } from '../src/data/palette-presets.ts';
import { varsFor, AA } from './helpers/contrast.mjs';

const src = (p) => readFileSync(fileURLToPath(new URL(`../src/components/catalog/${p}`, import.meta.url)), 'utf8');
/** CSS color-mix(in srgb, A p%, B) is `mix(B, A, p)`: mix(a, b, t) moves a toward b by t. */
const cssMix = (a, pct, b) => mix(b, a, pct / 100);

test('1. HVAC emphasis on the dark bands: none since 2026-12-20, and --accent-on-ink still clears AA there', () => {
  // Ledger on its own proof (Xander approved the mockup, 2026-12-20): the hero and closing headlines
  // are one colour, so there is no accent phrase on the dark band to fail. The accent-on-ink check
  // stays for the dark band's links and anything that comes back.
  for (const f of ['hero/HvacHero.tsx', 'finalCta/HvacFinalCta.tsx']) {
    const s = src(f);
    assert.doesNotMatch(s, /\{emphasis\}/, `${f}: no accent phrase`);
    assert.doesNotMatch(s, /headlineEmphasis/, `${f}: the emphasis field is not read`);
  }
  for (const p of presetsForTemplate('hvac')) {
    const v = varsFor(p.palette);
    for (const band of ['--ink-panel', '--ink-panel-2']) {
      assert.ok(contrast(v['--accent-on-ink'], v[band]) >= AA, `${p.id} on ${band}`);
    }
  }
});

test('3. Plumbing final CTA band: flat accent, every line on it legible for every plumbing preset', () => {
  const s = src('finalCta/PlumbingFinalCta.tsx');
  assert.match(s, /className="bg-accent py-16 text-accentFg/);
  assert.doesNotMatch(s, /gradient\(/, 'no glow and no wash');
  assert.match(s, /const SOFT = 'text-\[color:color-mix\(in_srgb,var\(--accent-fg\)_88%,var\(--accent\)\)\]'/);
  assert.match(s, /const EMPH = 'text-\[color:color-mix\(in_srgb,var\(--accent-2\)_25%,var\(--accent-fg\)\)\]'/);
  for (const p of presetsForTemplate('plumbing')) {
    const v = varsFor(p.palette);
    const band = p.palette.accent;
    const fg = v['--accent-fg'];
    const soft = cssMix(fg, 88, band); // the eyebrow and the body
    const emph = cssMix(p.palette.accent2, 25, fg); // the emphasis and the checks
    assert.ok(contrast(fg, band) >= AA, `${p.id} headline ${contrast(fg, band).toFixed(2)}`);
    assert.ok(contrast(soft, band) >= AA, `${p.id} body ${contrast(soft, band).toFixed(2)}`);
    assert.ok(contrast(emph, band) >= AA, `${p.id} emphasis ${contrast(emph, band).toFixed(2)}`);
  }
});

test('4. Lawn hero: the Plan chip clears AA for every lawn preset', () => {
  const s = src('hero/LawnHero.tsx');
  assert.match(s, /background: 'color-mix\(in srgb, var\(--accent\) 6%, var\(--bg\)\)'/);
  for (const p of presetsForTemplate('lawn-care')) {
    const v = varsFor(p.palette);
    const chip = cssMix(p.palette.accent, 6, p.palette.bg);
    assert.ok(contrast(v['--accent-text'], chip) >= AA, `${p.id} Plan chip ${contrast(v['--accent-text'], chip).toFixed(2)}`);
  }
});
