// Record the SHAPE of real Places API (New) responses for the Business Profile report's tests
// (test/fixtures/google/places/), with Xander's GOOGLE_PLACES_API_KEY from jdd-ops/.env. First
// recorded 2026-11-18.
//
//   node --import tsx scripts/record-places-fixtures.mjs [--env <jdd-ops/.env>] \
//     --full "<name and address of a public business with a full listing>" \
//     --no-phone "<name and address of a public listing with no phone>" \
//     [full | no-phone | no-match ...]
//
// Writes scrubbed files ONLY (scripts/places-scrub.mjs): the shape Google answered with, every value
// it publishes replaced (Xander, 2026-11-18: "strip the content"; Google's terms let only place IDs be
// stored). There is no raw mode, so a re-record cannot commit a real business's details. The queries
// are arguments, not constants, so no real business's name sits in the repo either; the files record
// that a query was sent, not what it was.
//
// Cases (all three when none is named; name one to re-record only it and bill nothing else):
//   full      Text Search, then Place Details: text-search.shape.json, place-details.shape.json
//   no-phone  Place Details for a listing with no phone: place-details-no-phone.shape.json, which
//             shows Places leaves an unset field out rather than sending it empty
//   no-match  Text Search for a business that does not exist: text-search-no-match.shape.json
//
// Every request goes through the console's own searchPlaceId / placeDetails (lib/gbpReport.ts), so
// the shape is the one the report asks for, field masks included. Place Details is the billed request;
// "full" and "no-phone" make one each. The key travels in the X-Goog-Api-Key header only, is never
// printed, and the script refuses to write a file that contains it.
//
// It reads the .env one level above console/. A worktree has none there, so pass --env with the main
// checkout's jdd-ops/.env.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  placeDetails, searchPlaceId,
  PLACE_DETAILS_FIELD_MASK, PLACE_DETAILS_URL, TEXT_SEARCH_FIELD_MASK, TEXT_SEARCH_URL,
} from '../src/lib/gbpReport.ts';
import { scrubPlaceDetails, scrubTextSearch } from './places-scrub.mjs';

const CONSOLE = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(CONSOLE, 'test/fixtures/google/places');

const args = process.argv.slice(2);
const flag = (name) => {
  const i = args.indexOf(name);
  return i === -1 ? null : args[i + 1] ?? null;
};
const FLAGS = new Set(['--env', '--full', '--no-phone']);
const cases = args.filter((a, i) => !FLAGS.has(a) && !FLAGS.has(args[i - 1]));
const envPath = flag('--env') ?? resolve(CONSOLE, '..', '.env');
const env = (() => {
  try {
    return Object.fromEntries(
      readFileSync(envPath, 'utf8').split(/\r?\n/)
        .map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && l.includes('='))
        .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^['"]|['"]$/g, '')]),
    );
  } catch { return {}; }
})();
const key = process.env.GOOGLE_PLACES_API_KEY || env.GOOGLE_PLACES_API_KEY;
if (!key) {
  console.error(`No GOOGLE_PLACES_API_KEY in ${envPath}: nothing recorded.`);
  process.exit(1);
}

/** A business that does not exist anywhere: safe to keep in the repo. */
const NO_SUCH_BUSINESS = 'Qzxvwq Jjvkp Plumbing Zzqx Nowhere 00000';

/** fetch that keeps the last response body and status, so the real request functions can be reused. */
function capturing() {
  const last = { status: null, body: null };
  const fn = async (url, init) => {
    const res = await fetch(url, init);
    const text = await res.text();
    last.status = res.status;
    last.body = text ? JSON.parse(text) : {};
    return new Response(text, { status: res.status, headers: { 'Content-Type': 'application/json' } });
  };
  return { fn, last };
}

const recordedAt = new Date().toISOString();
const note = (endpoint, method, fieldMask, status, extra = {}) => ({
  source: 'Shape recorded from the Places API (New) by scripts/record-places-fixtures.mjs, values replaced (scripts/places-scrub.mjs). Response body only: no key, no request headers.',
  values: 'replaced',
  recordedAt, endpoint, method, fieldMask, ...extra, status,
});

function write(name, recorded, body) {
  const json = `${JSON.stringify({ _recorded: recorded, ...body }, null, 2)}\n`;
  if (json.includes(key)) throw new Error(`${name} would contain the key: not written.`);
  writeFileSync(join(OUT, name), json);
  console.log(`${name}: HTTP ${recorded.status}, values replaced`);
}

async function search(query) {
  if (!query) throw new Error('Pass the business to search for (--full / --no-phone).');
  const cap = capturing();
  const r = await searchPlaceId(cap.fn, key, query);
  if (!r.ok) throw new Error(`Text Search failed: ${r.reason}`);
  return { placeId: r.placeId, status: cap.last.status, body: cap.last.body };
}

async function details(placeId) {
  if (!placeId) throw new Error('Text Search found nothing: no details recorded.');
  const cap = capturing();
  const r = await placeDetails(cap.fn, key, placeId);
  if (!r.ok) throw new Error(`Place Details failed: ${r.reason}`);
  return { status: cap.last.status, body: cap.last.body };
}

const searchNote = (status) => note(TEXT_SEARCH_URL, 'POST', TEXT_SEARCH_FIELD_MASK, status, { pageSize: 1, regionCode: 'US', textQuery: 'not kept' });
const detailsNote = (status) => note(`${PLACE_DETAILS_URL}{placeId}`, 'GET', PLACE_DETAILS_FIELD_MASK, status);

const run = cases.length ? cases : ['full', 'no-phone', 'no-match'];
for (const c of run) {
  if (c === 'full') {
    const s = await search(flag('--full'));
    write('text-search.shape.json', searchNote(s.status), scrubTextSearch(s.body, { label: 'full' }));
    const d = await details(s.placeId);
    write('place-details.shape.json', detailsNote(d.status), scrubPlaceDetails(d.body, { label: 'full', n: 1 }));
  } else if (c === 'no-phone') {
    const s = await search(flag('--no-phone'));
    const d = await details(s.placeId);
    write('place-details-no-phone.shape.json', detailsNote(d.status), scrubPlaceDetails(d.body, { label: 'nophone', n: 2 }));
  } else if (c === 'no-match') {
    const s = await search(NO_SUCH_BUSINESS);
    if (s.placeId) console.error('Warning: the no-match query found a place. Pick a stranger name and re-record.');
    write('text-search-no-match.shape.json', searchNote(s.status), scrubTextSearch(s.body, { label: 'nomatch' }));
  } else {
    console.error(`Unknown case: ${c}`);
    process.exit(1);
  }
}
