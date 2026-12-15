// The Colors drawer's palette history and pick, kept per client and across templates (Xander,
// 2026-12-15: "the generated colors should be recorded and stay and be accessible by batch ... across
// every template. And when a color is selected, it should persist").
//
// Bugs these encode (all found on 2026-12-15 in the live clients' drafts):
// - A template switch put the new template's DEFAULT palette over a picked one. _e2e_test_growth's
//   repo had its pick (#0A3460) and its newer draft had Roofing's Clay & Amber (#B4512A); so did
//   _e2e_test_website (#2A5BA3 → #B4512A). carryPalette keeps the pick: worn on the new template.
// - The batches lived only in the browser tab, and were hidden the moment the template changed, so a
//   reload, leaving the client or a template switch lost every palette generated. store.ts keeps them.
// - The export strips `_meta.generatedPalette` from every repo, so after a Deploy the Studio opened on
//   the repo's palette with no name ("Current colors"). wornGenerated finds the name in the saved pick.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { presetsForTemplate, PALETTE_SLOTS } from '../src/data/palette-presets.ts';
import { checkPalette } from '../src/lib/palette-gen/check.ts';
import { paletteRolesFor } from '../src/lib/palette-gen/roles.ts';
import { wearOn, carryPalette, samePalette } from '../src/lib/palette-gen/wear.ts';
import {
  withGeneratedPalette, generatedPaletteMark, wornGenerated, withColorPreset,
} from '../src/lib/colorPresetEdits.ts';
import {
  readStore, readLogo, saveInputs, appendBatch, savePick, cleanPick, cleanChips, logoHasBatch, logoIdOf,
  promotePaletteFiles, emptyStore, MAX_BATCHES, STORE_FILE, LOGO_FILE,
} from '../src/lib/palette-gen/store.ts';
import { applyEdits } from '@jdd/ui/merge';

const FIX = join(import.meta.dirname, 'fixtures', 'palette-gen');
const RECORDED = JSON.parse(readFileSync(join(FIX, 'sonnet-answer.json'), 'utf8'));
// The recorded answer was made for HVAC Standard; its options' palettes are sources for 'hvac'.
const OPTION = JSON.parse(RECORDED.text).options[0];
const SOURCE = wearOn(OPTION.palette, 'hvac').palette;
const PNG = readFileSync(join(FIX, 'logo.png'));

let dir;
beforeEach(() => { dir = mkdtempSync(join(tmpdir(), 'jdd-palette-history-')); });
afterEach(() => { rmSync(dir, { recursive: true, force: true }); });

// ── Wearing a palette on any template ────────────────────────────────────────────

test('on the template it was made for, a palette is worn exactly as generated', () => {
  const again = wearOn(SOURCE, 'hvac');
  assert.ok(again.ok);
  assert.deepEqual(again.palette, SOURCE);
  assert.deepEqual(again.fixes, []);
});

test('on every other template it is checked and fixed for that template\'s pairs, or refused', () => {
  for (const id of ['roofing', 'plumbing', 'hvac-frame', 'roofing-horizon', 'plumbing-desk', 'lawn-planbar', 'car-detailing-lanes']) {
    const w = wearOn(SOURCE, id);
    if (!w.ok) continue; // refused is allowed; shown as "Can't be made readable on this template"
    assert.ok(checkPalette(w.palette, paletteRolesFor(id)).pass, id);
    // a template that doesn't draw accent2 keeps its own default there
    if (paletteRolesFor(id).accent2 === 'unused') assert.equal(w.palette.accent2, presetsForTemplate(id)[0].palette.accent2.toUpperCase(), id);
  }
  const black = Object.fromEntries(PALETTE_SLOTS.map((s) => [s, '#000000']));
  assert.equal(wearOn(black, 'roofing').ok, false);
  assert.equal(wearOn(SOURCE, 'health'), null, 'no role map, no wearing');
});

// ── A template switch keeps the pick ─────────────────────────────────────────────

test('a template switch keeps a generated pick, worn on the new template (not the default)', () => {
  const generated = { name: OPTION.name, source: SOURCE };
  const carried = carryPalette({ current: SOURCE, fromTemplate: 'hvac', toTemplate: 'roofing', generated });
  assert.ok(carried, 'the pick is carried, not swapped for Clay & Amber');
  assert.notDeepEqual(carried.palette, presetsForTemplate('roofing')[0].palette);
  assert.ok(checkPalette(carried.palette, paletteRolesFor('roofing')).pass);
  assert.equal(carried.generated.name, OPTION.name);
});

