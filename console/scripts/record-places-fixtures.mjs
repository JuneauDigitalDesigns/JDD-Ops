// Record real Places API (New) responses for the Business Profile report's tests
// (test/fixtures/google/places/), with Xander's GOOGLE_PLACES_API_KEY from jdd-ops/.env. First
// recorded 2026-11-18.
//
//   node --import tsx scripts/record-places-fixtures.mjs [--env <path to jdd-ops/.env>] [case ...]
//
// Cases (all three when none is named; name one to re-record only it and bill nothing else):
//   full      Text Search, then Place Details, for a well-known public business whose listing has
//             every field the report reads: text-search.recorded.json, place-details.recorded.json
//   no-phone  Place Details for a well-known listing that has no phone (the Empire State Building),
//             which shows Places leaves an unset field out rather than sending it empty:
//             place-details-no-phone.recorded.json
//   no-match  Text Search for a business that does not exist: text-search-no-match.recorded.json
//
// Every request goes through the console's own searchPlaceId / placeDetails (lib/gbpReport.ts), so
// what is recorded is exactly what the report asks for, field masks included. Place Details is the
// billed request; "full" and "no-phone" make one each.
//
// Only response bodies are written, plus a `_recorded` note of what was asked (endpoint, method,
// field mask, query, status, date). Never the key and never a request header: the key travels in
// the X-Goog-Api-Key header only, is never printed, and the script refuses to write a file that
// contains it. Nothing Google publishes is scrubbed.
//
// It reads the .env one level above console/. A worktree has none there, so pass --env with the
// main checkout's jdd-ops/.env.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  placeDetails, searchPlaceId, textSearchQuery,
  PLACE_DETAILS_FIELD_MASK, PLACE_DETAILS_URL, TEXT_SEARCH_FIELD_MASK, TEXT_SEARCH_URL,
} from '../src/lib/gbpReport.ts';

const CONSOLE = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(CONSOLE, 'test/fixtures/google/places');

const args = process.argv.slice(2);
const envArg = args.indexOf('--env');
const envPath = envArg !== -1 ? args[envArg + 1] : resolve(CONSOLE, '..', '.env');
const cases = args.filter((a, i) => a !== '--env' && (envArg === -1 || i !== envArg + 1));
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

/** A well-known public business whose listing carries every field the report reads, phone included. */
const FULL = { businessName: 'Katz’s Delicatessen', address: '205 E Houston St, New York, NY 10002', serviceArea: null };
/** A well-known listing with no phone on it. */
const NO_PHONE = { businessName: 'Empire State Building', address: '20 W 34th St, New York, NY 10001', serviceArea: null };
/** A business that does not exist anywhere. */
const NO_SUCH_BUSINESS = { businessName: 'Qzxvwq Jjvkp Plumbing Zzqx', address: 'Nowhere 00000', serviceArea: null };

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

function write(name, recorded, body) {
  const json = `${JSON.stringify({ _recorded: recorded, ...body }, null, 2)}\n`;
  if (json.includes(key)) throw new Error(`${name} would contain the key: not written.`);
  writeFileSync(join(OUT, name), json);
  console.log(`${name}: HTTP ${recorded.status}`);
}

const recordedAt = new Date().toISOString();
const note = (endpoint, method, fieldMask, extra, status) => ({
  source: 'Recorded from the Places API (New) by scripts/record-places-fixtures.mjs. Response body only: no key, no request headers.',
  recordedAt, endpoint, method, fieldMask, ...extra, status,
});
const searchNote = (query, status) => note(TEXT_SEARCH_URL, 'POST', TEXT_SEARCH_FIELD_MASK, { textQuery: query, pageSize: 1, regionCode: 'US' }, status);
const detailsNote = (query, status) => note(`${PLACE_DETAILS_URL}{placeId}`, 'GET', PLACE_DETAILS_FIELD_MASK, { foundBy: query }, status);

async function search(business, file) {
  const query = textSearchQuery(business);
  const cap = capturing();
  const r = await searchPlaceId(cap.fn, key, query);
  if (!r.ok) throw new Error(`Text Search failed for "${query}": ${r.reason}`);
  if (file) write(file, searchNote(query, cap.last.status), cap.last.body);
  return { query, placeId: r.placeId };
}

async function details(found, file) {
  if (!found.placeId) throw new Error(`Text Search found nothing for "${found.query}": no details recorded.`);
  const cap = capturing();
  const r = await placeDetails(cap.fn, key, found.placeId);
  if (!r.ok) throw new Error(`Place Details failed: ${r.reason}`);
  write(file, detailsNote(found.query, cap.last.status), cap.last.body);
}

const run = cases.length ? cases : ['full', 'no-phone', 'no-match'];
for (const c of run) {
  if (c === 'full') {
    await details(await search(FULL, 'text-search.recorded.json'), 'place-details.recorded.json');
  } else if (c === 'no-phone') {
    await details(await search(NO_PHONE, null), 'place-details-no-phone.recorded.json');
  } else if (c === 'no-match') {
    const missed = await search(NO_SUCH_BUSINESS, 'text-search-no-match.recorded.json');
    if (missed.placeId) console.error('Warning: the no-match query found a place. Pick a stranger name and re-record.');
  } else {
    console.error(`Unknown case: ${c}`);
    process.exit(1);
  }
}
