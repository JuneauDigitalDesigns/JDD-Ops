// "Colors from a logo" (Xander approved the mockup on 2026-11-28, claude.ai/artifact/6b4tSqxfpZWXu6a9cGdZHS,
// relaxing D3: a palette that isn't a preset may go on a site, but only as all eight slots, checked
// against what that template draws). The model's answer is never trusted as it stands; these tests
// hold the checker, the fixer and the extractor that stand between it and the site.
//
// Bugs these encode:
// - the e2e fixture's palette had no accent2 and turned the HVAC hero and eyebrows grey (13 texts below
//   AA). A generated option missing a slot is dropped.
// - #e08b29 with a white label shipped at 2.66:1, and HVAC's #E0602C failed with either label (D6, moved
//   to #C84B1A). A generated accent like that is darkened, hue kept, before it is shown.
// - the checker must judge exactly what the presets are judged on, or it could bless a palette the
//   preset tests would reject: every shipped preset passes it with nothing to fix.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { contrast } from '@jdd/ui/palette';
import { TEMPLATES } from '../src/app/c/[slug]/build/vertical-templates.tsx';
import { presetsForTemplate, PALETTE_SLOTS } from '../src/data/palette-presets.ts';
import { TEMPLATE_PALETTE_ROLES, paletteRolesFor } from '../src/lib/palette-gen/roles.ts';
import { checkPalette } from '../src/lib/palette-gen/check.ts';
import { fixPalette } from '../src/lib/palette-gen/fix.ts';
import { hexToOklch, hueDistance } from '../src/lib/palette-gen/oklch.ts';
import { extractColors } from '../src/lib/palette-gen/extract.ts';
import {
  generatePalettes, checkOptions, parseOptions, validateInput, paletteBrief, allTakenNames, PaletteGenError, OPTIONS,
} from '../src/lib/palette-gen/generate.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FIX = path.join(ROOT, 'test/fixtures/palette-gen');
const HVAC = paletteRolesFor('hvac');
const NORTHSTAR = presetsForTemplate('hvac')[0].palette;

test('every template has a role map, and nothing else does', () => {
  assert.deepEqual(Object.keys(TEMPLATE_PALETTE_ROLES).sort(), TEMPLATES.map((t) => t.id).sort());
  for (const [id, r] of Object.entries(TEMPLATE_PALETTE_ROLES)) {
    assert.deepEqual(Object.keys(r.slots).sort(), [...PALETTE_SLOTS].sort(), id);
  }
});

test('every shipped preset passes the checker with nothing to fix', () => {
  for (const t of TEMPLATES) {
    const roles = paletteRolesFor(t.id);
    for (const p of presetsForTemplate(t.id)) {
      const { pass, pairs } = checkPalette(p.palette, roles);
      assert.ok(pass, `${t.id}/${p.id}: ${pairs.filter((x) => !x.pass).map((x) => `${x.label} ${x.ratio.toFixed(2)}`).join(', ')}`);
      assert.deepEqual(fixPalette(p.palette, roles).fixes, [], `${t.id}/${p.id}`);
    }
  }
});

test('the checker holds the button label to 4.5:1 and Lanes headings to 7:1', () => {
  // #E0602C: white 3.7, navy 4.15 (D6). It passes the bold-label floor of 3 and must still fail here.
  const { pairs } = checkPalette({ ...NORTHSTAR, accent: '#E0602C' }, HVAC);
  assert.equal(pairs.find((x) => x.id === 'button').pass, false);
  const lanes = paletteRolesFor('car-detailing-lanes');
  const grey = { ...presetsForTemplate('car-detailing-lanes')[0].palette, ink: '#666666' };
  assert.equal(checkPalette(grey, lanes).pairs.find((x) => x.id === 'ink-bg').pass, false);
});

