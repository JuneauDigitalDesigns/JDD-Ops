// The Lawn care visual upgrade (Xander, 2026-11-21: "Yes, build it", the canvas "Lawn care template
// visual upgrade"), with the rules set during the HVAC, Roofing and Plumbing upgrades:
//
// - No forced graphics (console/design/RULE-templates-no-forced-graphics.md): the mow-stripe field,
//   the sun glow, the ring per sign and the hand-drawn icons go. The booking band is flat forest.
// - The service and town pages carry the fields approved 2026-11-20, each only with content.
// - His three answers on the Lawn plan (2026-11-21, "Yes, mock it up" with the recommendations): the
//   inner page header is the second hero photo under the forest scrim (Q1); the stat icons are dropped
//   (Q2); "Neighborhoods" and "neighbors", the American spelling the rest of the sites use (Q3).
// - Reviews carry town, source and date; only the featured card keeps the big quote mark.
// - The About photo slot is drawn; the town name reads in sun gold on the dark photo.
// - The lead forms keep every message field.
//
// The real components are rendered.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { presetFor } from '../src/lib/verticals.ts';

globalThis.React = React;

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = path.join(CONSOLE, 'src/components/catalog');
const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const SLUG = 'lawn-mowing';
const OTHER = 'fertilization';

/** A Lawn site whose mowing service has every approved field filled. */
function full() {
  const c = structuredClone(presetFor('lawn-care'));
  c._meta = { ...(c._meta ?? {}), selectedPlan: 'growth' };
  c.services.items = [
    {
      n: '01', t: 'Lawn Mowing', tag: 'Maintenance', slug: SLUG, d: 'Mowed every week.',
      image: { url: '/img/aaaaaaaaaaaaaaaa', alt: 'A mowed lawn' },
      detail: 'We mow, edge and blow every visit on the same day each week.',
      priceFrom: '$45',
      priceFactors: ['The size of the lawn'],
      typicalVisit: ['We walk the lawn first.', 'We mow, edge and trim.'],
    },
    { n: '02', t: 'Fertilization', tag: 'Treatments', slug: OTHER, d: 'Fed for your grass.' },
  ];
  c.servicePages = [SLUG, OTHER];
  c.extensions = { ...c.extensions, serviceArea: ['Winter Park', 'Maitland'], reviewBadge: { rating: 4.9, count: 180 } };
  c.images = {
    ...c.images,
    hero: { slides: [{ url: '/img/5555555555555555', alt: 'A lawn' }, { url: '/img/6666666666666666', alt: 'A mower' }] },
    about: { ...(c.images?.about ?? {}), feature: '/img/ffffffffffffffff' },
  };
  c.work = { ...c.work, projects: [
    { t: '', caption: 'Overgrown back lawn brought back', image: { url: '/img/1111111111111111', alt: 'After' }, before: { url: '/img/2222222222222222', alt: 'Before' }, town: 'Maitland', service: SLUG },
    { t: '', caption: 'Spring feeding', image: { url: '/img/3333333333333333', alt: 'Lawn' }, town: 'Maitland', service: OTHER },
    { t: '', caption: 'A job with no service', image: { url: '/img/4444444444444444', alt: 'Job' }, town: 'Maitland' },
  ] };
  c.testimonials = { ...c.testimonials, items: [
    { q: 'Same day every week and the edges are perfect.', a: 'Dana P.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'google', sourceUrl: 'https://g.page/r/abc', date: '2026-03-14' },
    { q: 'On time and the price was the price.', a: 'Lee R.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'yelp', date: '2026-01' },
    { q: 'Clean, quick and friendly.', a: 'Sam T.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'client', date: 'last spring' },
  ] };
  c.areaPages = [{ town: 'Maitland', slug: 'maitland', spokes: [] }];
  return c;
}

/** The same service with nothing but its name, and nothing tagged to it. */
function empty() {
  const c = full();
  c.services.items[0] = { n: '01', t: 'Lawn Mowing', tag: 'Maintenance', slug: SLUG, d: '' };
  c.work = { ...c.work, projects: [] };
  c.testimonials = { ...c.testimonials, items: [] };
  return c;
}

async function render(rel, props) {
  const mod = await import(`../src/components/catalog/${rel}`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, props));
}
const serviceHeader = (content) => render('pageHeader/LawnServiceHeader.tsx', { content, serviceSlug: SLUG });
const serviceBody = (content) => render('services/LawnServiceDetail.tsx', { content, serviceSlug: SLUG });
const townBody = (content) => render('trust/LawnTownBody.tsx', { content, townSlug: 'maitland' });

// ── No forced graphics ─────────────────────────────────────────────────────────

test('no Lawn component draws a graphic: no stripes, glow, ring or hand-drawn shape', () => {
  const files = [];
  for (const dir of readdirSync(CATALOG)) {
    for (const f of readdirSync(path.join(CATALOG, dir))) if (/^Lawn.*\.tsx$/.test(f)) files.push(path.join(CATALOG, dir, f));
  }
  assert.ok(files.length >= 16, 'every Lawn component is checked');
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    const name = path.relative(CONSOLE, f);
    assert.doesNotMatch(src, /<svg\b/, `${name}: a hand-drawn <svg>; icons come from the icon set`);
    assert.doesNotMatch(src, /sign-ring/, `${name}: the ring per sign`);
    assert.doesNotMatch(src, /radial-gradient\(/, `${name}: a background glow`);
    assert.doesNotMatch(src, /repeating-linear-gradient\(/, `${name}: the mow-stripe field`);
  }
});

test('the booking band is flat forest: no gradient wash', () => {
  const src = readFileSync(path.join(CATALOG, 'finalCta/LawnFinalCta.tsx'), 'utf8');
  assert.doesNotMatch(src, /linear-gradient\(/, 'the forest-to-forest wash');
});

test('the client-facing words are spelled the American way (Q3)', async () => {
  const hero = text(await render('hero/LawnHero.tsx', { content: full() }));
  assert.match(hero, /from 180\+ neighbors/);
  const trust = text(await render('trust/LawnTrust.tsx', { content: full() }));
  assert.match(trust, /Neighborhoods we mow every week\./);
  for (const h of [hero, trust]) assert.doesNotMatch(h, /neighbour/i);
});

// ── The service page ───────────────────────────────────────────────────────────

test('a service with nothing but its name shows none of the new pieces', async () => {
  const h = (await serviceHeader(empty())) + (await serviceBody(empty()));
  assert.doesNotMatch(h, /href="#pricing"/);
  assert.doesNotMatch(h, /id="pricing"/);
  assert.doesNotMatch(h, /What customers say/);
  assert.doesNotMatch(h, />Before</);
  assert.doesNotMatch(h, /<figcaption/);
  assert.doesNotMatch(h, /What to expect/);
});

test('the Pricing link shows only when "What affects the price" does, and points at it', async () => {
  const c = full();
  const h = (await serviceHeader(c)) + (await serviceBody(c));
  assert.match(h, /<a [^>]*href="#pricing"[^>]*>Pricing<\/a>/);
  assert.match(h, /<section [^>]*id="pricing"/);
  c.services.items[0].priceFactors = [];
  assert.doesNotMatch((await serviceHeader(c)) + (await serviceBody(c)), /href="#pricing"/);
});

test("the service's own detail, every tagged review, and each review's town, source and date", async () => {
  const h = await serviceBody(full());
  const t = text(h);
  assert.match(t, /We mow, edge and blow every visit on the same day each week\./);
  assert.match(t, /What customers say/);
  for (const q of ['Same day every week and the edges are perfect.', 'On time and the price was the price.', 'Clean, quick and friendly.']) assert.ok(t.includes(q), q);
  assert.match(h, /<a [^>]*href="https:\/\/g\.page\/r\/abc"[^>]*>Google<\/a>/);
  assert.match(t, /March 2026/);
  assert.match(t, /Yelp/);
  assert.doesNotMatch(h, /<a [^>]*>Yelp<\/a>/);
  assert.doesNotMatch(t, /last spring/);
  assert.doesNotMatch(t, /\bclient\b/i);
});

test("a job photo carries the client's caption and town; a before photo makes a before and after pair", async () => {
  const h = await serviceBody(full());
  assert.match(text(h), /Overgrown back lawn brought back/);
  assert.match(h, />Before</);
  assert.match(h, />After</);
  assert.ok(h.includes('/img/2222222222222222'));
  const c = full();
  delete c.work.projects[0].before;
  assert.doesNotMatch(await serviceBody(c), />Before</);
});

test("What to expect: the generated steps when there are some, else the client's own typical visit, never both", async () => {
  assert.match(text(await serviceBody(full())), /We walk the lawn first\./);
  const c = full();
  c.services.items[0].page = { expect: ['We start at the front.'] };
  const gen = text(await serviceBody(c));
  assert.match(gen, /We start at the front\./);
  assert.doesNotMatch(gen, /We walk the lawn first\./);
});

// ── The town page ──────────────────────────────────────────────────────────────

test('a town job names its service (linked to its page), pairs a before photo, and a review names its source and date', async () => {
  const h = await townBody(full());
  assert.match(h, /<a [^>]*href="\/services\/lawn-mowing"[^>]*>Lawn Mowing<\/a>/);
  assert.match(h, />Before</);
  assert.match(h, /<a [^>]*href="https:\/\/g\.page\/r\/abc"[^>]*>Google<\/a>/);
});

test('the town page features one review beside the others, and the town name reads in sun gold', async () => {
  const h = await townBody(full());
  assert.match(h.slice(h.indexOf('data-src="review"')), /lg:row-span-2/, 'the first review featured');
  const header = await render('pageHeader/LawnTownHeader.tsx', { content: full(), townSlug: 'maitland' });
  assert.match(header, /<span class="[^"]*var\(--accent-2\)[^"]*">Maitland<\/span>/, 'sun gold on the dark photo, not the green accent');
});

// ── Home and About ─────────────────────────────────────────────────────────────

test("each service card leads with that service's own photo; a card without one has no empty frame", async () => {
  const h = await render('services/LawnServices.tsx', { content: full() });
  const cards = h.split(/ id="(?=lawn-mowing"|fertilization")/).slice(1);
  assert.equal(cards.length, 2);
  assert.match(cards[0], /<img [^>]*\/img\/aaaaaaaaaaaaaaaa/);
  assert.doesNotMatch(cards[1], /<img /);
});

test('the About page draws the About photo the client gave, and nothing without one', async () => {
  assert.match(await render('about/LawnAbout.tsx', { content: full() }), /<img [^>]*\/img\/ffffffffffffffff/);
  const c = full();
  c.images.about.feature = '';
  assert.doesNotMatch(await render('about/LawnAbout.tsx', { content: c }), /<img /);
});

test('home reviews: the town, source and date when given, and no decorative quote mark', async () => {
  const h = await render('testimonials/LawnReviews.tsx', { content: full() });
  assert.match(h, /<a [^>]*href="https:\/\/g\.page\/r\/abc"[^>]*>Google<\/a>/);
  assert.match(text(h), /January 2026/);
  // The big quote mark went with the own-proof restyle (Garden canvas, 2026-12-20).
  assert.equal((h.match(/[“”]|&[lr]dquo;/g) ?? []).length, 0, 'no decorative quote mark');
  assert.doesNotMatch(h, /var\(--accent-bar\)/, 'no gradient initial disc');
});

test('the inner page header is the second hero photo under the forest scrim (Q1), no glow', async () => {
  const h = await render('pageHeader/LawnPageHeader.tsx', { content: full(), data: { title: 'About' } });
  assert.match(h, /<img [^>]*\/img\/6666666666666666/);
  const c = full();
  c.images.hero = { slides: [] };
  const bare = await render('pageHeader/LawnPageHeader.tsx', { content: c, data: { title: 'About' } });
  assert.doesNotMatch(bare, /<img /, 'no photo given: no frame');
  assert.match(text(bare), /About/);
});

test('the stat ledger draws no icons (Q2)', async () => {
  const h = await render('stats/LawnStats.tsx', { content: full() });
  assert.match(text(h), /Lawns maintained/);
  assert.doesNotMatch(h, /<svg/);
});

// ── The lead forms keep their message fields ───────────────────────────────────

test("Growth's contact form keeps its message box, and a service page's closing form opens with the service", async () => {
  const contact = await render('contact/LawnContact.tsx', { content: full() });
  assert.match(contact, /<textarea[^>]*name="message"/);
  const cta = await render('finalCta/LawnFinalCta.tsx', { content: full(), serviceSlug: SLUG });
  assert.match(cta, /<textarea[^>]*name="message"/);
  assert.match(decode(cta), /Service: Lawn Mowing/);
});
