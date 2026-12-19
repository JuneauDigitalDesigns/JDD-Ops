// Several templates per industry (Xander, 2026-11-28: "a menu for templates. It shows all of the
// industry verticals, and within each one we'll have two templates each. One of those templates
// for each industry vertical will be the standard that we've already built.").
//
// - Every Standard template keeps its industry's id ('hvac', 'roofing', ...), so a saved site, its
//   page ids ('hvac:area') and its colour presets are read exactly as before.
// - A second template has its own id ('hvac-frame'), its own nav and footer (how a saved site says
//   which template it is), its own palettes and its own font, applied with its layout.
// - A lead's colour pick stays per industry: a template's own palettes are not lead presets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  TEMPLATES, VERTICAL_TEMPLATES, templatesFor, templateById, templateIdFor, applyTemplate, applyVerticalTemplate,
  verticalOfTemplate, templateLook, syncServicePages, syncAreaPages, verticalServicePage,
} from '../src/app/c/[slug]/build/vertical-templates.tsx';
import { validateComposition } from '../src/lib/pages.ts';
import { presetsForTemplate, colorPresetById, matchColorPreset } from '../src/data/palette-presets.ts';
import { typographyFor } from '../src/lib/fonts.ts';
import { presetFor } from '../src/lib/verticals.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function catalog() {
  const src = readFileSync(path.join(ROOT, 'src/lib/export.ts'), 'utf8');
  const block = /export const CATALOG[^{]*\{([\s\S]*?)\n\};/.exec(src)[1];
  const out = {};
  for (const m of block.matchAll(/^\s*(\w+):\s*\[([^\]]*)\]/gm)) out[m[1]] = [...m[2].matchAll(/'([^']+)'/g)].map((x) => x[1]);
  return out;
}
const refsOf = (comp) => [comp.chrome.nav, comp.chrome.footer, comp.chrome.seo, ...comp.pages.flatMap((p) => p.sections)];

test('every Standard keeps its industry id; HVAC also has Full frame', () => {
  for (const [vertical, t] of Object.entries(VERTICAL_TEMPLATES)) {
    assert.equal(t.id, vertical, `${vertical}: the Standard id is the industry id`);
  }
  assert.deepEqual(templatesFor('hvac').map((t) => [t.id, t.name]), [['hvac', 'Ledger'], ['hvac-frame', 'Full frame']]);
  assert.equal(templateById('hvac-frame').vertical, 'hvac');
  assert.equal(verticalOfTemplate('hvac-frame'), 'hvac');
  assert.equal(verticalOfTemplate('roofing'), 'roofing');
  assert.equal(templateById('nope'), null);
});

