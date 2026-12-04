// Any trade's template can dress any client (the Studio's Templates menu), so a template keeps what
// is its own trade's alone (Roofing's "Storm damage?" and inspection buttons, Lawn's mowing-plan
// picker, a nav's "Get a plumber") only for a client in that trade, and gives everyone else the
// client's own content or trade-neutral words (Xander, 2026-12-04). Found when an HVAC client on a
// Roofing template asked "Storm damage?" over every lead form. Roofing Horizon's area pages also
// lost their phone button the same day.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { CONTENT as HVAC } from '../src/data/verticals/hvac.ts';
import { isOwnTrade } from '../src/lib/townLinks.ts';

// tsx compiles JSX to classic React.createElement calls (see lead-form-prefill.test.mjs).
globalThis.React = React;

const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

/** Growth (phone-mode forms), with Maitland's town page, in the given industry. */
function client(industry) {
  const c = structuredClone(HVAC);
  c._meta = { ...c._meta, selectedPlan: 'growth', industry };
  c.extensions = { ...c.extensions, serviceArea: ['Winter Park', 'Maitland'] };
  c.areaPages = [{ town: 'Maitland', slug: 'maitland', spokes: [] }];
  c.areaCopy = { maitland: { intro: 'We work in Maitland.' } };
  return c;
}

async function render(rel, props) {
  const mod = await import(`../src/components/catalog/${rel}`);
  return renderToStaticMarkup(React.createElement(mod.default, props));
}

test('isOwnTrade: the template\'s own trade, or content naming no industry; never another or an unknown one', () => {
  assert.equal(isOwnTrade(client('roofing'), 'Roofing'), true);
  assert.equal(isOwnTrade(client('Roofing'), 'Roofing'), true);
  assert.equal(isOwnTrade(client('hvac'), 'Roofing'), false);
  assert.equal(isOwnTrade(client('electrician'), 'Roofing'), false);
  assert.equal(isOwnTrade(client(''), 'Roofing'), true);
});

const ROOFING_FORMS = [
  ['hero/RoofingHero.tsx', {}],
  ['hero/RoofingHorizonHero.tsx', {}],
  ['pageHeader/RoofingHorizonPageHeader.tsx', { data: { eyebrow: 'Services', title: 'Our services', sub: '', cta: null } }],
  ['pageHeader/RoofingHorizonTownHeader.tsx', { townSlug: 'maitland' }],
  ['contact/RoofingHorizonContact.tsx', {}],
  ['finalCta/RoofingFinalCta.tsx', {}],
  ['finalCta/RoofingHorizonFinalCta.tsx', {}],
];

for (const [rel, props] of ROOFING_FORMS) {
  test(`${rel}: "Storm damage?" and the inspection button for a roofing client only`, async () => {
    const other = text(await render(rel, { ...props, content: client('hvac') }));
    assert.doesNotMatch(other, /storm damage|inspection/i, 'an HVAC client sees no roofing words');
    const own = text(await render(rel, { ...props, content: client('roofing') }));
    assert.match(own, /Storm damage\?|Book (an|my) inspection/, 'a roofing client keeps them');
  });
}

test('the HVAC client\'s own CTA replaces the inspection button', async () => {
  const c = client('hvac');
  assert.ok(text(await render('hero/RoofingHorizonHero.tsx', { content: c })).includes(c.finalCta.cta));
});

test('Roofing Horizon area pages have no phone button (Xander, 2026-12-04)', async () => {
  for (const industry of ['roofing', 'hvac']) {
    const html = await render('pageHeader/RoofingHorizonTownHeader.tsx', { content: client(industry), townSlug: 'maitland' });
    assert.ok(html.length > 0, 'the page renders');
    assert.doesNotMatch(html, /href="tel:/, industry);
  }
});

const NAVS = [
  ['PlumbingNav', 'Plumbing', 'plumbing', /Get a plumber/],
  ['PlumbingDeskNav', 'Plumbing', 'plumbing', /Get a plumber/],
  ['DetailNav', 'Car Detailing', 'car-detailing', /Book a detail/],
  ['DetailLanesNav', 'Car Detailing', 'car-detailing', /Book a detail/],
  ['RoofingNav', 'Roofing', 'roofing', /Book inspection/],
];

for (const [name, , own, words] of NAVS) {
  test(`${name}: its trade's button for its own trade, "Get a quote" for any other`, async () => {
    const other = text(await render(`nav/${name}.tsx`, { content: client('lawn-care') }));
    assert.doesNotMatch(other, words);
    assert.match(other, /Get a quote/);
    assert.match(text(await render(`nav/${name}.tsx`, { content: client(own) })), words);
  });
}

for (const name of ['LawnHero', 'LawnPlanBarHero']) {
  test(`${name}: the mowing-plan picker for a lawn client only`, async () => {
    const other = text(await render(`hero/${name}.tsx`, { content: client('roofing') }));
    assert.doesNotMatch(other, /How often\?|Plan: |See my price|Mowing/i);
    const own = text(await render(`hero/${name}.tsx`, { content: client('lawn-care') }));
    assert.match(own, /How often\?/);
    assert.match(own, /Plan: Weekly/);
  });
}

for (const rel of ['trust/LawnTrust.tsx', 'trust/LawnPlanBarCoverage.tsx']) {
  test(`${rel}: "we mow every week" for a lawn client only`, async () => {
    assert.doesNotMatch(text(await render(rel, { content: client('plumbing') })), /mow/i);
    assert.match(text(await render(rel, { content: client('lawn-care') })), /Neighborhoods we mow every week\./);
  });
}
