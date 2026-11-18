/**
 * The "Check the call log (Make)" step draws the two modules as Make draws them.
 *
 * Shipped problem (Xander, 2026-11-18): each panel carried a grey disc with a text glyph (▦, ⇄)
 * for its module, and a dot trail ran Airtable blue → Twilio red, from before the HTTP module
 * replaced the Twilio one. Neither looked like what the operator finds in Make. MakeCanvas now
 * replicates the canvas from a screenshot of the master scenario.
 *
 * What the picture states must be true of the real scenario, so it is checked against the
 * recorded master blueprint: the module ids, the module apps, and the filter's name on the link
 * into Airtable (a copy of lib/call-outcomes.js, which the console bundle cannot import).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeModulesForSite, AIRTABLE_FILTER_NAME, AGENCY_CALL_URL } from '../src/lib/make-modules.ts';
import { postCallGateFilter } from '../../lib/call-outcomes.js';

const CONSOLE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OPS = resolve(CONSOLE, '..');
const read = (root, p) => readFileSync(resolve(root, p), 'utf8');
const CANVAS = read(CONSOLE, 'src/components/onboard/MakeCanvas.tsx');
const PAIR = read(CONSOLE, 'src/components/onboard/MakeModulePair.tsx');
const BLUEPRINT = JSON.parse(read(OPS, 'test/fixtures/make/master-blueprint.json'));
const flow = BLUEPRINT.response.blueprint.flow; // a recorded GET: { code, response }

const site = {
  slug: 'fixture', brandName: 'Fixture Co', brandShort: null, canonical: null, repoBuilt: true,
  env: {}, missingFields: [], accent: null, brandPhone: null, numberPublished: true,
};
const ctx = {
  slug: 'fixture', plan: 'growth', brandName: 'Fixture Co', isEnterprise: false, repoBuilt: true,
  isWebOnly: false, sites: [site],
};
const [airtable, http] = makeModulesForSite(ctx, site);

test('module ids and apps are the recorded master’s', () => {
  const byId = new Map(flow.map((m) => [m.id, m.module]));
  assert.equal(byId.get(airtable.number), 'airtable:ActionCreateRecord');
  assert.equal(byId.get(http.number), 'http:MakeRequest');
});

test('the filter named on the link into Airtable is the master’s filter', () => {
  assert.equal(AIRTABLE_FILTER_NAME, postCallGateFilter().name);
  const recorded = flow.find((m) => m.id === airtable.number).filter?.name;
  assert.equal(AIRTABLE_FILTER_NAME, recorded);
});

test('the canvas labels are Make’s: the action, and POST plus the path', () => {
  assert.deepEqual(airtable.canvas, { label: 'Create a record' });
  assert.deepEqual(http.canvas, { method: 'POST', label: new URL(AGENCY_CALL_URL).pathname });
  assert.equal(http.canvas.label, '/api/ingest/call');
});

test('colours are the ones sampled from Make', () => {
  assert.equal(airtable.accent, '#18bfff');
  assert.equal(airtable.stub, '#86dafa');
  assert.equal(http.accent, '#007ee5');
  assert.equal(http.stub, '#7ab9ed');
});

test('the panels show the drawn canvas, not the old glyph badges or the Twilio trail', () => {
  assert.match(PAIR, /<MakeCanvas modules=\{modules\} \/>/);
  assert.doesNotMatch(PAIR, /'▦'|'⇄'/, 'no text glyph stands in for a module icon');
  assert.doesNotMatch(PAIR, /DotTrail|#f22f46/, 'no trail to a Twilio module that no longer exists');
  // Both marks are drawn, and the canvas shows the id badge, the stubs and the funnels.
  for (const piece of ['function AirtableMark', 'function HttpMark', 'function Funnel', 'function FilterPill', 'BADGE_BG', 'STUB_DX']) {
    assert.ok(CANVAS.includes(piece), piece);
  }
});
