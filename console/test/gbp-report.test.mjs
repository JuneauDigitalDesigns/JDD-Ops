/**
 * The Business Profile report on the onboarding wizard's Google Business Profile step.
 *
 * SHAPE RECORDED, VALUES REPLACED. The Places responses replayed here keep the shape of real
 * responses recorded from the live Places API (New) on 2026-11-18, through the report's own request
 * functions, with every value Google publishes replaced (scripts/places-scrub.mjs, and the folder's
 * README). Google's terms let only place IDs be stored; a fixture needs Google's shape, never what it
 * said about a real business (Xander, 2026-11-18). The shape is what a hand-written fixture gets wrong
 * and only a recording can correct: which fields are left out, the photo cap, the no-match body.
 *
 *   - place-details.shape.json:          a full listing (phone, website, hours, 10 photos)
 *   - place-details-no-phone.shape.json: a listing with no phone; Places leaves the field out
 *   - text-search.shape.json:            the Text Search that found the first (places.id only)
 *   - text-search-no-match.shape.json:   a Text Search for a business that doesn't exist: {}
 *
 * What is held here, and why each matters:
 *   - "could not check" is never a pass (no key, Google refusing, no listing);
 *   - JDD's values are never invented: a value the intake lacks shows as missing;
 *   - photos are reported as "10 or more" at Places' cap, never as a count;
 *   - the key goes in a header and never comes back in a result;
 *   - only the place ID is written to disk; the rest of a response stays in memory;
 *   - no fixture holds a value from the original recording (the last test).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildReport, factsFromPlace, jddValuesFromSite, placeDetails, searchPlaceId, textSearchQuery, isPlaceId,
  highestSku, PLACE_FIELDS, PLACE_DETAILS_FIELD_MASK, TEXT_SEARCH_FIELD_MASK, PLACES_PHOTO_CAP,
} from '../src/lib/gbpReport.ts';
import { scrubPlaceDetails, scrubTextSearch, fakePlaceId } from '../scripts/places-scrub.mjs';
import { readInstalled } from './helpers/read-source.mjs';

const CONSOLE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURES = resolve(CONSOLE, 'test/fixtures/google/places');
const raw = (n) => readFileSync(resolve(FIXTURES, n), 'utf8');
/** A fixture's response body, without the `_recorded` note. */
const body = (n) => {
  const { _recorded, ...rest } = JSON.parse(raw(n));
  return rest;
};
const note = (n) => JSON.parse(raw(n))._recorded;
const DETAILS = body('place-details.shape.json');
const NO_PHONE = body('place-details-no-phone.shape.json');
const SEARCH = body('text-search.shape.json');
const NO_MATCH = body('text-search-no-match.shape.json');
const read = (p) => readFileSync(resolve(CONSOLE, p), 'utf8');

const KEY = 'AIzaTEST-not-a-real-key-000000000000';

/**
 * An intake for the client whose listing is the fixture's. Its own values, written the way an intake
 * writes them: the phone with dots, the site with www and http, so neither formatting difference may
 * read as a mismatch.
 */
const SITE = {
  brand: { name: 'Fixture Business One', phone: '555.010.0001' },
  // The schema's ServiceItem shape: n = number, t = title, d = description.
  services: { items: [{ n: '01', t: 'Fixture service A', d: 'One.' }, { n: '02', t: 'Fixture service B', d: 'Two.' }] },
  extensions: {
    hours: { 'Mon–Fri': '9am – 5pm', Sat: 'Closed' },
    serviceArea: ['Testville', 'Sampleton'],
    serviceAreaBusiness: false,
    contactDetails: { address: '100 Fixture St, Testville, NY 10001', mapsUrl: null },
  },
};
const jdd = jddValuesFromSite(SITE, 'http://www.fixture-business-one.example');
const item = (items, key) => items.find((i) => i.key === key);