test('switching away and back returns exactly the palette that was picked (worn from its source)', () => {
  const generated = { name: OPTION.name, source: SOURCE };
  const there = carryPalette({ current: SOURCE, fromTemplate: 'hvac', toTemplate: 'hvac-frame', generated });
  const back = carryPalette({ current: there.palette, fromTemplate: 'hvac-frame', toTemplate: 'hvac', generated: there.generated });
  assert.deepEqual(back.palette, SOURCE);
});

test('a preset carries to the new template\'s preset of the same name, else to its default', () => {
  const harbor = presetsForTemplate('plumbing').find((p) => p.name === 'Harbor');
  const toDesk = carryPalette({ current: harbor.palette, fromTemplate: 'plumbing', toTemplate: 'plumbing-desk', generated: null });
  assert.deepEqual(toDesk.palette, presetsForTemplate('plumbing-desk').find((p) => p.name === 'Harbor').palette);
  const northstar = presetsForTemplate('hvac')[0];
  assert.equal(carryPalette({ current: northstar.palette, fromTemplate: 'hvac', toTemplate: 'hvac-frame', generated: null }), null);
  // a client's own colours (no preset, no pick) still take the default
  assert.equal(carryPalette({ current: { ...northstar.palette, accent: '#123456' }, fromTemplate: 'hvac', toTemplate: 'roofing', generated: null }), null);
});

// ── The site's record of the pick, and the saved one after an export ─────────────

test('the mark keeps the source; a mark from before sources counts its palette as the source', () => {
  const worn = wearOn(SOURCE, 'roofing').palette;
  const site = applyEdits({ _meta: {}, brand: { palette: {} } }, withGeneratedPalette({}, worn, OPTION.name, SOURCE));
  const mark = generatedPaletteMark(site);
  assert.deepEqual(mark.palette, worn);
  assert.deepEqual(mark.source, SOURCE);
  const old = { _meta: { generatedPalette: { name: 'Old', palette: SOURCE } }, brand: { palette: SOURCE } };
  assert.deepEqual(generatedPaletteMark(old).source, SOURCE);
});

test('after an export strips the mark, the saved pick still names the palette the site wears', () => {
  const worn = wearOn(SOURCE, 'roofing').palette;
  const exported = { _meta: {}, brand: { palette: worn } }; // no generatedPalette: the export removed it
  const pick = { name: OPTION.name, source: SOURCE };
  assert.equal(wornGenerated(exported, pick, 'roofing')?.name, OPTION.name);
  assert.equal(wornGenerated(exported, null, 'roofing'), null, 'with no saved pick it is "Current colors"');
  // a palette changed since is not the pick any more
  assert.equal(wornGenerated({ ...exported, brand: { palette: { ...worn, rule: '#010203' } } }, pick, 'roofing'), null);
  // and a preset picked since is not either
  assert.equal(wornGenerated(applyEdits(exported, withColorPreset({}, presetsForTemplate('roofing')[0].palette)), pick, 'roofing'), null);
});

// ── The saved history ────────────────────────────────────────────────────────────

const batchOf = (templateId, names) => ({ templateId, note: 'n', options: names.map((name) => ({ ...OPTION, name })) });

test('batches are saved with their template and logo, numbered for good, the last 40 kept', () => {
  assert.deepEqual(readStore(dir, null), emptyStore(null));
  const a = appendBatch(dir, null, { ...batchOf('hvac', ['A1', 'A2', 'A3']), logo: PNG });
  assert.equal(a.batch.n, 1);
  assert.equal(a.batch.templateId, 'hvac');
  assert.equal(a.batch.logoId, logoIdOf(PNG));
  assert.ok(existsSync(join(dir, LOGO_FILE)));
  appendBatch(dir, null, batchOf('roofing', ['B1']));
  const s = readStore(dir, null);
  assert.deepEqual(s.batches.map((b) => [b.n, b.templateId]), [[1, 'hvac'], [2, 'roofing']], 'every template\'s batches, together');
  for (let i = 0; i < MAX_BATCHES + 3; i++) appendBatch(dir, null, batchOf('hvac', [`C${i}`]));
  const capped = readStore(dir, null);
  assert.equal(capped.batches.length, MAX_BATCHES);
  assert.equal(capped.batches.at(-1).n, MAX_BATCHES + 5, 'numbers are never reused after old batches roll off');
});