// Every template works for every industry (Xander, 2026-12-16: "make the template picker agnostic
// to the industry"). The Studio lists them all in one list, so six cards named "Standard" could not
// be told apart; each Standard got a name from its look, approved word for word on 2026-12-19.
test('one list of every template, each with its own name that names no trade', () => {
  assert.deepEqual(TEMPLATES.map((t) => [t.id, t.name]), [
    ['hvac', 'Ledger'], ['hvac-frame', 'Full frame'],
    ['roofing', 'Estimate'], ['roofing-horizon', 'Horizon'],
    ['lawn-care', 'Garden'], ['lawn-planbar', 'Plan bar'],
    ['plumbing', 'Split panel'], ['plumbing-desk', 'Front desk'],
    ['car-detailing', 'Glass'], ['car-detailing-lanes', 'Lanes'],
    ['pressure-washing', 'Photo cards'],
  ]);
  assert.equal(new Set(TEMPLATES.map((t) => t.name.toLowerCase())).size, TEMPLATES.length, 'no two cards share a name');
  const studio = readFileSync(path.join(ROOT, 'src/app/c/[slug]/build/PageStudio.tsx'), 'utf8');
  assert.match(studio, /\{TEMPLATES\.map\(\(tmpl\)/, 'the popover lists every template');
  assert.doesNotMatch(studio, /aria-label="Industry"|templatesIndustry|templatesFor\(/, 'with no industry row in front of it');
  assert.match(studio, /\{tmpl\.name\}/, 'each card shows its own name');
});

test('every template builds a valid composition whose components the export accepts, with its own nav and footer', () => {
  const CATALOG = catalog();
  const chromes = new Set();
  for (const t of TEMPLATES) {
    const comp = t.build();
    assert.doesNotThrow(() => validateComposition(comp), `${t.id}: invalid composition`);
    for (const ref of refsOf(comp)) assert.ok(CATALOG[ref.categoryId]?.includes(ref.name), `${t.id}: ${ref.categoryId}/${ref.name} not in CATALOG`);
    for (const fn of [t.serviceSections, t.areaSections]) for (const ref of fn?.() ?? []) assert.ok(CATALOG[ref.categoryId]?.includes(ref.name), `${t.id}: ${ref.name} not in CATALOG`);
    const key = `${comp.chrome.nav.name}|${comp.chrome.footer.name}`;
    assert.ok(!chromes.has(key), `${t.id}: shares its nav and footer with another template`);
    chromes.add(key);
  }
});

test('a saved site says which template it is: templateIdFor finds Full frame, and Standard as before', () => {
  assert.equal(templateIdFor(applyTemplate('hvac-frame')), 'hvac-frame');
  assert.equal(templateIdFor(applyTemplate('hvac')), 'hvac');
  assert.equal(templateIdFor(applyVerticalTemplate('hvac')), 'hvac', 'the industry default is its Standard');
  assert.equal(applyTemplate('nope'), null);
});

test("Full frame's service and town pages are its own, and their page ids name it", () => {
  const comp = syncServicePages(applyTemplate('hvac-frame'), [{ slug: 'ac-repair', label: 'AC Repair' }]);
  const svc = comp.pages.find((p) => p.pageType === 'service');
  assert.equal(svc.templateId, 'hvac-frame:service');
  assert.deepEqual(svc.sections.map((s) => s.name), ['HvacFrameServiceHeader', 'HvacFrameServiceDetail', 'HvacFrameFinalCta']);
  const towns = syncAreaPages(applyTemplate('hvac-frame'), [{ town: 'Maitland', slug: 'maitland' }], []);
  const town = towns.pages.find((p) => p.pageType === 'area');
  assert.equal(town.templateId, 'hvac-frame:area');
  assert.deepEqual(town.sections.map((s) => s.name), ['HvacFrameTownHeader', 'HvacFrameTownBody', 'HvacFrameFinalCta']);
  // Standard is untouched.
  assert.equal(verticalServicePage('hvac', 'ac-repair', 'AC Repair').templateId, 'hvac:service');
});

test('applying a template brings its own palette and font; Standard brings its industry preset as before', () => {
  const frame = templateLook('hvac-frame');
  assert.deepEqual(frame.palette, presetsForTemplate('hvac-frame')[0].palette);
  assert.deepEqual(frame.typography, typographyFor('outfit'));
  const std = templateLook('hvac');
  assert.deepEqual(std.palette, presetFor('hvac').brand.palette);
  assert.deepEqual(std.typography, presetFor('hvac').brand.typography);
});

test("Full frame's four palettes are its own; a lead's colour pick stays per industry", () => {
  const frame = presetsForTemplate('hvac-frame');
  assert.deepEqual(frame.map((p) => p.name), ['Copper Coil', 'Glacier Blue', 'Evergreen', 'Signal Yellow']);
  for (const p of frame) assert.equal(colorPresetById(p.id), null, `${p.id}: not a lead preset`);
  assert.equal(presetsForTemplate('hvac')[0].name, 'Northstar', 'Standard HVAC keeps its palettes');
  assert.equal(matchColorPreset('hvac-frame', frame[1].palette)?.id, frame[1].id, 'the Studio recognises the palette in use');
});
