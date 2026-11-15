// Lead → client carryover (sales tool, 2026-11-14, the operator's brief). When a lead becomes a
// client, the lead's REAL facts, accepted photos and reviews become the client's starting data,
// tagged 'lead'. Precedence, top wins: console edits > onboarding answers (form or close) > lead >
// preset. So onboarding overrides the lead wherever it gives a value, and the lead fills the gaps.
// Preview placeholders and mock town content never carry over.
//
// Before this, the intake import replaced clients/<slug>/site.ts wholesale, so anything carried
// from the lead was lost the moment the client's onboarding answers arrived.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { mapBrandIntakeToIntake } from '@jdd/schema';
import { presetFor } from '../src/lib/verticals.ts';
import { effectiveContent } from '../src/lib/effectiveContent.ts';
import { sourceOf, SOURCE_LABEL } from '../src/lib/intake-sources.ts';
import { applyLeadPatch, mergeIntakeOverLead, leadPaths } from '../src/lib/leadCarryover.ts';
import { leadFacts, leadSitePatch, leadRestrictedState, NEW_LEAD_NAME } from '../src/lib/leadFacts.ts';

const read = (rel) => readFileSync(fileURLToPath(new URL(`../src/${rel}`, import.meta.url)), 'utf8');
const clone = (v) => JSON.parse(JSON.stringify(v));

const VERTICAL = 'roofing';
const PRESET = presetFor(VERTICAL);

const LEAD = {
  id: 'lead-1', receivedAt: 1, source: 'manual', stage: 'won', name: 'Dana Ortiz', businessName: 'Acme Roofing',
  phone: '(407) 555-0100', email: 'dana@gmail.com', planInterest: 'growth', activity: [],
  websiteUrl: 'https://acmeroofing.com/', mainTown: 'Kissimmee', serviceTowns: ['St. Cloud', 'Celebration'],
  trades: [{ kind: 'vertical', id: 'roofing' }], scanAllowedAt: 1,
  scan: {
    at: 2, url: 'https://acmeroofing.com/', pages: ['https://acmeroofing.com/', 'https://acmeroofing.com/about'],
    facts: {
      phone: { value: '(407) 555-2368', sourceUrl: 'https://acmeroofing.com/' },
      email: { value: 'office@acmeroofing.com', sourceUrl: 'https://acmeroofing.com/about' },
      address: { value: '12 Main St, Kissimmee, FL 34741', sourceUrl: 'https://acmeroofing.com/about' },
      license: { value: 'CCC1330000', sourceUrl: 'https://acmeroofing.com/about' },
      established: { value: 'Since 1998', sourceUrl: 'https://acmeroofing.com/' },
      hours: { value: 'Mon-Fri 7am-6pm', sourceUrl: 'https://acmeroofing.com/about' },
    },
    serviceTowns: [], services: [{ value: 'Roof Repair', sourceUrl: 'https://acmeroofing.com/' }, { value: 'Gutters', sourceUrl: 'https://acmeroofing.com/' }],
    photosChecked: 3,
  },
  photos: [{ url: 'https://acmeroofing.com/p/one.jpg', sourcePage: 'https://acmeroofing.com/', width: 1600, height: 1067, contentType: 'image/jpeg', alt: 'New roof' }],
  reviews: [
    { id: 'r1', q: 'Fixed our leak the same day.', a: 'Pat L.', stars: 5, source: 'google', sourceUrl: 'https://g.page/r/abc', verbatim: true, town: 'st. cloud' },
    { id: 'r2', q: 'Great crew.', a: 'Sam K.', stars: 5, source: 'google', sourceUrl: 'https://g.page/r/def', verbatim: false },
  ],
};

/** The site.ts a close seeds (lib/export.ts seedClientFolder): the preset with the close's name. */
function closeSeed(name = 'Acme Roofing LLC') {
  return { ...clone(PRESET), brand: { ...clone(PRESET.brand), name, short: name }, _meta: { ...clone(PRESET._meta), selectedPlan: 'growth' } };
}
const REFS = [{ ref: 'upload://0b1c2d3e-0000-4000-8000-000000000001.jpg', alt: 'New roof' }];

