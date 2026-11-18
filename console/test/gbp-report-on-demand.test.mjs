/**
 * The Business Profile report calls Google only when asked.
 *
 * Shipped problem (Xander, 2026-11-18): the report loaded in a useEffect, so every visit to the
 * onboarding step after the ten-minute cache billed a Place Details call. Now opening the step loads
 * a preview that cannot reach Google, and the Generate report button runs the report: one request to
 * the console, which makes Text Search + Place Details, or Place Details alone when a place ID is
 * kept. Pinning reloads the preview, never the report.
 *
 * The console has no DOM test environment, so the browser's requests are counted through
 * lib/gbpReportActions.ts (which the component uses for all three) with a fake fetch, and the
 * component's wiring to it is checked in its source.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { resolve, dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gbpReportActions, plannedRun, GBP_PREVIEW_PATH, GBP_RUN_PATH } from '../src/lib/gbpReportActions.ts';
import { fetchProfileWith, PLACE_DETAILS_URL, TEXT_SEARCH_URL } from '../src/lib/gbpReport.ts';

const CONSOLE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(CONSOLE, p), 'utf8').replace(/\r\n/g, '\n');
const recorded = (n) => {
  const { _recorded, ...body } = JSON.parse(read(`test/fixtures/google/places/${n}`));
  return body;
};
const DETAILS = recorded('place-details.recorded.json');
const SEARCH = recorded('text-search.recorded.json');
const KEY = 'AIzaTEST-not-a-real-key-000000000000';

/** Counts every request; answers like the console's routes, or like Google. */
function counter(answer) {
  const calls = [];
  const fn = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method ?? 'GET', body: init.body ? JSON.parse(init.body) : null });
    return new Response(JSON.stringify(answer(String(url), init)), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  return { fn, calls };
}
const isGoogle = (u) => u.startsWith('https://places.googleapis.com/');

test('opening the step: one request, the preview, and nothing at Google', async () => {
  const c = counter(() => ({ ran: false, keySet: true, query: 'q', placeId: null, pinned: false, items: [], later: [] }));
  const preview = await gbpReportActions(c.fn, 'acme', 'acme').loadPreview();
  assert.equal(c.calls.length, 1);
  assert.equal(c.calls[0].method, 'GET');
  assert.ok(c.calls[0].url.startsWith(`${GBP_PREVIEW_PATH}?`), c.calls[0].url);
  assert.ok(!c.calls[0].url.startsWith(GBP_RUN_PATH));
  assert.equal(c.calls.filter((x) => isGoogle(x.url)).length, 0);
  assert.equal(preview.ran, false);
});

