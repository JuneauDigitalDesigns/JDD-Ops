// The client's response time, current offer, travel distance and seasonal programs, on every template
// (Xander, 2026-12-22, approving the shorter onboarding form). Before this the form asked for all
// four and most templates drew none of them; the response time, which the form says "goes next to
// your call button", was drawn by nothing at all.
//
// Held here on the home page of every template, for a client in the template's own trade and for one
// in another trade:
//   - given, each shows once in its place: the offer in the hero before the headline, the response
//     time in the hero after it, the miles in the areas section, the programs after the services;
//   - not given, nothing at all: no label, no "undefined", no sample.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { TEMPLATES } from '../src/app/c/[slug]/build/vertical-templates.tsx';
import { presetFor } from '../src/lib/verticals.ts';
import { TravelDistance } from '../src/lib/ClientFacts.tsx';

globalThis.React = React;
const FACTS = { responseTime: 'Within 2 hours', offerBadge: '$50 off your first repair', serviceRadiusMiles: '25' };
const SEASONS = [{ key: 'spring', label: 'Spring', body: 'AC tune-ups' }, { key: 'fall', label: 'Fall', body: 'heating tune-ups' }];

function client(industry, { facts = true, plan = 'growth' } = {}) {
  const c = structuredClone(presetFor(industry));
  c._meta = { ...(c._meta ?? {}), selectedPlan: plan, industry };
  c.extensions = { ...c.extensions, serviceArea: ['Oviedo', 'Winter Park'], responseTime: null, offerBadge: undefined, serviceRadiusMiles: undefined, ...(facts ? FACTS : {}) };
  c.about = { ...c.about, seasons: facts ? SEASONS : [] };
  return c;
}

async function home(t, content) {
  const out = {};
  for (const r of t.build().pages.find((p) => p.route === '').sections) {
    const m = await import(`../src/components/catalog/${r.categoryId}/${r.name}.tsx`);
    out[r.categoryId] = (out[r.categoryId] ?? '') + renderToStaticMarkup(React.createElement(m.default?.default ?? m.default, { content }));
  }
  return out;
}
const count = (s, x) => s.split(x).length - 1;
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

test('there are templates to check', () => assert.ok(TEMPLATES.length >= 11));

for (const t of TEMPLATES) for (const industry of ['hvac', 'lawn-care', 'car-detailing', 'roofing', 'plumbing', 'pressure-washing']) {
  test(`${t.name} (${t.id}), ${industry}: each fact shows once, in its place`, async () => {
    const h = await home(t, client(industry));
    const all = Object.values(h).join('');
    const h1 = h.hero.indexOf('<h1');
    assert.ok(h1 > 0);
    assert.equal(count(h.hero, FACTS.offerBadge), 1, 'the offer, once in the hero');
    assert.ok(h.hero.indexOf(FACTS.offerBadge) < h1, 'the offer is above the headline');
    assert.equal(count(all, FACTS.responseTime), 1, 'the response time, once');
    assert.ok(h.hero.indexOf(FACTS.responseTime) > h1, 'the response time is in the hero, under the headline');
    assert.equal(count(text(all), '25 miles'), 1, 'the miles, once');
    assert.equal(count(all, 'heating tune-ups'), 1, 'the programs, once');
    if (industry !== 'car-detailing') assert.doesNotMatch(all, /the studio|studio or mobile|the ring/, "a detailer's words");
  });

  test(`${t.name} (${t.id}), ${industry}: nothing given, nothing drawn`, async () => {
    const all = Object.values(await home(t, client(industry, { facts: false }))).join('');
    assert.doesNotMatch(all, /data-client-/);
    assert.doesNotMatch(text(all), /We travel up to|Seasonal programs|undefined|null/);
  });
}

test('a distance that is not a whole number of miles is left off, not guessed at', () => {
  const draw = (serviceRadiusMiles) => renderToStaticMarkup(React.createElement(TravelDistance, { content: { extensions: { serviceRadiusMiles } } }));
  for (const bad of [undefined, '', '0', 'most of the county', '25 miles', '-3']) assert.equal(draw(bad), '', String(bad));
  assert.match(text(draw(' 40 ')), /We travel up to 40 miles\./);
});

test('lib/ClientFacts.tsx ships to client repos byte for byte', () => {
  const at = (p) => readFileSync(new URL(p, import.meta.url));
  assert.ok(at('../src/lib/ClientFacts.tsx').equals(at('../../template/src/lib/ClientFacts.tsx')));
});