function seeded() {
  return applyLeadPatch(closeSeed(), leadSitePatch(LEAD, REFS)).site;
}

/** A real onboarding-form envelope from the schema's own mapper. */
function formEnvelope(overrides = {}) {
  return mapBrandIntakeToIntake({
    selectedPlan: 'growth', receptionistMode: 'forwarded', siteCount: 1, industry: 'roofing',
    brandName: 'Acme Roofing & Gutters', phone: '4075559999', email: 'hello@acme.com', address: '',
    serviceList: [{ name: 'Roof Replacement', tag: 'Roofing' }], existingWebsiteUrl: '',
    images: { heroSlides: [] },
    brandDirection: { differentiators: 'Family run', targetCustomer: '', vibe: [], tone: [], adjectives: [], references: '' },
    ...overrides,
  });
}

test('the lead fills the gaps in a close-seeded site, and the close keeps its name', () => {
  const site = seeded();
  assert.equal(site.brand.name, 'Acme Roofing LLC', 'the lead overwrote the close');
  assert.equal(site.brand.phone, '(407) 555-2368', 'the scanned business line should beat the contact phone');
  assert.equal(site.brand.email, 'office@acmeroofing.com');
  assert.equal(site.brand.address, '12 Main St, Kissimmee, FL 34741');
  assert.equal(site.brand.license, 'CCC1330000');
  assert.equal(site.brand.established, '1998');
  assert.deepEqual(site.extensions.hours, { all: 'Mon-Fri 7am-6pm' });
  assert.deepEqual(site.extensions.serviceArea, ['Kissimmee', 'St. Cloud', 'Celebration']);
  assert.deepEqual(site.services.items.map((s) => s.t), ['Roof Repair', 'Gutters']);
  assert.deepEqual(site.images.hero.slides, [{ url: REFS[0].ref, alt: 'New roof' }]);
  assert.ok(!leadPaths(site).includes('brand.name'));
  assert.ok(leadPaths(site).includes('brand.phone'));
});

test("onboarding beats the lead wherever it answers; the lead fills what it doesn't", () => {
  const disk = { plan: 'growth', siteCount: 1, sites: [seeded()] };
  const merged = mergeIntakeOverLead(disk, formEnvelope()).sites[0];
  // Onboarding answered: it wins.
  assert.equal(merged.brand.name, 'Acme Roofing & Gutters');
  assert.equal(merged.brand.phone, '(407) 555-9999');
  assert.equal(merged.brand.email, 'hello@acme.com');
  assert.deepEqual(merged.services.items.map((s) => s.t), ['Roof Replacement']);
  // Onboarding left blank: the lead's value is kept.
  assert.equal(merged.brand.address, '12 Main St, Kissimmee, FL 34741');
  assert.equal(merged.brand.license, 'CCC1330000');
  assert.deepEqual(merged.extensions.serviceArea, ['Kissimmee', 'St. Cloud', 'Celebration']);
  assert.deepEqual(merged.images.hero.slides, [{ url: REFS[0].ref, alt: 'New roof' }]);
  assert.equal(merged.testimonials.items[0].q, 'Fixed our leak the same day.');
  // The record of what came from the lead follows: answered paths leave it.
  assert.ok(!leadPaths(merged).includes('brand.phone'));
  assert.ok(leadPaths(merged).includes('brand.address'));
  // And the gap the lead filled is no longer listed as missing.
  assert.ok(!merged._meta.missing_fields.includes('brand.license'));
});

test('without lead data the import still replaces the file as before', () => {
  const incoming = formEnvelope();
  assert.equal(mergeIntakeOverLead({ sites: [closeSeed()] }, incoming), incoming);
  assert.equal(mergeIntakeOverLead(null, incoming), incoming);
});

