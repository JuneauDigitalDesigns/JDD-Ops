// The sales preview's colour pick carries from the lead into the client's site (Xander, approved
// 2026-11-15, D4), under his precedence rule: onboarding's palette, if the client gave one, beats the
// lead's pick. Same order as every other lead fact: console edits > onboarding > lead > preset.
//
// What "gave one" means, exactly (Xander, 2026-11-16, follow-up (a)): the onboarding envelope always
// carries SOME brand.palette, because onboard.js requires one. Since the 2026-11-04 wizard the client
// is never asked for colours: the wizard sends its trade's first schema preset and the agency route
// lists `brand.palette` in `_meta.missing_fields` (markPaletteNotClientChosen, juneau-digital-designs
// app/lib/onboarding-submission.ts). The merge reads that list: a path the intake says it didn't
// supply is not an answer, so the lead's value goes back. An envelope without the mark (a client who
// really chose colours) wins.
//
// This replaced a heuristic (2026-11-15) that treated the schema's ocean-blue default as "skipped".
// It was wrong twice over: a client who really chose ocean-blue lost to the lead, and the real wizard
// sends the TRADE's default preset, not ocean-blue, so on the real path onboarding beat the lead.
//
// Then the Studio has to show it: a fresh Studio session used to seed the template default as an edit,
// which outranks the imported site, so a carried pick was invisible. It now seeds the imported palette
// when it is one of the template's presets.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapBrandIntakeToIntake, palettesForVertical, presetById } from '@jdd/schema';
import { presetFor } from '../src/lib/verticals.ts';
import { applyLeadPatch, mergeIntakeOverLead, leadPaths, suppliedAt } from '../src/lib/leadCarryover.ts';
import { leadSitePatch } from '../src/lib/leadFacts.ts';
import { colorPresetById } from '../src/data/palette-presets.ts';
import { studioSeedPalette } from '../src/lib/colorPresetEdits.ts';

const clone = (v) => JSON.parse(JSON.stringify(v));
const PRESET = presetFor('roofing');
const CEDAR = colorPresetById('cedar').preset.palette;
const LEAD = {
  id: 'lead-c', receivedAt: 1, source: 'manual', stage: 'won', name: 'Dana Ortiz', businessName: 'Acme Roofing',
  phone: '(407) 555-0100', planInterest: 'growth', activity: [], trades: [{ kind: 'vertical', id: 'roofing' }],
  colorPreset: 'cedar',
};
const closeSeed = () => ({ ...clone(PRESET), brand: { ...clone(PRESET.brand), name: 'Acme Roofing LLC' }, _meta: { ...clone(PRESET._meta) } });
const formEnvelope = (overrides = {}) => mapBrandIntakeToIntake({
  selectedPlan: 'growth', receptionistMode: 'forwarded', siteCount: 1, industry: 'roofing',
  brandName: 'Acme Roofing & Gutters', phone: '4075559999', email: 'hello@acme.com', address: '',
  serviceList: [{ name: 'Roof Replacement', tag: 'Roofing' }], existingWebsiteUrl: '',
  images: { heroSlides: [] },
  brandDirection: { differentiators: 'Family run', targetCustomer: '', vibe: [], tone: [], adjectives: [], references: '' },
  ...overrides,
});

test('the lead carries its saved preset as the whole palette; an unknown id carries nothing', () => {
  assert.deepEqual(leadSitePatch(LEAD)['brand.palette'], CEDAR);
  assert.equal(leadSitePatch({ ...LEAD, colorPreset: 'no-such-preset' })['brand.palette'], undefined);
  assert.equal(leadSitePatch({ ...LEAD, colorPreset: undefined })['brand.palette'], undefined);
});

/** What the agency's onboarding route actually sends since the 2026-11-04 wizard: the trade's first
 *  schema preset, with brand.palette marked as not client-supplied (markPaletteNotClientChosen). */
function wizardEnvelope() {
  const env = formEnvelope({ palette: { mode: 'preset', presetId: palettesForVertical('roofing')[0].id } });
  const site = env.sites[0];
  const missing = site._meta.missing_fields ?? [];
  return { ...env, sites: [{ ...site, _meta: { ...site._meta, missing_fields: [...missing, 'brand.palette'] } }, ...env.sites.slice(1)] };
}

test('a template default is not a palette of the site\'s own; a picked preset or chosen colours are', () => {
  assert.equal(suppliedAt('brand.palette', PRESET.brand.palette), false);
  assert.equal(suppliedAt('brand.palette', CEDAR), true, 'a picked preset is a real choice');
  const own = formEnvelope({ palette: { mode: 'custom', accentColor: '#7A1F5C', bgMood: 'white' } }).sites[0].brand.palette;
  assert.equal(suppliedAt('brand.palette', own), true, 'a colour the client chose in onboarding');
  // No value judgement on the schema default any more: it is a palette like any other.
  assert.equal(suppliedAt('brand.palette', formEnvelope().sites[0].brand.palette), true);
});

