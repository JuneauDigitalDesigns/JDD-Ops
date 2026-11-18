// The Studio side of colour presets (Xander, approved 2026-11-15: D1, D3, D5).
//
// - Picking a preset writes the WHOLE palette as one edit. A leftover leaf edit (`brand.palette.accent`)
//   would be re-applied on top by applyEdits and quietly un-pick half the preset, and a leftover
//   per-section override (`sectionStyles.*`, which the removed hover editor wrote) would keep one
//   section in its old accent. Both go.
// - The hover editor is gone: nothing in the Studio opens a per-section colour panel any more, and the
//   toolbar's Reset styles button went with it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { withColorPreset } from '../src/lib/colorPresetEdits.ts';
import { defaultColorPreset } from '../src/data/palette-presets.ts';
import { effectiveContent } from '../src/lib/effectiveContent.ts';

const src = (p) => readFileSync(fileURLToPath(new URL(`../src/${p}`, import.meta.url)), 'utf8');
const glacier = { accent: '#0E7490', accentFg: '#FFFFFF', accent2: '#12355B', bg: '#FFFFFF', bgSoft: '#EEF5F8', ink: '#0C2233', inkSoft: '#486070', rule: '#D9E6EC' };

test('a pick replaces the whole palette and clears stale leaf and per-section colour edits', () => {
  const before = {
    'brand.palette': defaultColorPreset('hvac').palette,
    'brand.palette.accent': '#123456',
    'sectionStyles.hero-1': { accent: '#ff0000' },
    'hero.headline': 'Kept',
    'overrides.hero.headline.fontSize': 40,
  };
  const after = withColorPreset(before, glacier);
  assert.deepEqual(after['brand.palette'], glacier);
  assert.equal(after['brand.palette.accent'], undefined);
  assert.equal(after['sectionStyles.hero-1'], undefined);
  assert.equal(after['hero.headline'], 'Kept');
  assert.equal(after['overrides.hero.headline.fontSize'], 40);
  // what the Studio renders: every slot is the preset's
  const site = effectiveContent('hvac', null, null, after);
  assert.deepEqual({ ...site.brand.palette }, glacier);
});

test('a pick is a copy: editing the result never mutates the preset', () => {
  const after = withColorPreset({}, glacier);
  after['brand.palette'].accent = '#000000';
  assert.equal(glacier.accent, '#0E7490');
});

test('the hover editor is removed from the Studio (D5)', () => {
  const studio = src('app/c/[slug]/build/PageStudio.tsx');
  assert.doesNotMatch(studio, /SectionControlPanel/);
  assert.doesNotMatch(studio, /OPEN_DELAY_MS|onPointerEnter/);
  assert.doesNotMatch(studio, /onResetStyles|title="Reset styles"/);
  assert.match(studio, /ColorsDrawer/);
  assert.equal(existsSync(fileURLToPath(new URL('../src/app/c/[slug]/build/SectionControlPanel.tsx', import.meta.url))), false);
  const wizard = src('app/c/[slug]/build/BuildWizard.tsx');
  assert.doesNotMatch(wizard, /resetStyles/);
});

test('sections still render their saved sectionStyles, so the preview matches what an export ships', () => {
  // The export keeps reading sectionStyles (lib/export.ts wirePages); the Studio must too, or an old
  // saved session would preview one colour and ship another.
  // The Studio draws its sections through page-nodes.tsx (2026-11-18), which applies them.
  assert.match(src('app/c/[slug]/build/page-nodes.tsx'), /sectionVars\(content\.brand, content\.sectionStyles\?\.\[styleKeyFor\(ref\)\]\)/);
  assert.match(src('app/c/[slug]/build/PageStudio.tsx'), /pageNodes\(/);
  assert.match(src('lib/export.ts'), /sectionVars\(CONTENT\.brand, CONTENT\.sectionStyles/);
});
