/**
 * The Business Profile report on the onboarding wizard's Google Business Profile step.
 *
 * RECORDED, not written. The Places responses replayed here were recorded from the live Places API
 * (New) on 2026-11-18 by scripts/record-places-fixtures.mjs, through the report's own request
 * functions, so they carry exactly the field masks the report sends. Response bodies only: no key,
 * no request headers. They replaced fixtures written from Google's documented shape before the key
 * existed (#183); a hand-written fixture encodes our belief about the API, and only a recorded one
 * can contradict it. Re-record after changing a field mask: the last test fails until you do.
 *
 *   - place-details.recorded.json:          Katz's Delicatessen, a full listing (phone, website,
 *                                           hours, 10 photos, an editorial summary)
 *   - place-details-no-phone.recorded.json: the Empire State Building, which has no phone; Places
 *                                           leaves an unset field out rather than sending it empty
 *   - text-search.recorded.json:            the Text Search that found Katz's (places.id only)
 *   - text-search-no-match.recorded.json:   a Text Search for a business that doesn't exist: {}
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
import { readFileSync, readdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildReport, factsFromPlace, jddValuesFromSite, placeDetails, searchPlaceId, textSearchQuery, isPlaceId,
  highestSku, PLACE_FIELDS, PLACE_DETAILS_FIELD_MASK, TEXT_SEARCH_FIELD_MASK, PLACES_PHOTO_CAP,
} from '../src/lib/gbpReport.ts';

const CONSOLE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURES = resolve(CONSOLE, 'test/fixtures/google/places');
const raw = (n) => readFileSync(resolve(FIXTURES, n), 'utf8');
/** A recorded response body, without the `_recorded` note the recorder adds. */
const body = (n) => {
  const { _recorded, ...rest } = JSON.parse(raw(n));
  return rest;
};
const note = (n) => JSON.parse(raw(n))._recorded;
const DETAILS = body('place-details.recorded.json');
const NO_PHONE = body('place-details-no-phone.recorded.json');
const SEARCH = body('text-search.recorded.json');
const NO_MATCH = body('text-search-no-match.recorded.json');
const read = (p) => readFileSync(resolve(CONSOLE, p), 'utf8');

const KEY = 'AIzaTEST-not-a-real-key-000000000000';

/**
 * An intake for a client whose listing is the recorded one. Its own values, written the way an
 * intake writes them: the phone with dots, the site with www and http, so neither formatting
 * difference may read as a mismatch.
 */
const SITE = {
  brand: { name: 'Katz’s Delicatessen', phone: '212.254.2246' },
  // The schema's ServiceItem shape: n = number, t = title, d = description.
  services: { items: [{ n: '01', t: 'Pastrami on rye', d: 'Hand cut.' }, { n: '02', t: 'Catering', d: 'Platters.' }] },
  seo: { description: 'Hand-cut pastrami on the Lower East Side since 1888.' },
  extensions: {
    hours: { 'Mon–Thu': '8am – 10:45pm', 'Fri–Sun': 'Open 24 hours' },
    serviceArea: ['Lower East Side', 'East Village'],
    serviceAreaBusiness: false,
    contactDetails: { address: '205 E Houston St, New York, NY 10002', mapsUrl: null },
  },
};
const jdd = jddValuesFromSite(SITE, 'http://www.katzsdelicatessen.com');
const item = (items, key) => items.find((i) => i.key === key);

/** A fetch that answers with recorded bodies and records what was asked. */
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
  // Google answered with nothing outside the mask but the fields it documents as always present.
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
  assert.deepEqual(await searchPlaceId(none.fn, KEY, note('text-search-no-match.recorded.json').textQuery), { ok: true, placeId: null });
});

test('could not check: every profile item is null, never a pass, and JDD’s values still show', () => {
  const items = buildReport(null, jdd);
  assert.ok(items.length >= 9);
  for (const i of items) {
    assert.equal(i.status, null, `${i.key} must be null without a profile`);
    assert.equal(i.profile, null);
  }
  assert.deepEqual(item(items, 'website').jdd[0].value, 'http://www.katzsdelicatessen.com');
  assert.deepEqual(item(items, 'phone').jdd[0].value, '212.254.2246');
});