/** A fetch that answers with fixture bodies and records what was asked. */
function fakeFetch(answers) {
  const calls = [];
  const fn = async (url, init) => {
    calls.push({ url, init });
    const a = answers(url, init);
    return new Response(JSON.stringify(a.body), { status: a.status ?? 200, headers: { 'Content-Type': 'application/json' } });
  };
  return { fn, calls };
}

test('field masks: Text Search asks for the ID only; Place Details asks for exactly the report’s fields, at Enterprise', () => {
  assert.equal(TEXT_SEARCH_FIELD_MASK, 'places.id');
  assert.deepEqual(PLACE_DETAILS_FIELD_MASK.split(','), Object.keys(PLACE_FIELDS));
  assert.ok(!PLACE_DETAILS_FIELD_MASK.includes('*'));
  assert.ok(!PLACE_DETAILS_FIELD_MASK.includes('reviews'), 'review text is not read');
  // The Description row went, and its editorialSummary with it: one tier lower on every call.
  assert.ok(!PLACE_DETAILS_FIELD_MASK.includes('editorialSummary'));
  assert.equal(highestSku(Object.keys(PLACE_FIELDS)), 'Enterprise');
  // Google answered with nothing outside the mask.
  for (const field of Object.keys(DETAILS)) assert.ok(field in PLACE_FIELDS, `unasked-for field in the response: ${field}`);
});

test('the key travels in a header, and a refusal never echoes it', async () => {
  const query = textSearchQuery(jdd);
  const ok = fakeFetch((url) => ({ body: url.includes(':searchText') ? SEARCH : DETAILS }));
  const s = await searchPlaceId(ok.fn, KEY, query);
  assert.deepEqual(s, { ok: true, placeId: DETAILS.id });
  const d = await placeDetails(ok.fn, KEY, s.placeId);
  assert.equal(d.ok, true);
  for (const c of ok.calls) {
    assert.equal(c.init.headers['X-Goog-Api-Key'], KEY);
    assert.ok(!c.url.includes(KEY), 'the key is never in a URL');
  }
  assert.equal(ok.calls[0].init.headers['X-Goog-FieldMask'], 'places.id');
  assert.equal(JSON.parse(ok.calls[0].init.body).textQuery, query);
  assert.equal(ok.calls[1].init.headers['X-Goog-FieldMask'], PLACE_DETAILS_FIELD_MASK);

  const refused = fakeFetch(() => ({ status: 403, body: { error: { code: 403, message: `API key ${KEY} is restricted`, status: 'PERMISSION_DENIED' } } }));
  const r = await placeDetails(refused.fn, KEY, DETAILS.id);
  assert.equal(r.ok, false);
  assert.match(r.reason, /Google answered 403/);
  assert.ok(!r.reason.includes(KEY), 'the key is scrubbed from Google’s message');
});

test('no listing: Google answers {} for a business that does not exist, read as a null place ID', async () => {
  assert.deepEqual(NO_MATCH, {}, 'recorded: no `places` key at all, not an empty list');
  const none = fakeFetch(() => ({ body: NO_MATCH }));
  assert.deepEqual(await searchPlaceId(none.fn, KEY, 'Nobody Anywhere'), { ok: true, placeId: null });
});

test('could not check: every profile item is null, never a pass, and JDD’s values still show', () => {
  const items = buildReport(null, jdd);
  assert.equal(items.length, 8);
  for (const i of items) {
    assert.equal(i.status, null, `${i.key} must be null without a profile`);
    assert.equal(i.profile, null);
  }
  assert.deepEqual(item(items, 'website').jdd[0].value, 'http://www.fixture-business-one.example');
  assert.deepEqual(item(items, 'phone').jdd[0].value, '555.010.0001');
});

