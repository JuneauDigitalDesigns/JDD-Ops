/**
 * The "Check the call log (Make)" step draws the two modules as Make draws them.
 *
 * Shipped problem (Xander, 2026-11-18): each panel carried a grey disc with a text glyph (▦, ⇄)
 * for its module, and a dot trail ran Airtable blue → Twilio red, from before the HTTP module
 * replaced the Twilio one. Neither looked like what the operator finds in Make. MakeCanvas now
 * replicates the canvas from a screenshot of the master scenario.
 *
 * Then a layout correction (Xander, 2026-11-18): #181 drew both modules in one strip above two
 * side-by-side panels. Make shows each module beside its own window, so each module now sits to the
 * left of its panel, and the dotted link runs down from Airtable to HTTP. The last test renders the
 * real component and reads the markup, so the pairing and the order are checked, not the source.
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
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { makeModulesForSite, AIRTABLE_FILTER_NAME, AGENCY_CALL_URL } from '../src/lib/make-modules.ts';
import { postCallGateFilter } from '../../lib/call-outcomes.js';

// The tsx loader compiles JSX to React.createElement, as the other render tests note.
globalThis.React = React;
const { default: MakeModulePair } = await import('../src/components/onboard/MakeModulePair.tsx');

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

test('no text glyph stands in for a module, and no trail runs to a Twilio module', () => {
  assert.doesNotMatch(PAIR, /'▦'|'⇄'/, 'no text glyph stands in for a module icon');
  assert.doesNotMatch(PAIR, /DotTrail|#f22f46/, 'no trail to a Twilio module that no longer exists');
  // Both marks are drawn, and the canvas shows the id badge, the stubs and the funnels.
  for (const piece of ['function AirtableMark', 'function HttpMark', 'function Funnel', 'function FilterPill', 'BADGE_BG', 'STUB_DX']) {
    assert.ok(CANVAS.includes(piece), piece);
  }
});

test('each module sits beside its own window, top to bottom, linked down from Airtable to HTTP', () => {
  const html = renderToStaticMarkup(React.createElement(MakeModulePair, { ctx, site }));
  const at = (needle) => {
    const i = html.indexOf(needle);
    assert.notEqual(i, -1, `rendered: ${needle}`);
    return i;
  };
  const rowOf = (app) => {
    const open = at(`data-make-row="${app}"`);
    const next = html.indexOf('data-make-row=', open + 1);
    return { open, html: html.slice(open, next === -1 ? undefined : next) };
  };
  const air = rowOf('airtable');
  const web = rowOf('http');

  // One row per module, holding that module's glyph AND its panel, glyph first (on the left).
  for (const [app, row] of [['airtable', air], ['http', web]]) {
    const glyph = row.html.indexOf(`data-make-module="${app}"`);
    const panel = row.html.indexOf(`data-make-panel="${app}"`);
    assert.ok(glyph !== -1 && panel !== -1, `${app}: its module and its panel share a row`);
    assert.ok(glyph < panel, `${app}: the module is drawn before (left of) its panel`);
    const other = app === 'airtable' ? 'http' : 'airtable';
    assert.equal(row.html.indexOf(`data-make-module="${other}"`), -1, `${app}: no other module in this row`);
    assert.equal(row.html.indexOf(`data-make-panel="${other}"`), -1, `${app}: no other panel in this row`);
  }
  assert.match(air.html, /^data-make-row="airtable" class="[^"]*sm:flex-row/, 'side by side from the sm breakpoint up');

  // Order: the filtered link in, then Airtable, then the link down, then HTTP.
  const incoming = at('data-make-incoming');
  assert.ok(incoming < air.open && air.open < web.open, 'incoming link, Airtable row, HTTP row');
  const pill = html.indexOf('data-make-filter', incoming);
  assert.ok(pill !== -1 && pill < air.open, 'the named filter pill is above the Airtable module');
  assert.ok(html.slice(air.open, web.open).includes('data-make-link="between"'), 'a dotted link runs from Airtable down to HTTP');
  assert.equal(web.html.includes('data-make-link="between"'), false, 'nothing links on past HTTP');
  // The strip of #181 is gone: no single strip holds both modules ahead of the panels.
  assert.doesNotMatch(PAIR, /<MakeCanvas modules=/);
});
