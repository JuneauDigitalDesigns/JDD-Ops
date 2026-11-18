/**
 * The Business Profile report on the onboarding wizard's Google Business Profile step.
 *
 * NOT YET RECORDED. GOOGLE_PLACES_API_KEY did not exist when this was written (2026-11-18), so the
 * Places responses replayed here are written from Google's documented response shape
 * (test/fixtures/google/places/*.documented.json, each marked as such). Once the key exists,
 * record real responses and point these tests at them: a hand-written fixture encodes our belief
 * about the API, and only a recorded one can contradict it.
 *
 * What is held here, and why each matters:
 *   - "could not check" is never a pass (no key, Google refusing, no listing);
 *   - JDD's values are never invented: a value the intake lacks shows as missing;
 *   - photos are reported as "10 or more" at Places' cap, never as a count;
 *   - the key goes in a header and never comes back in a result;
 *   - only the place ID is written to disk; the rest of a response stays in memory.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildReport, factsFromPlace, jddValuesFromSite, placeDetails, searchPlaceId, textSearchQuery, isPlaceId,
  highestSku, PLACE_FIELDS, PLACE_DETAILS_FIELD_MASK, TEXT_SEARCH_FIELD_MASK, PLACES_PHOTO_CAP,
} from '../src/lib/gbpReport.ts';

const CONSOLE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const fixture = (n) => JSON.parse(readFileSync(resolve(CONSOLE, 'test/fixtures/google/places', n), 'utf8'));
const DETAILS = fixture('place-details.documented.json');
const SEARCH = fixture('text-search.documented.json');
const read = (p) => readFileSync(resolve(CONSOLE, p), 'utf8');

const KEY = 'AIzaTEST-not-a-real-key-000000000000';

const SITE = {
  brand: { name: 'Peak Air Conditioning', phone: '352.555.0123' },
  // The schema's ServiceItem shape: n = number, t = title, d = description.
  services: { items: [{ n: '01', t: 'AC Repair', d: 'Same day.' }, { n: '02', t: 'Heat Pump Installation', d: 'Sized right.' }] },
  seo: { description: 'Same-day AC repair across Marion County.' },
  extensions: {
    hours: { 'Mon–Fri': '8am – 5pm', Sat: 'Closed' },
    serviceArea: ['Ocala', 'Belleview', 'Dunnellon'],
    serviceAreaBusiness: false,
    contactDetails: { address: '123 Main St, Ocala, FL', mapsUrl: null },
  },
};
const jdd = jddValuesFromSite(SITE, 'https://peakairocala.com');
const item = (items, key) => items.find((i) => i.key === key);

/** A fetch that answers from the documented fixtures and records what was asked. */
function fakeFetch(answers) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    const a = answers(url, init);
    return new Response(JSON.stringify(a.body), { status: a.status ?? 200, headers: { 'Content-Type': 'application/json' } });
  };
  return { fn, calls };
}

test('field masks: Text Search asks for the ID only; Place Details asks for exactly the report’s fields', () => {
  assert.equal(TEXT_SEARCH_FIELD_MASK, 'places.id');
  assert.deepEqual(PLACE_DETAILS_FIELD_MASK.split(','), Object.keys(PLACE_FIELDS));
  assert.ok(!PLACE_DETAILS_FIELD_MASK.includes('*'));
  assert.ok(!PLACE_DETAILS_FIELD_MASK.includes('reviews'), 'review text is not read');
  assert.equal(highestSku(Object.keys(PLACE_FIELDS)), 'Enterprise + Atmosphere', 'editorialSummary sets the tier');
  assert.equal(highestSku(Object.keys(PLACE_FIELDS).filter((f) => f !== 'editorialSummary')), 'Enterprise');
});