test('a full listing reads into the report', () => {
  const items = buildReport(factsFromPlace(DETAILS), jdd);
  assert.deepEqual(items.map((i) => i.key), ['website', 'phone', 'hours', 'category', 'serviceArea', 'reviews', 'photos', 'status']);
  assert.equal(item(items, 'website').status, 'ok', 'www and the scheme are not a mismatch');
  assert.equal(item(items, 'phone').status, 'ok', 'formatting is not a mismatch');
  assert.equal(item(items, 'phone').profile, '(555) 010-0001', 'the national format is shown');
  assert.equal(item(items, 'hours').status, 'ok');
  assert.equal(item(items, 'hours').profile.split('\n').length, 7, 'one line a day, as Google words them');
  assert.equal(item(items, 'category').profile, 'Fixture Category');
  assert.match(item(items, 'category').note, /\bfixture_type_1\b/);
  assert.equal(item(items, 'reviews').profile, '4.1 from 12,345 reviews', 'a large count reads with separators');
  assert.equal(item(items, 'status').status, 'ok');
  assert.equal(item(items, 'serviceArea').status, 'ok');
  assert.equal(item(items, 'summary'), undefined, 'no Description row');
});

test('a listing with no phone: the field is absent, and the report says it needs work', () => {
  assert.equal('nationalPhoneNumber' in NO_PHONE, false, 'recorded: Places omits an unset field');
  assert.equal('internationalPhoneNumber' in NO_PHONE, false);
  const phone = item(buildReport(factsFromPlace(NO_PHONE), jdd), 'phone');
  assert.equal(phone.status, 'work');
  assert.equal(phone.profile, 'No phone');
});

test('mismatches and gaps are flagged as work', () => {
  const place = { ...DETAILS, websiteUri: 'https://someoneelse.com', nationalPhoneNumber: '(407) 555-9999', regularOpeningHours: undefined, businessStatus: 'CLOSED_TEMPORARILY', pureServiceAreaBusiness: true };
  const items = buildReport(factsFromPlace(place), jdd);
  for (const k of ['website', 'phone', 'hours', 'status', 'serviceArea']) assert.equal(item(items, k).status, 'work', k);
  const bare = buildReport(factsFromPlace({ id: 'ChIJbare000000000000', photos: [] }), jdd);
  for (const k of ['website', 'phone', 'hours', 'category', 'reviews', 'photos']) assert.equal(item(bare, k).status, 'work', k);
});

test('photos at the cap read "10 or more", never a count', () => {
  // Both recorded listings came back with exactly the cap: Places stops at 10.
  for (const place of [DETAILS, NO_PHONE]) assert.equal(place.photos.length, PLACES_PHOTO_CAP);
  const p = item(buildReport(factsFromPlace(DETAILS), jdd), 'photos');
  assert.equal(p.profile, '10 or more');
  assert.ok(!/^\d+$/.test(p.profile));
  const three = item(buildReport(factsFromPlace({ ...DETAILS, photos: DETAILS.photos.slice(0, 3) }), jdd), 'photos');
  assert.equal(three.profile, '3', 'under the cap, the count is real');
});

test('JDD never invents a value: what the intake lacks is null (shown as missing)', () => {
  const empty = jddValuesFromSite({ brand: { name: 'Bare Co' } }, null);
  for (const k of ['website', 'phone', 'hours', 'services', 'serviceArea']) {
    assert.equal(empty[k], null, k);
  }
  const items = buildReport(factsFromPlace(DETAILS), empty);
  assert.equal(item(items, 'website').jdd[0].value, null);
  assert.equal(item(items, 'website').status, 'info', 'nothing to compare with is not a pass');
  assert.equal(item(items, 'phone').status, 'info');
  // And what it has is passed through, not reworded.
  assert.deepEqual(jdd.services, ['Fixture service A', 'Fixture service B']);
  assert.deepEqual(jdd.hours, ['Mon–Fri: 9am – 5pm', 'Sat: Closed']);
  assert.deepEqual(jdd.serviceArea, ['Testville', 'Sampleton']);
});

