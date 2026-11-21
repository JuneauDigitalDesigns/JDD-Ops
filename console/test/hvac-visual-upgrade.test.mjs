// The HVAC visual upgrade (Xander, 2026-11-20: "build the mockup", the canvas "HVAC template visual
// upgrade"), and the rules he set while it was mocked up:
//
// - No forced graphics: "graphics are a brand choice, and should never be forced on a template".
//   No drawn shape, ring, glow or silhouette in an HVAC component (console/design/
//   RULE-templates-no-forced-graphics.md). Icons come from the icon set; photos are the client's.
// - Service and town pages are SEO rich, built from site.ts and the intake. The fields he approved
//   on 2026-11-20: every review tagged to a service, the service's own detail, the review's source
//   and date, the reviewer's town and the service a review was about, the service a job was for,
//   the client's typical visit, and before and after photos only where a job has a before photo.
// - "any new sections we added will not render unless there is enough content provided": every
//   piece below is checked empty (nothing drawn, no heading, no label) and filled.
//
// The real components are rendered.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { CONTENT as HVAC } from '../src/data/verticals/hvac.ts';
import { reviewMeta } from '../src/lib/serviceLinks.ts';

globalThis.React = React;

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = path.join(CONSOLE, 'src/components/catalog');
const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const SLUG = 'ac-installation-service';
const OTHER = 'furnace-repair';

/** A site whose AC service has every approved field filled, and a furnace service with a page. */
function full() {
  const c = structuredClone(HVAC);
  c.services.items = [
    {
      n: '01', t: 'AC Installation & Service', tag: 'Cooling', slug: SLUG, d: 'Central air, sized right.',
      detail: 'We size every system to the house, not the old unit.',
      priceFrom: '$4,900',
      priceFactors: ['The size of the home'],
      typicalVisit: ['We look at the old unit first.', 'We size the new one to the house.'],
    },
    { n: '02', t: 'Furnace Repair', tag: 'Heating', slug: OTHER, d: 'Fast furnace repair.' },
  ];
  c.servicePages = [SLUG, OTHER];
  c.extensions = { ...c.extensions, serviceArea: ['Winter Park', 'Maitland'] };
  c.work = { ...c.work, projects: [
    { t: '', caption: 'Two ton heat pump swap', image: { url: '/img/1111111111111111', alt: 'After' }, before: { url: '/img/2222222222222222', alt: 'Before' }, town: 'Maitland', service: SLUG },
    { t: '', caption: 'Condenser pad levelled', image: { url: '/img/3333333333333333', alt: 'Pad' }, town: 'Maitland', service: OTHER },
    { t: '', caption: 'A job with no service', image: { url: '/img/4444444444444444', alt: 'Job' }, town: 'Maitland' },
  ] };
  c.testimonials = { ...c.testimonials, items: [
    { q: 'The new system is quiet.', a: 'Dana P.', stars: 5, town: 'Maitland', service: SLUG, source: 'google', sourceUrl: 'https://g.page/r/abc', date: '2026-03-14' },
    { q: 'They showed up on time.', a: 'Lee R.', stars: 5, town: 'Maitland', service: SLUG, source: 'yelp', date: '2026-01' },
    { q: 'Fair price and clean work.', a: 'Sam T.', stars: 5, service: SLUG, source: 'client', date: 'last spring' },
  ] };
  c.areaPages = [{ town: 'Maitland', slug: 'maitland', spokes: [] }];
  return c;
}

/** The same AC service with nothing but its name, and nothing tagged to it. */
function empty() {
  const c = full();
  c.services.items[0] = { n: '01', t: 'AC Installation & Service', tag: 'Cooling', slug: SLUG, d: '' };
  c.work = { ...c.work, projects: [] };
  c.testimonials = { ...c.testimonials, items: [] };
  return c;
}

async function render(rel, props) {
  const mod = await import(`../src/components/catalog/${rel}`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, props));
}
const serviceHeader = (content) => render('pageHeader/HvacServiceHeader.tsx', { content, serviceSlug: SLUG });
const serviceBody = (content) => render('services/HvacServiceDetail.tsx', { content, serviceSlug: SLUG });
const townBody = (content) => render('trust/HvacTownBody.tsx', { content, townSlug: 'maitland' });

