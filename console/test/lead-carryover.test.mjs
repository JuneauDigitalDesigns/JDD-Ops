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
import { mapBrandIntakeToIntake, serviceSlugs } from '@jdd/schema';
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
  // What the operator typed on the card outranks the scan (Xander, 2026-11-15).
  assert.equal(site.brand.phone, '(407) 555-0100', 'the typed phone should beat the scanned one');
  assert.equal(site.brand.email, 'dana@gmail.com', 'the typed email should beat the scanned one');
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

// Xander's decision from the front-to-back test (2026-11-15): a value the operator typed on the lead
// card outranks the same fact found by the website scan, in the preview and at conversion. The scan
// fills a fact only when the card has none. It used to put the scanned phone and email first.
test('the card outranks the scan for every fact both have; the scan fills only what the card lacks', () => {
  const lead = clone(LEAD);
  lead.scan.facts.name = { value: 'Acme Roofing Co.', sourceUrl: 'https://acmeroofing.com/' };
  lead.scan.facts.mainTown = { value: 'St. Cloud', sourceUrl: 'https://acmeroofing.com/about' };
  const typed = { name: 'Acme Roofing', phone: '(407) 555-0100', email: 'dana@gmail.com', mainTown: 'Kissimmee' };
  const facts = leadFacts(lead).facts;
  for (const [field, value] of Object.entries(typed)) {
    assert.deepEqual([facts[field]?.value, facts[field]?.from], [value, 'card'], `preview: ${field}`);
  }
  const patch = leadSitePatch(lead);
  assert.equal(patch['brand.name'], 'Acme Roofing');
  assert.equal(patch['brand.phone'], '(407) 555-0100');
  assert.equal(patch['brand.phoneHref'], 'tel:+14075550100');
  assert.equal(patch['brand.email'], 'dana@gmail.com');

  // Nothing typed: the scan's value, with the page it was read on.
  const bare = { ...lead, businessName: NEW_LEAD_NAME, phone: '', email: null, mainTown: undefined };
  const scanned = leadFacts(bare).facts;
  assert.deepEqual([scanned.name?.value, scanned.name?.from, scanned.name?.sourceUrl], ['Acme Roofing Co.', 'scan', 'https://acmeroofing.com/']);
  assert.deepEqual([scanned.phone?.value, scanned.phone?.from], ['(407) 555-2368', 'scan']);
  assert.deepEqual([scanned.email?.value, scanned.email?.from], ['office@acmeroofing.com', 'scan']);
  assert.deepEqual([scanned.mainTown?.value, scanned.mainTown?.from], ['St. Cloud', 'scan']);
  assert.equal(leadSitePatch(bare)['brand.phone'], '(407) 555-2368');
  assert.equal(leadSitePatch(bare)['brand.email'], 'office@acmeroofing.com');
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

// Found in the front-to-back test (2026-11-15): a typed review kept its town at conversion but lost
// its service, because the carryover blanked it. The sales tool asks which service a review is
// about, and the card saves that service's name. On the client it is `Testimonial.service`, the
// slug of one of the client's own services; a service the client doesn't have leaves it empty.
const reviewAbout = (service, q = 'Fixed our leak the same day.') =>
  ({ id: `r-${service}`, q, a: 'Pat L.', stars: 5, source: 'google', sourceUrl: 'https://g.page/r/abc', verbatim: true, service });

test("a typed review's service carries as the slug of the client's service; one the client lacks stays empty", () => {
  const lead = { ...LEAD, reviews: [reviewAbout('Gutters'), reviewAbout('Chimney Sweep', 'Swept it clean.')] };
  const site = applyLeadPatch(closeSeed(), leadSitePatch(lead)).site;
  const [gutters, chimney] = site.testimonials.items.filter((t) => t.q);
  assert.ok(serviceSlugs(site).includes('gutters'));
  assert.equal(gutters.service, 'gutters', 'the review lost its service');
  assert.equal(chimney.service, undefined, 'a service the client does not offer was carried');

  // A client whose services came from the close: matched to the close's own service and slug.
  const close = closeSeed();
  close.services = { ...close.services, items: [{ n: '01', t: 'Seamless Gutters', d: '', tag: '', image: null, priceFrom: null, slug: 'gutters-seamless' }] };
  const own = applyLeadPatch(close, leadSitePatch({ ...lead, reviews: [reviewAbout('seamless gutters')] })).site;
  assert.equal(own.testimonials.items.find((t) => t.q).service, 'gutters-seamless');

  // A client still on the template's sample services has none of its own: no tag to a sample.
  const sampleOnly = applyLeadPatch(closeSeed(), leadSitePatch({ ...lead, services: [], scan: { ...lead.scan, services: [] }, reviews: [reviewAbout('Roof Replacement')] })).site;
  assert.ok(sampleOnly.services.items.some((s) => s.t === 'Roof Replacement'), 'the sample service is there to match');
  assert.equal(sampleOnly.testimonials.items.find((t) => t.q).service, undefined, 'tagged to a sample service');
});

test("onboarding's services decide which carried review services stay", () => {
  const lead = { ...LEAD, reviews: [reviewAbout('Gutters')] };
  const disk = { plan: 'growth', siteCount: 1, sites: [applyLeadPatch(closeSeed(), leadSitePatch(lead)).site] };
  // The form answered services without Gutters: the review stays, untagged.
  const dropped = mergeIntakeOverLead(disk, formEnvelope()).sites[0];
  assert.equal(dropped.testimonials.items[0].q, 'Fixed our leak the same day.');
  assert.equal(dropped.testimonials.items[0].service, undefined, 'tagged to a service the client no longer has');
  // The form's services include it: still tagged, by the form's slug.
  const kept = mergeIntakeOverLead(disk, formEnvelope({ serviceList: [{ name: 'Gutters', tag: 'Gutters' }] })).sites[0];
  assert.equal(kept.testimonials.items[0].service, serviceSlugs(kept)[0]);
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