test('the fields read from site.ts are the schema’s own names', () => {
  // The first draft read a service's name from `title`; the schema calls it `t`, so every real
  // client's services would have shown as missing. Pinned to @jdd/schema's declarations.
  const dts = readInstalled(resolve(CONSOLE, 'node_modules/@jdd/schema/dist/site.d.ts'), '@jdd/schema');
  const block = (name) => dts.slice(dts.indexOf(`interface ${name} {`), dts.indexOf('\n}', dts.indexOf(`interface ${name} {`)));
  assert.match(block('ServiceItem'), /\n\s+t: string;/);
  assert.match(block('ServicesContent'), /items: ServiceItem\[\];/);
  const ext = block('ExtensionsContent');
  assert.match(ext, /hours: Record<string, string> \| null;/);
  assert.match(ext, /serviceArea\?: string\[\] \| null;/);
  assert.match(ext, /serviceAreaBusiness\?: boolean \| null;/);
  assert.match(ext, /contactDetails: \{\s+address: string;/);
});

test('the search query is the name and where the business is', () => {
  assert.equal(textSearchQuery(jdd), 'Fixture Business One 100 Fixture St, Testville, NY 10001');
  assert.equal(textSearchQuery({ businessName: 'Bare Co', address: null, serviceArea: ['Ocala'] }), 'Bare Co Ocala');
});

test('place IDs: only Google’s URL-safe shape is accepted for a pin', () => {
  for (const id of [DETAILS.id, NO_PHONE.id, SEARCH.places[0].id, fakePlaceId('x')]) assert.ok(isPlaceId(id), `a fixture ID: ${id}`);
  assert.equal(DETAILS.id.length, 27, 'a real place ID’s length');
  assert.ok(!isPlaceId('https://maps.google.com/?cid=1'));
  assert.ok(!isPlaceId('ChIJ abc'));
});

test('only the place ID is written to disk; the key is never sent to the browser', () => {
  const store = read('src/lib/gbpPlaces.ts');
  const writes = store.match(/writeFileSync\([^)]*\)/g) ?? [];
  assert.equal(writes.length, 1, 'one write, the place ID store');
  assert.match(store, /\{ placeId, by, at: new Date\(\)\.toISOString\(\) \}/, 'it holds the ID, who set it and when');
  assert.match(store, /const cache = new Map/, 'details are cached in memory');
  // Every response the report's routes send: the key may appear only as Boolean(key), a yes/no.
  for (const p of ['src/app/api/onboard/gbp-report/route.ts', 'src/app/api/onboard/gbp-report/run/route.ts']) {
    const src = read(p);
    let at = src.indexOf('NextResponse.json(');
    while (at !== -1) {
      // A one-line response ends on its own line; a multi-line one at the next "\n  });".
      const lineEnd = src.indexOf('\n', at);
      const end = /\);\s*$/.test(src.slice(at, lineEnd)) ? lineEnd : src.indexOf('\n  });', at) + 5;
      const response = src.slice(at, end).replace(/Boolean\([^)]*\)/g, '');
      assert.doesNotMatch(response, /\bkey\b/, `${p}: the key is never in a response`);
      at = src.indexOf('NextResponse.json(', at + 1);
    }
  }
  assert.match(read('src/lib/gbpReportInputs.ts'), /GOOGLE_PLACES_API_KEY is not set in jdd-ops\/\.env/);
  const secrets = read('src/lib/opsSecrets.ts');
  assert.match(secrets, /export function loadPlacesApiKey\(\)/);
});

test('the Business Profile step shows the report first', () => {
  const gbp = read('src/lib/runbook-gbp.ts');
  assert.match(gbp, /\{ t: 'gbp-report', siteSlug: site\.slug \}/);
  assert.ok(gbp.indexOf("t: 'gbp-report'") < gbp.indexOf("t: 'fields'"), 'report above the values to copy');
});