test('the logo, its colours and the note are kept; a bad colour is dropped', () => {
  saveInputs(dir, null, { logo: PNG, colors: [{ hex: '#1c3d5e', share: 0.6, source: 'image' }, { hex: 'navy' }, { hex: '#1C3D5E' }], note: 'x'.repeat(500) });
  const s = readStore(dir, null);
  assert.deepEqual(s.colors.map((c) => c.hex), ['#1C3D5E']);
  assert.equal(s.note.length, 300);
  assert.ok(readLogo(dir, s).equals(PNG));
  assert.equal(logoHasBatch(s, s.logoId), false);
  appendBatch(dir, null, batchOf('hvac', ['A1']));
  assert.equal(logoHasBatch(readStore(dir, null), s.logoId), true, 'a logo\'s second batch is a regenerate');
  saveInputs(dir, null, { logo: null });
  assert.equal(readStore(dir, null).logoId, null);
  assert.equal(readLogo(dir, readStore(dir, null)), null);
  assert.deepEqual(cleanChips([{ hex: '#ABCDEF', on: false, background: true }]), [{ hex: '#ABCDEF', share: null, source: 'image', background: true, on: false }]);
});

test('the pick is saved by name and source; a malformed one is refused', () => {
  const pick = cleanPick({ name: ' Bayside  Navy ', source: SOURCE, templateId: 'hvac' }, new Date('2026-12-15T12:00:00Z'));
  assert.deepEqual(pick, { name: 'Bayside Navy', source: SOURCE, templateId: 'hvac', at: '2026-12-15T12:00:00.000Z' });
  savePick(dir, null, pick);
  assert.deepEqual(readStore(dir, null).pick, pick);
  assert.equal(cleanPick({ name: 'X', source: { ...SOURCE, accent2: undefined }, templateId: 'hvac' }), null);
  assert.equal(cleanPick({ name: 'X', source: SOURCE, templateId: 'health' }), null);
  assert.equal(cleanPick({ name: '', source: SOURCE, templateId: 'hvac' }), null);
});

test('a mockup\'s history belongs to one lead: another session reads it as empty and replaces it', () => {
  appendBatch(dir, 's-lead-a', batchOf('roofing', ['Lead A palette']));
  assert.equal(readStore(dir, 's-lead-a').batches.length, 1);
  assert.deepEqual(readStore(dir, 's-lead-b'), emptyStore('s-lead-b'), 'the next lead never sees it');
  appendBatch(dir, 's-lead-b', batchOf('roofing', ['Lead B palette']));
  assert.deepEqual(readStore(dir, 's-lead-b').batches.map((b) => b.options[0].name), ['Lead B palette']);
  assert.equal(readStore(dir, 's-lead-a').batches.length, 0);
});

test('Promote makes this lead\'s history the new client\'s; another lead\'s stays behind', () => {
  const to = mkdtempSync(join(tmpdir(), 'jdd-palette-promoted-'));
  try {
    appendBatch(dir, 's-a', { ...batchOf('roofing', ['Picked']), logo: PNG });
    savePick(dir, 's-a', cleanPick({ name: 'Picked', source: SOURCE, templateId: 'roofing' }));
    assert.equal(promotePaletteFiles(dir, to, 's-old'), false, 'a stale session carries nothing');
    assert.ok(!existsSync(join(to, STORE_FILE)));
    assert.equal(promotePaletteFiles(dir, to, 's-a'), true);
    const s = readStore(to, null);
    assert.equal(s.session, null);
    assert.equal(s.pick.name, 'Picked');
    assert.equal(s.batches.length, 1);
    assert.ok(readLogo(to, s).equals(PNG));
  } finally {
    rmSync(to, { recursive: true, force: true });
  }
});

test('an unreadable history file reads as empty instead of breaking the drawer', () => {
  writeFileSync(join(dir, STORE_FILE), '{not json');
  assert.deepEqual(readStore(dir, null), emptyStore(null));
  assert.ok(samePalette(SOURCE, { ...SOURCE }));
});