test('the preview route cannot reach Google: only the run route calls fetchProfile', () => {
  const preview = read('src/app/api/onboard/gbp-report/route.ts');
  const inputs = read('src/lib/gbpReportInputs.ts');
  for (const [name, src] of [['preview route', preview], ['inputs loader', inputs]]) {
    assert.doesNotMatch(src, /fetchProfile|searchPlaceId|placeDetails|places\.googleapis/, `${name} must not call Google`);
  }
  // Across the whole console, fetchProfile is called in exactly one place: the run route.
  const callers = [];
  const walk = (dir) => {
    for (const e of readdirSync(dir)) {
      const p = join(dir, e);
      if (statSync(p).isDirectory()) walk(p);
      else if (/\.(ts|tsx)$/.test(e) && /(?<!function )\bfetchProfile\(/.test(readFileSync(p, 'utf8'))) callers.push(relative(CONSOLE, p).replace(/\\/g, '/'));
    }
  };
  walk(resolve(CONSOLE, 'src'));
  assert.deepEqual(callers.sort(), ['src/app/api/onboard/gbp-report/run/route.ts']);
  assert.match(read('src/app/api/onboard/gbp-report/run/route.ts'), /export async function POST/);
  assert.doesNotMatch(read('src/app/api/onboard/gbp-report/run/route.ts'), /export async function GET/, 'a run is never a GET, so nothing prefetches it');
});

test('the component loads the preview on mount, and runs the report only from its buttons', () => {
  const ui = read('src/components/onboard/GbpReport.tsx');
  assert.match(ui, /useEffect\(\(\) => \{ void loadPreview\(\); \}, \[loadPreview\]\);/);
  assert.equal((ui.match(/useEffect\(/g) ?? []).length, 1, 'one effect, the preview');
  assert.equal((ui.match(/actions\.generate\(\)/g) ?? []).length, 1, 'one place sends the run');
  // `generate` is used only as a click handler: Generate report and Check again.
  const uses = ui.match(/\bgenerate\b(?!\s*=)/g) ?? [];
  const clicks = ui.match(/onClick=\{\(\) => void generate\(\)\}/g) ?? [];
  assert.equal(clicks.length, 2, 'Generate report and Check again');
  assert.equal(uses.length - 1, clicks.length, 'generate is called from nothing but those buttons'); // -1: actions.generate
  assert.match(ui, /Generate report/);
  // Pinning reloads the preview and drops the old result; it never runs the report.
  const pinFn = ui.slice(ui.indexOf('const pin = useCallback'), ui.indexOf('}, [actions, loadPreview]);'));
  assert.match(pinFn, /void loadPreview\(\);/);
  assert.match(pinFn, /setRun\(null\);/);
  assert.doesNotMatch(pinFn, /generate/);
});

test('the button: exactly one request to the console, the run', async () => {
  const c = counter(() => ({ ran: true }));
  await gbpReportActions(c.fn, 'acme', 'acme').generate();
  assert.equal(c.calls.length, 1);
  assert.equal(c.calls[0].url, GBP_RUN_PATH);
  assert.equal(c.calls[0].method, 'POST');
  assert.deepEqual(c.calls[0].body, { slug: 'acme', site: 'acme' });
});

test('one run at Google: Text Search then Place Details with no kept ID, Place Details alone with one', async () => {
  const google = () => counter((url) => (url === TEXT_SEARCH_URL ? SEARCH : DETAILS));

  const fresh = google();
  const r1 = await fetchProfileWith(fresh.fn, { key: KEY, query: 'Katz’s Delicatessen', placeId: null });
  assert.equal(r1.checked, true);
  assert.deepEqual(fresh.calls.map((x) => x.url), [TEXT_SEARCH_URL, `${PLACE_DETAILS_URL}${DETAILS.id}`]);

  const pinned = google();
  await fetchProfileWith(pinned.fn, { key: KEY, query: 'ignored when an ID is kept', placeId: DETAILS.id });
  assert.deepEqual(pinned.calls.map((x) => x.url), [`${PLACE_DETAILS_URL}${DETAILS.id}`]);

  // An answer still in the server's ten-minute cache costs nothing.
  const cached = google();
  await fetchProfileWith(cached.fn, { key: KEY, query: 'q', placeId: DETAILS.id }, { get: () => r1.facts, set: () => {} });
  assert.equal(cached.calls.length, 0);
});

test('pinning: one request to save the ID, and no run', async () => {
  const c = counter(() => ({ ok: true }));
  await gbpReportActions(c.fn, 'acme', 'acme').pin(DETAILS.id);
  assert.equal(c.calls.length, 1);
  assert.equal(c.calls[0].url, GBP_PREVIEW_PATH);
  assert.equal(c.calls[0].method, 'POST');
  assert.deepEqual(c.calls[0].body, { slug: 'acme', site: 'acme', placeId: DETAILS.id });
});

test('before a run, the note says what it will ask Google', () => {
  const base = { keySet: true, query: 'Katz’s Delicatessen 205 E Houston St, New York, NY 10002', placeId: null, pinned: false };
  assert.equal(plannedRun(base), 'Will search Google for “Katz’s Delicatessen 205 E Houston St, New York, NY 10002”.');
  assert.equal(plannedRun({ ...base, placeId: DETAILS.id, pinned: true }), `Will read the pinned listing, place ID ${DETAILS.id}.`);
  assert.equal(plannedRun({ ...base, placeId: DETAILS.id }), `Will read the listing an earlier run found, place ID ${DETAILS.id}.`);
  assert.match(plannedRun({ ...base, keySet: false }), /GOOGLE_PLACES_API_KEY is not set/);
  assert.equal(plannedRun({ ...base, query: '' }), 'The intake has no business name to search for.');
});