// ── No forced graphics ─────────────────────────────────────────────────────────

function hvacFiles() {
  const out = [];
  for (const dir of readdirSync(CATALOG)) {
    for (const f of readdirSync(path.join(CATALOG, dir))) if (/^Hvac.*\.tsx$/.test(f)) out.push(path.join(CATALOG, dir, f));
  }
  return [...out, path.join(CONSOLE, 'src/lib/TownPage.tsx')];
}

test('no HVAC component draws a graphic: no drawn shape, ring, glow or silhouette', () => {
  const files = hvacFiles();
  assert.ok(files.length >= 16, 'every HVAC component is checked');
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    const name = path.relative(CONSOLE, f);
    assert.doesNotMatch(src, /<svg\b/, `${name}: a hand-drawn <svg> (a map shape was one); icons come from the icon set`);
    assert.doesNotMatch(src, /sign-ring/, `${name}: the pulsing ring per sign`);
    assert.doesNotMatch(src, /radial-gradient\(/, `${name}: a background glow`);
  }
});

// ── The service page: nothing new shows without its content ────────────────────

test('a service with nothing but its name shows none of the new pieces', async () => {
  const h = (await serviceHeader(empty())) + (await serviceBody(empty()));
  assert.doesNotMatch(h, /href="#pricing"/, 'no Pricing link without a price section');
  assert.doesNotMatch(h, /id="pricing"/);
  assert.doesNotMatch(h, /What customers say/, 'no reviews heading without a review');
  assert.doesNotMatch(h, />Before</, 'no before label without a before photo');
  assert.doesNotMatch(h, />After</);
  assert.doesNotMatch(h, /<figcaption/, 'no caption without a job');
  assert.doesNotMatch(h, /What to expect/, 'no steps without a typical visit or generated steps');
});

test('the Pricing link shows only when "What affects the price" does, and points at it', async () => {
  const c = full();
  const h = (await serviceHeader(c)) + (await serviceBody(c));
  assert.match(h, /<a [^>]*href="#pricing"[^>]*>Pricing<\/a>/);
  assert.match(h, /<section [^>]*id="pricing"/);
  c.services.items[0].priceFactors = [];
  const without = (await serviceHeader(c)) + (await serviceBody(c));
  assert.doesNotMatch(without, /href="#pricing"/, 'a starting price alone does not make a Pricing section');
});

test("the service's own detail shows in its words", async () => {
  assert.match(text(await serviceBody(full())), /We size every system to the house, not the old unit\./);
  assert.doesNotMatch(text(await serviceBody(empty())), /We size every system/);
});

test('every review tagged to the service shows, under "What customers say"', async () => {
  const t = text(await serviceBody(full()));
  assert.match(t, /What customers say/);
  for (const q of ['The new system is quiet.', 'They showed up on time.', 'Fair price and clean work.']) assert.ok(t.includes(q), q);
});

test("a review shows its town, its source (linked only to a real address) and its month and year", async () => {
  const h = await serviceBody(full());
  assert.match(h, /<a [^>]*href="https:\/\/g\.page\/r\/abc"[^>]*>Google<\/a>/, 'Google, linked to the review');
  assert.match(text(h), /March 2026/);
  assert.match(text(h), /January 2026/, 'a year and month alone is enough');
  assert.match(text(h), /Yelp/, 'a source with no address is named, not linked');
  assert.doesNotMatch(h, /<a [^>]*>Yelp<\/a>/);
  assert.match(text(h), /Maitland/);
  assert.doesNotMatch(text(h), /last spring/, 'a date that does not read as one is left out');
  assert.doesNotMatch(text(h), /\bclient\b/i, "the client's own review names no source");
});

test('reviewMeta: only facts, never a guess', () => {
  assert.deepEqual(reviewMeta({ source: 'google', sourceUrl: 'https://g.page/r/abc', date: '2026-03-14', town: 'Maitland' }),
    { town: 'Maitland', source: 'Google', sourceUrl: 'https://g.page/r/abc', date: 'March 2026' });
  assert.deepEqual(reviewMeta({ source: 'facebook', sourceUrl: 'javascript:alert(1)', date: '2026-13' }),
    { town: '', source: 'Facebook', sourceUrl: '', date: '' }, 'no link to a non-web address, no 13th month');
  assert.deepEqual(reviewMeta({ source: 'other', date: '' }), { town: '', source: '', sourceUrl: '', date: '' });
  assert.deepEqual(reviewMeta(null), { town: '', source: '', sourceUrl: '', date: '' });
});