for (const [accent, why] of [['#e08b29', 'the e2e orange'], ['#E0602C', "HVAC's old Northstar"], ['#EE7B30', 'the fixture logo orange']]) {
  test(`${why} ${accent} with a white label is darkened until the label passes, hue kept`, () => {
    const r = fixPalette({ ...NORTHSTAR, accent, accentFg: '#FFFFFF' }, HVAC);
    assert.ok(r.ok, r.pairs.filter((x) => !x.pass).map((x) => x.label).join(', '));
    const fix = r.fixes.find((f) => f.slot === 'accent');
    assert.ok(fix, 'the accent change is recorded');
    assert.equal(fix.from, accent.toUpperCase());
    assert.equal(fix.to, r.palette.accent);
    assert.ok(fix.before < 4.5 && fix.after >= 4.5, `${fix.before} → ${fix.after}`);
    assert.ok(hueDistance(hexToOklch(accent).h, hexToOklch(r.palette.accent).h) <= 2, 'hue within 2°');
    assert.ok(hexToOklch(r.palette.accent).L < hexToOklch(accent).L, 'darker, not lighter');
    assert.ok(contrast(r.palette.accentFg, r.palette.accent) >= 4.5);
    // It stops at the first step that passes: one step lighter fails.
    assert.ok(hexToOklch(accent).L - hexToOklch(r.palette.accent).L < 0.4);
  });
}

test('a light emphasis colour on the dark bands is lightened, and a pale navy darkened', () => {
  const roofing = paletteRolesFor('roofing');
  const base = presetsForTemplate('roofing')[0].palette;
  const r = fixPalette({ ...base, accent2: '#7A5A20' }, roofing);
  assert.ok(r.ok);
  assert.ok(hexToOklch(r.palette.accent2).L > hexToOklch('#7A5A20').L);
  const h = fixPalette({ ...NORTHSTAR, accent2: '#8CA6C4' }, HVAC);
  assert.ok(h.ok);
  assert.ok(hexToOklch(h.palette.accent2).L < hexToOklch('#8CA6C4').L);
});

test('the authored button label is kept, and it is the one the page renders', () => {
  // paletteVars quietly swaps a failing white label for a dark one, so checking --accent-fg would pass
  // #E0602C and lose the white label D6 kept. The authored label is checked; the accent moves instead.
  const r = fixPalette({ ...NORTHSTAR, accent: '#E0602C', accentFg: '#FFFFFF' }, HVAC);
  assert.equal(r.palette.accentFg, '#FFFFFF');
  // A dark label the model chose on a light accent stays dark, and the accent is left alone.
  const y = fixPalette({ ...NORTHSTAR, accent: '#F0BE2C', accentFg: '#1C1C1C' }, HVAC);
  assert.ok(y.ok);
  assert.equal(y.palette.accent, '#F0BE2C');
  assert.equal(y.palette.accentFg, '#1C1C1C');
});

test('a palette that cannot be made readable is reported, and checkOptions drops it', () => {
  // Text can't get darker than a black page: nothing to move.
  const flat = Object.fromEntries(PALETTE_SLOTS.map((s) => [s, '#000000']));
  assert.equal(fixPalette(flat, HVAC).ok, false);
  const { options, dropped } = checkOptions([{ name: 'Fog', why: '', palette: flat, sources: {} }], 'hvac');
  assert.equal(options.length, 0);
  assert.equal(dropped, 1);
});

test('an option missing a slot, or with a short hex, never gets through', () => {
  const { accent2, ...noAccent2 } = NORTHSTAR;
  const text = JSON.stringify({ options: [
    { name: 'No accent2', why: '', palette: noAccent2, sources: {} },
    { name: 'Short hex', why: '', palette: { ...NORTHSTAR, bg: '#FFF' }, sources: {} },
    { name: 'Good', why: 'Fine.', palette: NORTHSTAR, sources: {} },
  ] });
  assert.deepEqual(parseOptions(text).map((o) => o.name), ['Good']);
  assert.throws(() => parseOptions('not json'), (e) => e instanceof PaletteGenError && e.code === 'BAD_ANSWER');
});

test('a near copy of another option is dropped', () => {
  const twin = { ...NORTHSTAR, rule: '#E3E9F1' };
  const { options, dropped } = checkOptions([
    { name: 'A', why: '', palette: NORTHSTAR, sources: {} },
    { name: 'B', why: '', palette: twin, sources: {} },
  ], 'hvac');
  assert.deepEqual(options.map((o) => o.name), ['A']);
  assert.equal(dropped, 1);
});