test('the key travels in a header, and a refusal never echoes it', async () => {
  const ok = fakeFetch((url) => ({ body: url.includes(':searchText') ? SEARCH : DETAILS }));
  const s = await searchPlaceId(ok.fn, KEY, 'Peak Air Conditioning Ocala');
  assert.deepEqual(s, { ok: true, placeId: 'ChIJdocumentedShapeOnly000' });
  const d = await placeDetails(ok.fn, KEY, s.placeId);
  assert.equal(d.ok, true);
  for (const c of ok.calls) {
    assert.equal(c.init.headers['X-Goog-Api-Key'], KEY);
    assert.ok(!c.url.includes(KEY), 'the key is never in a URL');
  }
  assert.equal(ok.calls[0].init.headers['X-Goog-FieldMask'], 'places.id');
  assert.equal(JSON.parse(ok.calls[0].init.body).textQuery, 'Peak Air Conditioning Ocala');
  assert.equal(ok.calls[1].init.headers['X-Goog-FieldMask'], PLACE_DETAILS_FIELD_MASK);

  const refused = fakeFetch(() => ({ status: 403, body: { error: { code: 403, message: `API key ${KEY} is restricted`, status: 'PERMISSION_DENIED' } } }));
  const r = await placeDetails(refused.fn, KEY, 'ChIJdocumentedShapeOnly000');
  assert.equal(r.ok, false);
  assert.match(r.reason, /Google answered 403/);
  assert.ok(!r.reason.includes(KEY), 'the key is scrubbed from Google’s message');
});

test('no listing: Text Search with no places gives a null place ID, not an error', async () => {
  const none = fakeFetch(() => ({ body: {} }));
  assert.deepEqual(await searchPlaceId(none.fn, KEY, 'Nobody Anywhere'), { ok: true, placeId: null });
});

test('could not check: every profile item is null, never a pass, and JDD’s values still show', () => {
  const items = buildReport(null, jdd);
  assert.ok(items.length >= 9);
  for (const i of items) {
    assert.equal(i.status, null, `${i.key} must be null without a profile`);
    assert.equal(i.profile, null);
  }
  assert.deepEqual(item(items, 'website').jdd[0].value, 'https://peakairocala.com');
  assert.deepEqual(item(items, 'phone').jdd[0].value, '352.555.0123');
});

test('the documented response reads into the report', () => {
  const items = buildReport(factsFromPlace(DETAILS), jdd);
  assert.equal(item(items, 'website').status, 'ok', 'www and the scheme are not a mismatch');
  assert.equal(item(items, 'phone').status, 'ok', 'formatting is not a mismatch');
  assert.equal(item(items, 'hours').status, 'ok');
  assert.equal(item(items, 'category').profile, 'HVAC Contractor');
  assert.match(item(items, 'category').note, /hvac_contractor/);
  assert.equal(item(items, 'reviews').profile, '4.7 from 38 reviews');
  assert.equal(item(items, 'photos').profile, '3');
  assert.equal(item(items, 'status').status, 'ok');
  assert.equal(item(items, 'serviceArea').status, 'ok');
  assert.equal(item(items, 'summary').profile, 'No Google summary');
});

test('mismatches and gaps are flagged as work', () => {
  const place = { ...DETAILS, websiteUri: 'https://someoneelse.com', nationalPhoneNumber: '(407) 555-9999', regularOpeningHours: undefined, businessStatus: 'CLOSED_TEMPORARILY', pureServiceAreaBusiness: true };
  const items = buildReport(factsFromPlace(place), jdd);
  for (const k of ['website', 'phone', 'hours', 'status', 'serviceArea']) assert.equal(item(items, k).status, 'work', k);
  const bare = buildReport(factsFromPlace({ id: 'ChIJbare000000000000', photos: [] }), jdd);
  for (const k of ['website', 'phone', 'hours', 'category', 'reviews', 'photos']) assert.equal(item(bare, k).status, 'work', k);
});

test('photos at the cap read "10 or more", never a count', () => {
  const ten = { ...DETAILS, photos: Array.from({ length: PLACES_PHOTO_CAP }, (_, i) => ({ name: `p${i}` })) };
  const p = item(buildReport(factsFromPlace(ten), jdd), 'photos');
  assert.equal(p.profile, '10 or more');
  assert.ok(!/^\d+$/.test(p.profile));
});