test('at conversion the lead\'s pick fills the close-seeded site and is marked as a lead fact', () => {
  const { site, filled } = applyLeadPatch(closeSeed(), leadSitePatch(LEAD));
  assert.ok(filled.includes('brand.palette'));
  assert.deepEqual(site.brand.palette, CEDAR);
  assert.ok(leadPaths(site).includes('brand.palette'));
});

test('onboarding through the real wizard (palette not client-supplied) keeps the lead\'s pick', () => {
  const existing = { sites: [applyLeadPatch(closeSeed(), leadSitePatch(LEAD)).site] };
  const incoming = wizardEnvelope();
  assert.notDeepEqual(incoming.sites[0].brand.palette, CEDAR);
  const merged = mergeIntakeOverLead(existing, incoming);
  assert.deepEqual(merged.sites[0].brand.palette, CEDAR);
  assert.ok(leadPaths(merged.sites[0]).includes('brand.palette'), 'still a lead fact');
  assert.ok(!(merged.sites[0]._meta.missing_fields ?? []).includes('brand.palette'), 'and no longer missing');
});

test('onboarding with no lead pick leaves the wizard palette and its missing mark alone', () => {
  const existing = { sites: [applyLeadPatch(closeSeed(), leadSitePatch({ ...LEAD, colorPreset: undefined })).site] };
  const incoming = wizardEnvelope();
  const merged = mergeIntakeOverLead(existing, incoming);
  assert.deepEqual(merged.sites[0].brand.palette, incoming.sites[0].brand.palette);
  assert.ok(merged.sites[0]._meta.missing_fields.includes('brand.palette'));
});

test('onboarding: a client who chose the schema default (ocean-blue) keeps it over the lead\'s pick', () => {
  const existing = { sites: [applyLeadPatch(closeSeed(), leadSitePatch(LEAD)).site] };
  const incoming = formEnvelope({ palette: { mode: 'preset', presetId: 'ocean-blue' } });
  assert.deepEqual({ ...incoming.sites[0].brand.palette }, { ...presetById('ocean-blue').palette });
  const merged = mergeIntakeOverLead(existing, incoming);
  assert.deepEqual(merged.sites[0].brand.palette, incoming.sites[0].brand.palette);
});

test('onboarding: a palette the client chose beats the lead\'s pick (Xander\'s rule)', () => {
  const existing = { sites: [applyLeadPatch(closeSeed(), leadSitePatch(LEAD)).site] };
  const incoming = formEnvelope({ palette: { mode: 'custom', accentColor: '#7A1F5C', bgMood: 'white' } });
  const merged = mergeIntakeOverLead(existing, incoming);
  assert.deepEqual(merged.sites[0].brand.palette, incoming.sites[0].brand.palette);
  assert.notDeepEqual(merged.sites[0].brand.palette, CEDAR);
});

test('the Studio seeds a carried preset, and the template default for anything else', () => {
  assert.deepEqual(studioSeedPalette('roofing', { brand: { palette: CEDAR } }), CEDAR);
  assert.deepEqual(studioSeedPalette('roofing', { brand: { palette: { ...CEDAR, accent: '#7A1F5C' } } }), PRESET.brand.palette);
  assert.deepEqual(studioSeedPalette('roofing', null), PRESET.brand.palette);
  // another trade's preset is not this template's: default
  assert.deepEqual(studioSeedPalette('roofing', { brand: { palette: colorPresetById('ember').preset.palette } }), PRESET.brand.palette);
});

test('a fresh Studio session seeds through studioSeedPalette, so the carried pick is what it shows', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/app/c/[slug]/build/BuildWizard.tsx', import.meta.url), 'utf8');
  const fresh = src.slice(src.indexOf('function freshBundle'), src.indexOf('siteComposition:', src.indexOf('function freshBundle')));
  assert.match(fresh, /'brand\.palette': studioSeedPalette\(vertical, seed\)/);
});

test('a lead with no pick carries no palette and never marks brand.palette as a lead fact', () => {
  const { site, filled } = applyLeadPatch(closeSeed(), leadSitePatch({ ...LEAD, colorPreset: undefined }));
  assert.ok(!filled.includes('brand.palette'));
  assert.ok(!leadPaths(site).includes('brand.palette'));
  assert.deepEqual(site.brand.palette, PRESET.brand.palette);
});