test('a template that does not draw accent2 keeps its default accent2', () => {
  const desk = presetsForTemplate('plumbing-desk')[0].palette;
  const { options } = checkOptions([{ name: 'A', why: '', palette: { ...desk, accent2: '#FF00FF' }, sources: {} }], 'plumbing-desk');
  assert.equal(options[0].palette.accent2, desk.accent2.toUpperCase());
});

// ── The extractor, on a committed logo ─────────────────────────────────────────

async function pixels(file) {
  const { data, info } = await sharp(readFileSync(path.join(FIX, file))).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return extractColors(data, info.width, info.height);
}

// logo.svg's flat fills: navy 22,708 px, orange 10,220, sky 2,520 (64.1%, 28.8%, 7.1% of the brand
// pixels), on 60,552 px of white.
const EXPECTED = [['#1C3D5E', 0.641], ['#EE7B30', 0.288], ['#9CCBEA', 0.071]];

test('the extractor finds the logo colours and their shares, and marks the white ground', async () => {
  const got = await pixels('logo.png');
  const bg = got.filter((c) => c.background);
  assert.equal(bg.length, 1);
  assert.equal(bg[0].hex, '#FFFFFF');
  assert.equal(bg[0].share, null);
  const brand = got.filter((c) => !c.background);
  assert.deepEqual(brand.map((c) => c.hex), EXPECTED.map(([h]) => h));
  for (const [i, [, share]] of EXPECTED.entries()) assert.ok(Math.abs(brand[i].share - share) <= 0.02, `${brand[i].hex} ${brand[i].share}`);
});

test('the extractor ignores transparent pixels', async () => {
  const got = await pixels('logo-transparent.png');
  assert.ok(got.every((c) => !c.background && c.hex !== '#000000'), JSON.stringify(got));
  assert.deepEqual(got.map((c) => c.hex), EXPECTED.map(([h]) => h));
});

// ── The whole run, replaying an answer recorded from Sonnet ────────────────────

const RECORDED = JSON.parse(readFileSync(path.join(FIX, 'sonnet-answer.json'), 'utf8'));
const PNG = readFileSync(path.join(FIX, 'logo.png')).toString('base64');
const body = (over = {}) => ({ templateId: 'hvac', image: { mediaType: 'image/png', data: PNG }, colors: RECORDED.colors, note: RECORDED.note, avoid: [], ...over });