test('JDD never invents a value: what the intake lacks is null (shown as missing)', () => {
  const empty = jddValuesFromSite({ brand: { name: 'Bare Co' } }, null);
  for (const k of ['website', 'phone', 'hours', 'services', 'serviceArea', 'description']) {
    assert.equal(empty[k], null, k);
  }
  const items = buildReport(factsFromPlace(DETAILS), empty);
  assert.equal(item(items, 'website').jdd[0].value, null);
  assert.equal(item(items, 'website').status, 'info', 'nothing to compare with is not a pass');
  assert.equal(item(items, 'phone').status, 'info');
  // And what it has is passed through, not reworded.
  assert.deepEqual(jdd.services, ['AC Repair', 'Heat Pump Installation']);
  assert.deepEqual(jdd.hours, ['Mon–Fri: 8am – 5pm', 'Sat: Closed']);
  assert.deepEqual(jdd.serviceArea, ['Ocala', 'Belleview', 'Dunnellon']);
  assert.equal(jdd.description, 'Same-day AC repair across Marion County.');
});

test('the fields read from site.ts are the schema’s own names', () => {
  // The first draft read a service's name from `title`; the schema calls it `t`, so every real
  // client's services would have shown as missing. Pinned to @jdd/schema's declarations.
  const dts = read('node_modules/@jdd/schema/dist/site.d.ts');
  const block = (name) => dts.slice(dts.indexOf(`interface ${name} {`), dts.indexOf('\n}', dts.indexOf(`interface ${name} {`)));
  assert.match(block('ServiceItem'), /\n\s+t: string;/);
  assert.match(block('ServicesContent'), /items: ServiceItem\[\];/);
  assert.match(block('SeoContent'), /description: string;/);
  const ext = block('ExtensionsContent');
  assert.match(ext, /hours: Record<string, string> \| null;/);
  assert.match(ext, /serviceArea\?: string\[\] \| null;/);
  assert.match(ext, /serviceAreaBusiness\?: boolean \| null;/);
  assert.match(ext, /contactDetails: \{\s+address: string;/);
});

test('the search query is the name and where the business is', () => {
  assert.equal(textSearchQuery(jdd), 'Peak Air Conditioning 123 Main St, Ocala, FL');
  assert.equal(textSearchQuery({ businessName: 'Bare Co', address: null, serviceArea: ['Ocala'] }), 'Bare Co Ocala');
});

test('place IDs: only Google’s URL-safe shape is accepted for a pin', () => {
  assert.ok(isPlaceId('ChIJdocumentedShapeOnly000'));
  assert.ok(!isPlaceId('https://maps.google.com/?cid=1'));
  assert.ok(!isPlaceId('ChIJ abc'));
});

test('only the place ID is written to disk; the key is never sent to the browser', () => {
  const store = read('src/lib/gbpPlaces.ts');
  const writes = store.match(/writeFileSync\([^)]*\)/g) ?? [];
  assert.equal(writes.length, 1, 'one write, the place ID store');
  assert.match(store, /\{ placeId, by, at: new Date\(\)\.toISOString\(\) \}/, 'it holds the ID, who set it and when');
  assert.match(store, /const cache = new Map/, 'details are cached in memory');
  const route = read('src/app/api/onboard/gbp-report/route.ts');
  assert.doesNotMatch(route, /NextResponse\.json\([^)]*\bkey\b/, 'the key is never in a response');
  assert.match(route, /GOOGLE_PLACES_API_KEY is not set in jdd-ops\/\.env/);
  const secrets = read('src/lib/opsSecrets.ts');
  assert.match(secrets, /export function loadPlacesApiKey\(\)/);
});

test('the Business Profile step shows the report first', () => {
  const gbp = read('src/lib/runbook-gbp.ts');
  assert.match(gbp, /\{ t: 'gbp-report', siteSlug: site\.slug \}/);
  assert.ok(gbp.indexOf("t: 'gbp-report'") < gbp.indexOf("t: 'fields'"), 'report above the values to copy');
});
