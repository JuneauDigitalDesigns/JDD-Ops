// Four contrast failures in the trade templates, measured on the rendered pages on 2026-11-15 (colour
// presets, D6). They failed on the APPROVED palettes, so every preset of that trade inherited them.
// Each test pins the component to the fixed colour formula AND computes that formula for every preset
// of the trade, so a later preset or a reverted formula fails here.
//   1. HVAC hero "today." and CTA emphasis: --accent-text (darkened for a light ground) on the dark
//      band, 2.2 to 2.9:1. Now --accent-on-ink (@jdd/ui v1.7.0).
//   2. HVAC Northstar button label 4.15:1: the accent moved to #C84B1A (color-presets.test.mjs).
//   3. Plumbing final CTA: the band's top stop was 92% accent plus a 16% off-white glow; the emphasis,
//      eyebrow and body text measured 2.4 to 3.2:1.
//   4. Lawn hero: the selected frequency's "Mar to Oct" (3.7 to 4.0:1) and the "Plan:" chip (4.3:1).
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

test('1. HVAC emphasis on the dark bands uses --accent-on-ink, which clears AA there', () => {
  for (const f of ['hero/HvacHero.tsx', 'finalCta/HvacFinalCta.tsx']) {
    const s = src(f);
    assert.match(s, /<span className="text-\[color:var\(--accent-on-ink,var\(--accent\)\)\]">\{emphasis\}<\/span>/, f);
    assert.doesNotMatch(s, /<span className="text-accent">\{emphasis\}<\/span>/, f);
  }
  for (const p of presetsForTemplate('hvac')) {
    const v = varsFor(p.palette);
    for (const band of ['--ink-panel', '--ink-panel-2']) {
      assert.ok(contrast(v['--accent-on-ink'], v[band]) >= AA, `${p.id} on ${band}`);
    }
  }
});

test('3. Plumbing final CTA band: darker stops and a fainter glow, legible for every plumbing preset', () => {
  const s = src('finalCta/PlumbingFinalCta.tsx');
  assert.match(s, /color-mix\(in srgb, var\(--on-ink\) 4%, transparent\)/);
  assert.match(s, /linear-gradient\(135deg, color-mix\(in srgb, var\(--accent\) 46%, var\(--ink-panel\)\), color-mix\(in srgb, var\(--accent\) 26%, var\(--ink-panel\)\)\)/);
  assert.doesNotMatch(s, /var\(--accent\) 92%/);
  for (const p of presetsForTemplate('plumbing')) {
    const v = varsFor(p.palette);
    const top = cssMix(p.palette.accent, 46, v['--ink-panel']);
    const lit = cssMix(v['--on-ink'], 4, top); // the glow at full strength over the lightest stop
    const soft = cssMix(v['--on-ink'], 70, lit); // text-onInkSoft
    assert.ok(contrast(v['--on-ink'], lit) >= AA, `${p.id} on-ink`);
    assert.ok(contrast(soft, lit) >= AA, `${p.id} on-ink-soft ${contrast(soft, lit).toFixed(2)}`);
    assert.ok(contrast(p.palette.accent2, lit) >= AA, `${p.id} accent2 eyebrow ${contrast(p.palette.accent2, lit).toFixed(2)}`);
  }
});

test('4. Lawn hero: the selected frequency subtitle and the Plan chip clear AA for every lawn preset', () => {
  const s = src('hero/LawnHero.tsx');
  assert.match(s, /'color-mix\(in srgb, var\(--ink-panel-2\) 82%, var\(--on-ink\)\)'/);
  assert.match(s, /background: 'color-mix\(in srgb, var\(--accent\) 6%, var\(--bg\)\)'/);
  for (const p of presetsForTemplate('lawn-care')) {
    const v = varsFor(p.palette);
    const sub = cssMix(v['--ink-panel-2'], 82, v['--on-ink']);
    assert.ok(contrast(sub, v['--on-ink']) >= AA, `${p.id} Mar to Oct ${contrast(sub, v['--on-ink']).toFixed(2)}`);
    const chip = cssMix(p.palette.accent, 6, p.palette.bg);
    assert.ok(contrast(v['--accent-text'], chip) >= AA, `${p.id} Plan chip ${contrast(v['--accent-text'], chip).toFixed(2)}`);
  }
});