test('the fixtures are today’s requests in shape, with their values replaced, and no key or header', () => {
  const files = readdirSync(FIXTURES).filter((f) => f !== 'README.md');
  assert.deepEqual(files.filter((f) => !f.endsWith('.shape.json')), [], 'only shape fixtures');
  assert.match(raw('../places/README.md'), /values replaced/i);
  for (const f of files) {
    const text = raw(f);
    const n = note(f);
    assert.match(n.source, /^Shape recorded from the Places API \(New\)/, f);
    assert.equal(n.values, 'replaced', f);
    assert.equal(n.status, 200, f);
    assert.ok(n.recordedAt, f);
    assert.doesNotMatch(text, /AIza[0-9A-Za-z_-]{20,}/, `${f}: no API key`);
    assert.doesNotMatch(text, /X-Goog-Api-Key|X-Goog-FieldMask"\s*:/i, `${f}: no request headers`);
    if ('textQuery' in n) assert.equal(n.textQuery, 'not kept', `${f}: the query is not kept`);
    // A mask change means the fixture no longer shows what the report asks for: re-record.
    const mask = f.startsWith('place-details') ? PLACE_DETAILS_FIELD_MASK : TEXT_SEARCH_FIELD_MASK;
    assert.equal(n.fieldMask, mask, `${f}: today's field mask (re-run scripts/record-places-fixtures.mjs)`);
  }
});

/**
 * Short, distinctive tokens from the 2026-11-18 recording (business names, streets, phone digits,
 * sites, place and Maps ids, review counts, photo names, its type and summary words). Kept HERE
 * only: no fixture, script or other test may hold one (Xander, 2026-11-18: strip the content).
 */
const ORIGINAL_TOKENS = [
  'Katz', 'Delicatessen', 'Houston', 'Empire State', 'W 34th',
  '254-2246', '2542246', 'katzsdelicatessen', 'esbnyc',
  'ChIJCar0f49ZwokR6ozLV', 'ChIJaXQRs6lZwokRY6EFpJnhNNE', '3545819340560108778', '15074921902713971043',
  '56811', '56,811', '131585', 'AV-0GLdDQfJKHD7i', 'AV-0GLd11s8T7kRl',
  'observation_deck', 'No-frills', 'theatrical', 'art deco',
];

test('no fixture, recorder or other test holds a value from the original recording', () => {
  const places = readdirSync(FIXTURES).map((f) => `test/fixtures/google/places/${f}`);
  const others = ['scripts/record-places-fixtures.mjs', 'scripts/places-scrub.mjs', 'test/gbp-report-on-demand.test.mjs', 'src/lib/gbpReport.ts'];
  for (const p of [...places, ...others]) {
    const text = read(p).toLowerCase();
    for (const t of ORIGINAL_TOKENS) assert.ok(!text.includes(t.toLowerCase()), `${p} holds an original value: ${t}`);
  }
});

test('the scrubber keeps the shape, replaces every value, and refuses a field it does not know', () => {
  const real = {
    id: 'ChIJrealrealrealrealrealrea', displayName: { text: 'Real Plumbing Co', languageCode: 'en' },
    nationalPhoneNumber: '(407) 555-0123', websiteUri: 'https://realplumbing.example.org/', rating: 4.8, userRatingCount: 4321,
    photos: [{ name: 'places/x/photos/REALPHOTO', widthPx: 10, heightPx: 10, authorAttributions: [{ displayName: 'Real Person', uri: 'https://x', photoUri: 'https://y' }] }],
  };
  const out = scrubPlaceDetails(real, { label: 'test', n: 3 });
  assert.deepEqual(Object.keys(out), Object.keys(real), 'the same fields, in the same order');
  assert.equal(typeof out.rating, 'number');
  assert.ok(out.userRatingCount >= 1000, 'a count that needs separators');
  assert.equal(out.photos.length, 1);
  assert.ok(out.websiteUri.endsWith('/'), 'a trailing slash kept as a format');
  const text = JSON.stringify(out);
  for (const v of ['Real Plumbing', '407', 'realplumbing', 'REALPHOTO', 'Real Person', 'ChIJrealreal']) assert.ok(!text.includes(v), v);
  assert.throws(() => scrubPlaceDetails({ ...real, editorialSummary: { text: 'x' } }, { label: 'test', n: 3 }), /unknown field editorialSummary/);
  assert.deepEqual(scrubTextSearch({}, { label: 'none' }), {});
});