test('the import route merges instead of replacing', () => {
  const src = read('app/api/intake/import/route.ts');
  assert.match(src, /writeClientIntake\(repoRoot, slug, mergeIntakeOverLead\(existing, item\.intake/);
});

test("console edits beat both; the chips say 'lead' for the lead's facts", () => {
  const imported = mergeIntakeOverLead({ sites: [seeded()] }, formEnvelope()).sites[0];
  const edits = { 'brand.address': '40 Oak Ave, Kissimmee, FL 34741', 'brand.name': 'Acme' };
  const effective = effectiveContent(VERTICAL, imported, null, edits);
  assert.equal(effective.brand.address, '40 Oak Ave, Kissimmee, FL 34741');
  assert.equal(effective.brand.name, 'Acme');
  const ctx = { effective, imported, preset: PRESET, edits };
  assert.equal(sourceOf(ctx, 'brand.address'), 'console');
  assert.equal(sourceOf(ctx, 'brand.license'), 'lead');
  assert.equal(sourceOf(ctx, 'extensions.serviceArea'), 'lead');
  assert.equal(sourceOf(ctx, 'brand.email'), 'form');
  assert.equal(typeof SOURCE_LABEL.lead, 'string');
});

test('reviews keep the word-for-word tick: a ticked one carries with its source, an unticked one does not', () => {
  const items = seeded().testimonials.items.filter((t) => t.q);
  assert.equal(items.length, 1);
  assert.equal(items[0].source, 'google', 'the tick (source) was lost');
  assert.equal(items[0].sourceUrl, 'https://g.page/r/abc');
  assert.equal(items[0].town, 'St. Cloud', 'town not matched to the client spelling');
  assert.ok(!JSON.stringify(seeded()).includes('Great crew.'), 'an unticked review carried over');
});

test('a review with no rating carries with no stars, never a default five', () => {
  const lead = { ...LEAD, reviews: [{ id: 'r', q: 'Honest quote, no rating given.', a: 'Lee M.', stars: 0, source: 'client', verbatim: true }] };
  assert.equal(leadSitePatch(lead)['testimonials.items'][0].stars, 0);
});

test('placeholders never carry: the new-card name, sample identity, sample towns and sample quotes', () => {
  const placeholderLead = {
    ...LEAD,
    businessName: NEW_LEAD_NAME,
    phone: '(555) 555-0100',
    email: null,
    mainTown: undefined,
    // The HVAC preset's sample town list, as a preview would show it.
    serviceTowns: ['Orlando', 'Winter Park', 'Kissimmee', 'Apopka', 'Sanford', 'Oviedo', 'Lake Mary', 'Altamonte Springs', 'Clermont', 'Longwood', 'Maitland', 'Casselberry'],
    scan: undefined,
    photos: [],
    reviews: [{ id: 'r', q: 'Called at 11pm on a Friday when our furnace died. They had a tech at our door within an hour and fixed it that night. Incredible service.', a: 'Michael R.', stars: 5, source: 'google', sourceUrl: 'https://g.page/x', verbatim: true }],
  };
  // Sample phone check: whatever the presets ship is refused; a real-looking contact phone is a fact.
  const patch = leadSitePatch(placeholderLead);
  assert.equal(patch['brand.name'], undefined, '"New lead" carried as a name');
  assert.equal(patch['extensions.serviceArea'], undefined, 'a sample town list carried');
  assert.equal(patch['testimonials.items'], undefined, 'a sample quote carried');
  // Nothing in the patch is any preset value.
  for (const [path, value] of Object.entries(patch)) {
    assert.notDeepEqual(value, path.split('.').reduce((o, k) => o?.[k], PRESET), `${path} is the preset's value`);
  }
  // The preview's placeholders are not on the lead: a lead with nothing carries nothing.
  const empty = { ...BASE_EMPTY };
  assert.deepEqual(leadSitePatch(empty), {});
  assert.deepEqual(applyLeadPatch(closeSeed(), leadSitePatch(empty)).filled, []);
});

const BASE_EMPTY = { id: 'e', receivedAt: 1, source: 'manual', stage: 'new', name: '', businessName: NEW_LEAD_NAME, phone: '', planInterest: null, activity: [] };

test('photos reach site.ts only as staged refs, never by their remote URL', () => {
  const patch = leadSitePatch(LEAD);
  assert.equal(patch['images.hero.slides'], undefined);
  assert.ok(!JSON.stringify(leadSitePatch(LEAD, REFS)).includes('acmeroofing.com/p/'));
  assert.equal(leadFacts(LEAD).photos.length, 1, 'the preview still has the URL to hotlink');
});

test('the website URL is not written as the new site’s canonical', () => {
  assert.ok(!Object.keys(leadSitePatch(LEAD)).some((p) => p.startsWith('seo.')));
});

test('carryover runs on the one conversion, the close wizard\u2019s, and nothing guesses a client', () => {
  // Since 2026-11-15 the paid close is the only way a lead becomes a client: the name-slug guess
  // that could have written into another business's file is gone.
  const close = read('lib/closeConvert.ts');
  assert.match(close, /const updated = await linkLeadToClient\(lead, slug, order\.client\.email\);/);
  assert.match(close, /async function linkLeadToClient[\s\S]*?await carryLeadSafely\(lead, slug\);/);
  // A rerun (the lead already converted to this slug) fills anything still empty.
  assert.match(close, /lead\.convertedSlug === slug\) \{[\s\S]*?await carryLeadSafely\(lead, slug\);/);
});

test('typed services come first; a dismissed scanned fact, service or town is left out and never carries', () => {
  const lead = {
    ...LEAD,
    services: ['Roof Inspection', 'gutters'],
    serviceTowns: [],
    scan: { ...LEAD.scan, serviceTowns: [{ value: 'St. Cloud', sourceUrl: 'https://acmeroofing.com/' }, { value: 'Celebration', sourceUrl: 'https://acmeroofing.com/' }] },
    scanDismissed: ['fact:license', 'service:roof repair', 'town:Celebration', 'fact:name'],
  };
  const view = leadFacts(lead);
  assert.deepEqual(view.services.map((s) => [s.value, s.from, s.key]), [['Roof Inspection', 'card', 'service:Roof Inspection'], ['gutters', 'card', 'service:gutters']]);
  assert.equal(view.facts.license, undefined);
  assert.equal(view.facts.address.key, 'fact:address');
  assert.deepEqual(view.serviceTowns.map((t) => t.value), ['St. Cloud']);
  // Dismissing hides only the scanned value: the card's own business name stays.
  assert.equal(view.facts.name.value, 'Acme Roofing');
  const patch = leadSitePatch(lead);
  assert.equal(patch['brand.license'], undefined, 'a dismissed fact carried over');
  assert.deepEqual(patch['services.items'].map((s) => s.t), ['Roof Inspection', 'gutters']);
  assert.deepEqual(patch['extensions.serviceArea'], ['Kissimmee', 'St. Cloud']);
});

test('a lead in Maine, Utah or California is flagged', () => {
  assert.equal(leadRestrictedState(LEAD), null);
  assert.equal(leadRestrictedState({ ...LEAD, scan: { ...LEAD.scan, facts: { address: { value: '1 Elm St, Portland, ME 04101', sourceUrl: 'x' } } } }), 'ME');
  assert.equal(leadRestrictedState({ ...LEAD, mainTown: 'Provo, Utah' }), 'UT');
  assert.equal(leadRestrictedState({ ...LEAD, scan: { ...LEAD.scan, facts: { address: { value: '9 Pine Rd, Fresno 93650', sourceUrl: 'x' } } } }), 'CA');
  assert.equal(leadRestrictedState({ ...LEAD, mainTown: 'Medford, OR' }), null);
});