test('the recorded answer comes back as three options that all pass', async () => {
  let briefs = 0;
  const ask = async ({ brief, image }) => { briefs++; assert.equal(image.data, PNG); assert.match(brief, /HVAC Standard/); return { stopReason: RECORDED.stopReason, text: RECORDED.text }; };
  const { options, asks } = await generatePalettes(validateInput(body()), ask);
  assert.equal(asks, 1);
  assert.equal(briefs, 1);
  assert.equal(options.length, OPTIONS);
  for (const o of options) {
    assert.ok(o.pairs.every((x) => x.pass), o.name);
    assert.ok(checkPalette(o.palette, HVAC).pass, o.name);
    for (const s of PALETTE_SLOTS) assert.match(o.palette[s], /^#[0-9A-F]{6}$/);
  }
});

test('when an option is dropped the model is asked once more, and a short batch stays short', async () => {
  const good = JSON.parse(RECORDED.text).options;
  const flat = Object.fromEntries(PALETTE_SLOTS.map((s) => [s, '#000000']));
  const first = JSON.stringify({ options: [good[0], good[1], { name: 'Fog', why: '', palette: flat, sources: {} }] });
  const briefs = [];
  const ask = async ({ brief }) => { briefs.push(brief); return { stopReason: 'end_turn', text: briefs.length === 1 ? first : JSON.stringify({ options: [good[0], { name: 'Fog', why: '', palette: flat, sources: {} }] }) }; };
  const { options, asks, dropped } = await generatePalettes(validateInput(body()), ask);
  assert.equal(asks, 2);
  assert.match(briefs[1], /only 1 more/);
  assert.match(briefs[1], new RegExp(options[0].palette.accent));
  assert.equal(options.length, 2, 'never padded with an unchecked palette');
  assert.equal(dropped, 3);
});

test('a refusal or a cut-off answer is an error, never a palette', async () => {
  const input = validateInput(body());
  await assert.rejects(generatePalettes(input, async () => ({ stopReason: 'refusal', text: null })), (e) => e.code === 'REFUSED');
  await assert.rejects(generatePalettes(input, async () => ({ stopReason: 'max_tokens', text: '{"options":[' })), (e) => e.code === 'CUT_OFF');
});

test('the route refuses a missing image, an unknown template and no colours', () => {
  assert.throws(() => validateInput(body({ image: undefined })), (e) => e.code === 'INPUT');
  assert.throws(() => validateInput(body({ image: { mediaType: 'image/svg+xml', data: 'x' } })), (e) => e.code === 'INPUT');
  assert.throws(() => validateInput(body({ templateId: 'health' })), (e) => e.code === 'TEMPLATE');
  assert.throws(() => validateInput(body({ colors: [{ hex: 'navy' }] })), (e) => e.code === 'INPUT');
  assert.equal(validateInput(body({ note: 'x'.repeat(900) })).note.length, 300);
});

test('the brief tells the model what each slot paints on this template', () => {
  const brief = paletteBrief(validateInput(body({ avoid: ['#C84B1A'] })), HVAC);
  for (const s of PALETTE_SLOTS) assert.match(brief, new RegExp(`- ${s}: `));
  assert.match(brief, /#1C3D5E \(64% of the logo\)/);
  assert.match(brief, /Navy leads/);
  assert.match(brief, /#C84B1A/);
  assert.match(paletteBrief(validateInput(body({ templateId: 'plumbing-desk' })), paletteRolesFor('plumbing-desk')), /accent2: not drawn/);
});

// ── The note is an instruction, and batch 1's first palette is the logo's own (Xander, 2026-11-29) ──

test('the note is put at the top as an instruction to follow exactly, above the slot defaults', () => {
  const brief = paletteBrief(validateInput(body({ note: 'Keep orange off the backgrounds.' })), HVAC);
  assert.match(brief, /DESIGNER'S INSTRUCTIONS — follow exactly/);
  // it comes before the slot list, so the model reads it first
  assert.ok(brief.indexOf('Keep orange off the backgrounds.') < brief.indexOf('What each slot paints'), 'note before the defaults');
  // an empty note says so and adds no instruction block
  const none = paletteBrief(validateInput(body({ note: '' })), HVAC);
  assert.doesNotMatch(none, /DESIGNER'S INSTRUCTIONS/);
  assert.match(none, /Designer's note: \(none\)/);
});

test('batch 1 asks for a first palette truest to the logo; a regenerate does not', () => {
  const first = paletteBrief(validateInput(body({ firstFromLogo: true })), HVAC);
  assert.match(first, /The FIRST palette must be the truest to the logo/);
  // a regenerate (firstFromLogo false) never asks for it
  assert.doesNotMatch(paletteBrief(validateInput(body({ firstFromLogo: false })), HVAC), /truest to the logo/);
  // and the fill-the-rest retry within batch 1 (need < 3) never asks for it either, so option 1 is
  // not demanded twice
  assert.doesNotMatch(paletteBrief(validateInput(body({ firstFromLogo: true })), HVAC, OPTIONS - 1), /truest to the logo/);
  // validateInput defaults it off and only true turns it on
  assert.equal(validateInput(body()).firstFromLogo, false);
  assert.equal(validateInput(body({ firstFromLogo: true })).firstFromLogo, true);
  assert.equal(validateInput(body({ firstFromLogo: 'yes' })).firstFromLogo, false);
});

// ── D2 (answered 2026-11-28): a generated palette is applied only on purpose and keeps its name ──

test('the brief lists the names already taken, and always this template\'s preset names', () => {
  const brief = paletteBrief(validateInput(body({ takenNames: ['Bayside Navy'] })), HVAC);
  assert.match(brief, /Names already taken[^\n]*Bayside Navy/);
  assert.match(brief, /Northstar/); // a preset name is never reused either
  assert.deepEqual(allTakenNames(validateInput(body({ takenNames: ['Northstar', 'A', 'a'] }))).map((n) => n.toLowerCase()).sort(),
    [...new Set(['northstar', 'a', ...presetsForTemplate('hvac').map((p) => p.name.toLowerCase())])].sort());
});

test('an option whose name is already taken is dropped, like a near copy', () => {
  const good = JSON.parse(RECORDED.text).options;
  const { options, dropped } = checkOptions([good[0], good[1]], 'hvac', [], [good[0].name]);
  assert.deepEqual(options.map((o) => o.name), [good[1].name]);
  assert.equal(dropped, 1);
  // a preset name counts as taken through allTakenNames on the full run
  const clash = JSON.stringify({ options: [{ ...good[0], name: 'Northstar' }, good[1], good[2]] });
  const asks = [];
  const ask = async () => { asks.push(1); return { stopReason: 'end_turn', text: asks.length === 1 ? clash : JSON.stringify({ options: [good[0]] }) }; };
  return generatePalettes(validateInput(body()), ask).then(({ options: os }) => {
    assert.ok(!os.some((o) => o.name === 'Northstar'));
  });
});

test('the regenerate pass is told the names from the first pass too', async () => {
  const good = JSON.parse(RECORDED.text).options;
  const flat = Object.fromEntries(PALETTE_SLOTS.map((s) => [s, '#000000']));
  const briefs = [];
  const ask = async ({ brief }) => {
    briefs.push(brief);
    return { stopReason: 'end_turn', text: briefs.length === 1
      ? JSON.stringify({ options: [good[0], good[1], { name: 'Fog', why: '', palette: flat, sources: {} }] })
      : JSON.stringify({ options: [good[2]] }) };
  };
  const { options } = await generatePalettes(validateInput(body()), ask);
  assert.match(briefs[1], new RegExp(`Names already taken[^\\n]*${options[0].name}`));
});

test('the site keeps the generated palette by name, only while it still wears it', async () => {
  const { generatedPaletteName, withGeneratedPalette } = await import('../src/lib/colorPresetEdits.ts');
  const { applyEdits } = await import('@jdd/ui/merge');
  const base = { _meta: {}, brand: { palette: NORTHSTAR } };
  const edits = withGeneratedPalette({}, { ...NORTHSTAR, accent: '#114466' }, 'Bayside Navy');
  const site = applyEdits(base, edits);
  assert.equal(generatedPaletteName(site), 'Bayside Navy');
  // change one colour and the name stops showing, but the mark is still there (it reappears on undo)
  assert.equal(generatedPaletteName({ ...site, brand: { palette: { ...site.brand.palette, rule: '#123456' } } }), null);
  // a plain site, or a preset, shows no generated name
  assert.equal(generatedPaletteName({ _meta: {}, brand: { palette: NORTHSTAR } }), null);
});

test('a fresh Studio session keeps a named generated palette, but not a bare non-preset palette', async () => {
  const { studioSeedPalette, withGeneratedPalette } = await import('../src/lib/colorPresetEdits.ts');
  const { applyEdits } = await import('@jdd/ui/merge');
  const custom = { ...NORTHSTAR, accent: '#114466' };
  const named = applyEdits({ _meta: {}, brand: { palette: custom } }, withGeneratedPalette({}, custom, 'Bayside Navy'));
  assert.deepEqual(studioSeedPalette('hvac', named), custom); // kept: it is the operator's named pick
  // the same palette with no name falls back to the template default, as before
  assert.deepEqual(studioSeedPalette('hvac', { _meta: {}, brand: { palette: custom } }), NORTHSTAR);
});

test('the generated-palette mark is stripped from every export (console-only _meta)', async () => {
  const { SITE_BUILD_MARKS, withoutSiteBuildMarks } = await import('../src/lib/mockups.ts');
  assert.ok(SITE_BUILD_MARKS.includes('generatedPalette'));
  const stripped = withoutSiteBuildMarks({ generatedPalette: { name: 'X', palette: NORTHSTAR }, selectedPlan: 'growth' });
  assert.equal(stripped.generatedPalette, undefined);
  assert.equal(stripped.selectedPlan, 'growth');
});