test("a job photo carries the client's caption and town; a before photo makes a before and after pair", async () => {
  const h = await serviceBody(full());
  assert.match(text(h), /Two ton heat pump swap/);
  assert.match(h, />Before</);
  assert.match(h, />After</);
  assert.ok(h.includes('/img/2222222222222222'), 'the before photo');
  assert.ok(h.includes('/img/1111111111111111'), 'the after photo');
  const c = full();
  delete c.work.projects[0].before;
  const single = await serviceBody(c);
  assert.doesNotMatch(single, />Before</, 'no before photo, no pair');
  assert.match(text(single), /Two ton heat pump swap/);
});

test("What to expect: the generated steps when there are some, else the client's own typical visit, never both", async () => {
  const own = text(await serviceBody(full()));
  assert.match(own, /What to expect/);
  assert.match(own, /We look at the old unit first\./, "the client's own steps when none were generated");
  const c = full();
  c.services.items[0].page = { expect: ['We start with what you have noticed.'] };
  const gen = text(await serviceBody(c));
  assert.match(gen, /We start with what you have noticed\./);
  assert.doesNotMatch(gen, /We look at the old unit first\./, 'the same steps are not shown twice');
});

// ── The town page ──────────────────────────────────────────────────────────────

test('a town job names the service it was for, linked when that service has a page', async () => {
  const h = await townBody(full());
  assert.match(h, /<a [^>]*href="\/services\/ac-installation-service"[^>]*>AC Installation &amp; Service<\/a>/);
  assert.match(h, /<a [^>]*href="\/services\/furnace-repair"[^>]*>Furnace Repair<\/a>/);
  assert.match(text(h), /A job with no service/, 'a job with no service still shows, naming none');
  const c = full();
  c.servicePages = [OTHER];
  const noPage = await townBody(c);
  assert.match(text(noPage), /AC Installation & Service/, 'named');
  assert.doesNotMatch(noPage, /href="\/services\/ac-installation-service"/, 'but not linked to a page that does not exist');
});

test('a town job with a before photo is a before and after pair; one without is a single photo', async () => {
  const h = await townBody(full());
  assert.match(h, />Before</);
  assert.ok(h.includes('/img/2222222222222222'));
  const c = full();
  delete c.work.projects[0].before;
  assert.doesNotMatch(await townBody(c), />Before</);
});

test('a town review shows the service it was about, its source and its date', async () => {
  const h = await townBody(full());
  const t = text(h);
  assert.match(h, /<a [^>]*href="https:\/\/g\.page\/r\/abc"[^>]*>Google<\/a>/);
  assert.match(t, /March 2026/);
  assert.match(t, /The new system is quiet\.[^]*AC Installation & Service/, 'the service the review was about');
});

// ── The lead forms keep their message fields ───────────────────────────────────
// The upgrade restyles the cards around the forms and must not change the forms. Starter's required
// box on every HVAC form is held by starter-form-message.test.mjs; these hold the other two.

test("Growth's contact page form still has its message box", async () => {
  const c = full();
  c._meta = { ...(c._meta ?? {}), selectedPlan: 'growth' };
  const h = await render('contact/HvacContact.tsx', { content: c });
  assert.match(h, /<textarea[^>]*name="message"/, 'the message box');
  assert.doesNotMatch(h, /aria-required="true"/, 'optional on Growth, as it was');
});

test("a service page's closing form opens with the service already in its message box", async () => {
  const c = full();
  c._meta = { ...(c._meta ?? {}), selectedPlan: 'growth' };
  const h = await render('finalCta/HvacFinalCta.tsx', { content: c, serviceSlug: SLUG });
  assert.match(h, /<textarea[^>]*name="message"/, 'the message box');
  assert.match(decode(h), /Service: AC Installation & Service/, 'filled with the service');
});
