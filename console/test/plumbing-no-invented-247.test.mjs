// The plumbing Coverage section promises 24/7 only when the client's own hours say so (Xander
// approved, 2026-11-14).
//
// What shipped: PlumbingTrust hard-coded "Someone answers, every hour of" over a giant "24/7", so
// every live plumbing site claimed round-the-clock service whatever its hours. fixed-claims.test.mjs
// never saw it: its scanner skips text under 8 characters and text with no "word word" run, and
// "24/7" is both. The section now draws the headline and numeral only when lib/openAllHours.ts finds
// 24/7 in extensions.hours, and otherwise keeps the eyebrow, lede and towns with no new wording.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { CONTENT as PLUMBING } from '../src/data/verticals/plumbing.ts';
import { openAllHours } from '../src/lib/openAllHours.ts';
import { claimsIn } from '../src/lib/copyRisks.ts';

globalThis.React = React;

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OPS = path.resolve(CONSOLE, '..');
const read = (p) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');

const TOWNS = ['Winter Park', 'Maitland', 'Oviedo'];
function site(hours) {
  const c = structuredClone(PLUMBING);
  c.brand = { ...c.brand, name: 'Tracewell Plumbing', address: '120 Park Ave, Winter Park, FL 32789' };
  c.extensions = { ...c.extensions, serviceArea: TOWNS, hours };
  return c;
}
async function render(content) {
  const mod = await import('../src/components/catalog/trust/PlumbingTrust.tsx');
  return renderToStaticMarkup(React.createElement(mod.default, { content }));
}
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;|&apos;/g, "'").replace(/\s+/g, ' ');

const NOT_247 = [
  null,
  {},
  { 'Mon to Fri': '8am to 5pm', Sat: '9am to 1pm', Sun: 'Closed' },
  { all: 'Mon to Fri, 8am to 5pm' },
];
const SAYS_247 = [
  { all: 'Open 24/7' },
  { all: 'Mon to Fri, 8am to 5pm. Emergency calls answered 24/7' },
  { all: 'Open 24 hours' },
  { 'Mon to Sun': 'Around the clock' },
];

test('openAllHours: true only when the client\'s hours say 24/7', () => {
  for (const h of SAYS_247) assert.equal(openAllHours(h), true, JSON.stringify(h));
  for (const h of [...NOT_247, undefined, 'Open 24/7', ['Open 24/7'], { all: 247 }, { all: 'Within 2 hours' }]) {
    assert.equal(openAllHours(h), false, JSON.stringify(h));
  }
});

test('PlumbingTrust: no 24/7 promise for a client whose hours do not say so', async () => {
  for (const hours of NOT_247) {
    const t = text(await render(site(hours)));
    assert.ok(!t.includes('24/7'), `24/7 shown with hours ${JSON.stringify(hours)}`);
    assert.ok(!t.includes('every hour'), `"every hour" shown with hours ${JSON.stringify(hours)}`);
    assert.deepEqual(claimsIn(t), [], `claims ${claimsIn(t)} with hours ${JSON.stringify(hours)}`);
    // Left out cleanly: the rest of the section is still there, with no new words.
    // The "Coverage" label went with the own-proof restyle (Split panel canvas, 2026-12-20).
    assert.ok(!t.includes('Coverage'), 'no section label');
    assert.ok(t.includes("Not on the list? Call. We'll tell you straight whether we can get to you."), 'the lede stays');
    for (const town of TOWNS) assert.ok(t.includes(town), `${town} stays`);
  }
});

test('PlumbingTrust: the 24/7 promise shows when the client\'s hours say 24/7', async () => {
  for (const hours of SAYS_247) {
    const t = text(await render(site(hours)));
    assert.ok(t.includes('Someone answers, every hour of'), JSON.stringify(hours));
    assert.ok(t.includes('24/7'), JSON.stringify(hours));
  }
});

// Without 24/7 the section lost its only heading (#121). Xander chose his approved "Areas we serve"
// (2026-11-14), so the section keeps exactly one h2 either way.
const h2s = (html) => [...html.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/g)].map((m) => text(m[1]).trim());

test('PlumbingTrust: without 24/7 the heading is "Areas we serve"', async () => {
  for (const hours of NOT_247) {
    assert.deepEqual(h2s(await render(site(hours))), ['Areas we serve'], JSON.stringify(hours));
  }
});

test('PlumbingTrust: with 24/7 the heading is the 24/7 headline, and only that', async () => {
  for (const hours of SAYS_247) {
    assert.deepEqual(h2s(await render(site(hours))), ['Someone answers, every hour of'], JSON.stringify(hours));
  }
});

test('PlumbingTrust: still hidden with no towns', async () => {
  const c = site({ all: 'Open 24/7' });
  c.extensions.serviceArea = [];
  assert.equal(await render(c), '');
});

test('PlumbingTrust declares the hours it reads', () => {
  const s = read(path.join(CONSOLE, 'src/components/catalog/trust/PlumbingTrust.tsx'));
  assert.match(s, /consumes: \[[^\]]*'extensions\.hours'/);
  assert.match(s, /sharedDeps: \[[^\]]*'@\/lib\/openAllHours'/);
});

test('openAllHours.ts is byte-identical in the console and the template', () => {
  assert.equal(read(path.join(OPS, 'template/src/lib/openAllHours.ts')), read(path.join(CONSOLE, 'src/lib/openAllHours.ts')));
});
