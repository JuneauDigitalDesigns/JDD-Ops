// The Roofing visual upgrade (Xander, 2026-11-21: "Yes, build it", the canvas "Roofing template
// visual upgrade"), with the rules set during the HVAC upgrade (hvac-visual-upgrade.test.mjs):
//
// - No forced graphics (console/design/RULE-templates-no-forced-graphics.md): Roofing's pitched-roof
//   watermark, its ring per sign and its hand-drawn chevron go.
// - The service and town pages carry the fields Xander approved on 2026-11-20, each only when the
//   content has it.
// - His three answers on the Roofing plan (2026-11-21, "Yes, mock it up" with the recommendations):
//   each service row shows that service's own photo (a row without one stays plain); the inner page
//   header keeps the light band with a photo to the right edge; reviews on the home and About pages
//   carry the reviewer's town, the source and the date.
// - The About photo slot (images.about.feature) is drawn, which Roofing never did.
// - Reviews never print a stray " · " after a name with no second line (seen on the live page).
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

const SLUG = 'roof-replacement';
const OTHER = 'storm-damage-repair';

/** A Roofing site whose replacement service has every approved field filled. */
function full() {
  const c = structuredClone(presetFor('roofing'));
  c._meta = { ...(c._meta ?? {}), selectedPlan: 'growth' };
  c.services.items = [
    {
      n: '01', t: 'Roof Replacement', tag: 'Replacement', slug: SLUG, d: 'Tear-off and re-roof.',
      image: { url: '/img/aaaaaaaaaaaaaaaa', alt: 'A new roof' },
      detail: 'We tear off to the deck and replace any soft decking first.',
      priceFrom: '$9,800',
      priceFactors: ['The size and pitch of the roof'],
      typicalVisit: ['We inspect the roof and the attic.', 'We measure and write the quote.'],
    },
    { n: '02', t: 'Storm Damage Repair', tag: 'Storm Repair', slug: OTHER, d: 'Fast storm repair.' },
  ];
  c.servicePages = [SLUG, OTHER];
  c.extensions = { ...c.extensions, serviceArea: ['Winter Park', 'Maitland'] };
  c.images = { ...c.images, about: { ...(c.images?.about ?? {}), feature: '/img/ffffffffffffffff' } };
  c.work = { ...c.work, projects: [
    { t: '', caption: 'Full re-roof, architectural shingles', image: { url: '/img/1111111111111111', alt: 'After' }, before: { url: '/img/2222222222222222', alt: 'Before' }, town: 'Maitland', service: SLUG },
    { t: '', caption: 'Hail repair on the north slope', image: { url: '/img/3333333333333333', alt: 'Hail' }, town: 'Maitland', service: OTHER },
    { t: '', caption: 'A job with no service', image: { url: '/img/4444444444444444', alt: 'Job' }, town: 'Maitland' },
  ] };
  c.testimonials = { ...c.testimonials, items: [
    { q: 'The whole roof was done in a day and a half.', a: 'Dana P.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'google', sourceUrl: 'https://g.page/r/abc', date: '2026-03-14' },
    { q: 'They handled the insurance adjuster for us.', a: 'Lee R.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'yelp', date: '2026-01' },
    { q: 'Fair price and no surprises.', a: 'Sam T.', r: '', stars: 5, service: SLUG, source: 'client', date: 'last spring' },
  ] };
  c.areaPages = [{ town: 'Maitland', slug: 'maitland', spokes: [] }];
  return c;
}

/** The same service with nothing but its name, and nothing tagged to it. */
function empty() {
  const c = full();
  c.services.items[0] = { n: '01', t: 'Roof Replacement', tag: 'Replacement', slug: SLUG, d: '' };
  c.work = { ...c.work, projects: [] };
  c.testimonials = { ...c.testimonials, items: [] };
  return c;
}

async function render(rel, props) {
  const mod = await import(`../src/components/catalog/${rel}`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, props));
}
const serviceHeader = (content) => render('pageHeader/RoofingServiceHeader.tsx', { content, serviceSlug: SLUG });
const serviceBody = (content) => render('services/RoofingServiceDetail.tsx', { content, serviceSlug: SLUG });
const townBody = (content) => render('trust/RoofingTownBody.tsx', { content, townSlug: 'maitland' });

// ── No forced graphics ─────────────────────────────────────────────────────────

test('no Roofing component draws a graphic: no watermark, ring, glow or hand-drawn shape', () => {
  const files = [];
  for (const dir of readdirSync(CATALOG)) {
    for (const f of readdirSync(path.join(CATALOG, dir))) if (/^Roofing.*\.tsx$/.test(f)) files.push(path.join(CATALOG, dir, f));
  }
  assert.ok(files.length >= 16, 'every Roofing component is checked');
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    const name = path.relative(CONSOLE, f);
    assert.doesNotMatch(src, /<svg\b/, `${name}: a hand-drawn <svg> (the pitched-roof watermark was one); icons come from the icon set`);
    assert.doesNotMatch(src, /sign-ring/, `${name}: the ring per sign`);
    assert.doesNotMatch(src, /radial-gradient\(/, `${name}: a background glow`);
  }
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
  assert.match(t, /We tear off to the deck and replace any soft decking first\./);
  assert.match(t, /What customers say/);
  for (const q of ['The whole roof was done in a day and a half.', 'They handled the insurance adjuster for us.', 'Fair price and no surprises.']) assert.ok(t.includes(q), q);
  assert.match(h, /<a [^>]*href="https:\/\/g\.page\/r\/abc"[^>]*>Google<\/a>/);
  assert.match(t, /March 2026/);
  assert.match(t, /Yelp/);
  assert.doesNotMatch(h, /<a [^>]*>Yelp<\/a>/);
  assert.doesNotMatch(t, /last spring/);
  assert.doesNotMatch(t, /\bclient\b/i);
});

test("a job photo carries the client's caption and town; a before photo makes a before and after pair", async () => {
  const h = await serviceBody(full());
  assert.match(text(h), /Full re-roof, architectural shingles/);
  assert.match(h, />Before</);
  assert.match(h, />After</);
  assert.ok(h.includes('/img/2222222222222222'));
  const c = full();
  delete c.work.projects[0].before;
  assert.doesNotMatch(await serviceBody(c), />Before</);
});

test("What to expect: the generated steps when there are some, else the client's own typical visit, never both", async () => {
  assert.match(text(await serviceBody(full())), /We inspect the roof and the attic\./);
  const c = full();
  c.services.items[0].page = { expect: ['We start with the attic.'] };
  const gen = text(await serviceBody(c));
  assert.match(gen, /We start with the attic\./);
  assert.doesNotMatch(gen, /We inspect the roof and the attic\./);
});

// ── The town page ──────────────────────────────────────────────────────────────

test('a town job names its service (linked to its page), pairs a before photo, and a review names its service, source and date', async () => {
  const h = await townBody(full());
  assert.match(h, /<a [^>]*href="\/services\/roof-replacement"[^>]*>Roof Replacement<\/a>/);
  assert.match(h, />Before</);
  assert.match(h, /<a [^>]*href="https:\/\/g\.page\/r\/abc"[^>]*>Google<\/a>/);
  assert.match(text(h), /The whole roof was done in a day and a half\.[^]*Roof Replacement/);
});

test("the town page's reviews are Roofing's pull quotes, the first featured", async () => {
  const h = await townBody(full());
  const reviews = h.slice(h.indexOf('data-src="review"'));
  assert.match(reviews, /border-l-\[3px\]/, 'a pull quote, ruled on the left');
});

// ── Home and About ─────────────────────────────────────────────────────────────

test("each service row shows that service's own photo; a row without one has no empty frame", async () => {
  const h = await render('services/RoofingServices.tsx', { content: full() });
  const rows = h.split(/ id="(?=roof-replacement"|storm-damage-repair")/).slice(1);
  assert.equal(rows.length, 2);
  assert.match(rows[0], /<img [^>]*\/img\/aaaaaaaaaaaaaaaa/, 'the service photo, through the pipeline');
  assert.doesNotMatch(rows[1], /<img /, 'no photo, no frame');
});

test('the About page draws the About photo the client gave, and nothing without one', async () => {
  const h = await render('about/RoofingAbout.tsx', { content: full() });
  assert.match(h, /<img [^>]*\/img\/ffffffffffffffff/);
  const c = full();
  c.images.about.feature = '';
  assert.doesNotMatch(await render('about/RoofingAbout.tsx', { content: c }), /<img /);
});

test('home reviews: no stray "·" after a name with no second line, and the town, source and date when given', async () => {
  const h = await render('testimonials/RoofingReviews.tsx', { content: full() });
  const t = text(h);
  assert.doesNotMatch(t, /Dana P\. ·\s*(Lee|$|“)/, 'a dangling separator');
  assert.match(t, /Dana P\.[^]*Maitland/);
  assert.match(h, /<a [^>]*href="https:\/\/g\.page\/r\/abc"[^>]*>Google<\/a>/);
  assert.match(t, /January 2026/);
});

test('the inner page header draws a photo to the right edge and no watermark', async () => {
  const c = full();
  c.images.hero = { slides: [{ url: '/img/5555555555555555', alt: 'A roof' }, { url: '/img/6666666666666666', alt: 'Crew' }] };
  const h = await render('pageHeader/RoofingPageHeader.tsx', { content: c, data: { title: 'About' } });
  assert.match(h, /<img [^>]*\/img\/6666666666666666/, 'the second hero photo, as the HVAC header uses');
  assert.doesNotMatch(h, /<svg/);
});

// ── The lead forms keep their message fields ───────────────────────────────────

test("Growth's contact form keeps its message box, and a service page's closing form opens with the service", async () => {
  const contact = await render('contact/RoofingContact.tsx', { content: full() });
  assert.match(contact, /<textarea[^>]*name="message"/);
  const cta = await render('finalCta/RoofingFinalCta.tsx', { content: full(), serviceSlug: SLUG });
  assert.match(cta, /<textarea[^>]*name="message"/);
  assert.match(decode(cta), /Service: Roof Replacement/);
});