test('a recorded full listing reads into the report', () => {
  const items = buildReport(factsFromPlace(DETAILS), jdd);
  assert.equal(item(items, 'website').status, 'ok', 'www and the scheme are not a mismatch');
  assert.equal(item(items, 'phone').status, 'ok', 'formatting is not a mismatch');
  assert.equal(item(items, 'phone').profile, '(212) 254-2246', 'the national format is shown');
  assert.equal(item(items, 'hours').status, 'ok');
  assert.equal(item(items, 'hours').profile.split('\n').length, 7, 'one line a day, as Google words them');
  assert.equal(item(items, 'category').profile, 'Deli');
  assert.match(item(items, 'category').note, /\bdeli\b/);
  assert.equal(item(items, 'reviews').profile, '4.5 from 56,811 reviews', 'a large count reads with separators');
  assert.equal(item(items, 'status').status, 'ok');
  assert.equal(item(items, 'serviceArea').status, 'ok');
  assert.equal(item(items, 'summary').profile, `Google’s summary: ${DETAILS.editorialSummary.text}`);
});

test('a recorded listing with no phone: the field is absent, and the report says it needs work', () => {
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
  for (const k of ['website', 'phone', 'hours', 'services', 'serviceArea', 'description']) {
    assert.equal(empty[k], null, k);
  }
  const items = buildReport(factsFromPlace(DETAILS), empty);
  assert.equal(item(items, 'website').jdd[0].value, null);
  assert.equal(item(items, 'website').status, 'info', 'nothing to compare with is not a pass');
  assert.equal(item(items, 'phone').status, 'info');
  // And what it has is passed through, not reworded.
  assert.deepEqual(jdd.services, ['Pastrami on rye', 'Catering']);
  assert.deepEqual(jdd.hours, ['Mon–Thu: 8am – 10:45pm', 'Fri–Sun: Open 24 hours']);
  assert.deepEqual(jdd.serviceArea, ['Lower East Side', 'East Village']);
  assert.equal(jdd.description, 'Hand-cut pastrami on the Lower East Side since 1888.');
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
  assert.equal(textSearchQuery(jdd), 'Katz’s Delicatessen 205 E Houston St, New York, NY 10002');
  assert.equal(textSearchQuery(jdd), note('text-search.recorded.json').textQuery, 'the recorded search asked exactly this');
  assert.equal(textSearchQuery({ businessName: 'Bare Co', address: null, serviceArea: ['Ocala'] }), 'Bare Co Ocala');
});

test('place IDs: only Google’s URL-safe shape is accepted for a pin', () => {
  for (const real of [DETAILS.id, NO_PHONE.id, SEARCH.places[0].id]) assert.ok(isPlaceId(real), `a recorded ID: ${real}`);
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

test('the fixtures are recordings of today’s requests, and hold no key or header', () => {
  const files = readdirSync(FIXTURES);
  assert.deepEqual(files.filter((f) => !f.endsWith('.recorded.json')), [], 'no hand-written fixture is left');
  for (const f of files) {
    const text = raw(f);
    const n = note(f);
    assert.match(n.source, /^Recorded from the Places API \(New\)/, f);
    assert.equal(n.status, 200, f);
    assert.ok(n.recordedAt, f);
    assert.doesNotMatch(text, /AIza[0-9A-Za-z_-]{20,}/, `${f}: no API key`);
    assert.doesNotMatch(text, /X-Goog-Api-Key|X-Goog-FieldMask"\s*:/i, `${f}: no request headers`);
    // A mask change means the recording no longer shows what the report asks for: re-record.
    const mask = f.startsWith('place-details') ? PLACE_DETAILS_FIELD_MASK : TEXT_SEARCH_FIELD_MASK;
    assert.equal(n.fieldMask, mask, `${f}: recorded with today's field mask (re-run scripts/record-places-fixtures.mjs)`);
  }
});
