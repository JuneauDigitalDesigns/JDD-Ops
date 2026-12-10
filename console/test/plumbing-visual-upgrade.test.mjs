// The Plumbing visual upgrade (Xander, 2026-11-21: "go ahead and build the plumbing upgrade as
// mocked", the canvas "Plumbing template visual upgrade"), with the rules set during the HVAC and
// Roofing upgrades:
//
// - No forced graphics (console/design/RULE-templates-no-forced-graphics.md): the glow and the
//   gradient wash on the final blue band, and the ring per sign, go. The booking band is flat blue.
// - The service and town pages carry the fields approved 2026-11-20, each only with content.
// - His three answers on the Plumbing plan (2026-11-21, "yes mock it up" with the recommendations):
//   each service card leads with that service's own photo, the round badge on its edge (a card with
//   no photo keeps the badge in the body); the inner page header is Plumbing's navy split panel with
//   a photo on the right; the booking band is flat Plumbing blue.
// - Reviews carry town, source and date (as Roofing); only the featured card keeps the big quote mark.
// - The About photo slot is drawn; the town name reads in the light blue on navy.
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

const SLUG = 'leak-detection-repair';
const OTHER = 'drain-clearing';

/** A Plumbing site whose leak service has every approved field filled. */
function full() {
  const c = structuredClone(presetFor('plumbing'));
  c._meta = { ...(c._meta ?? {}), selectedPlan: 'growth' };
  c.services.items = [
    {
      n: '01', t: 'Leak Detection & Repair', tag: 'Repairs', slug: SLUG, d: 'Find and fix leaks.',
      image: { url: '/img/aaaaaaaaaaaaaaaa', alt: 'A leak repair' },
      detail: 'We find the leak with listening gear before we open a wall.',
      priceFrom: '$189',
      priceFactors: ['Where the leak is'],
      typicalVisit: ['We test the system pressure.', 'We find the leak.'],
    },
    { n: '02', t: 'Drain Clearing', tag: 'Drains', slug: OTHER, d: 'Clogs cleared.' },
  ];
  c.servicePages = [SLUG, OTHER];
  c.extensions = { ...c.extensions, serviceArea: ['Winter Park', 'Maitland'] };
  c.images = { ...c.images, about: { ...(c.images?.about ?? {}), feature: '/img/ffffffffffffffff' } };
  c.work = { ...c.work, projects: [
    { t: '', caption: 'Slab leak found and repaired', image: { url: '/img/1111111111111111', alt: 'After' }, before: { url: '/img/2222222222222222', alt: 'Before' }, town: 'Maitland', service: SLUG },
    { t: '', caption: 'Main line cleared', image: { url: '/img/3333333333333333', alt: 'Drain' }, town: 'Maitland', service: OTHER },
    { t: '', caption: 'A job with no service', image: { url: '/img/4444444444444444', alt: 'Job' }, town: 'Maitland' },
  ] };
  c.testimonials = { ...c.testimonials, items: [
    { q: 'They found the leak in twenty minutes.', a: 'Dana P.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'google', sourceUrl: 'https://g.page/r/abc', date: '2026-03-14' },
    { q: 'On time and the price was the price.', a: 'Lee R.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'yelp', date: '2026-01' },
    { q: 'Clean, quick and friendly.', a: 'Sam T.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'client', date: 'last spring' },
  ] };
  c.areaPages = [{ town: 'Maitland', slug: 'maitland', spokes: [] }];
  return c;
}

/** The same service with nothing but its name, and nothing tagged to it. */
function empty() {
  const c = full();
  c.services.items[0] = { n: '01', t: 'Leak Detection & Repair', tag: 'Repairs', slug: SLUG, d: '' };
  c.work = { ...c.work, projects: [] };
  c.testimonials = { ...c.testimonials, items: [] };
  return c;
}

async function render(rel, props) {
  const mod = await import(`../src/components/catalog/${rel}`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, props));
}
const serviceHeader = (content) => render('pageHeader/PlumbingServiceHeader.tsx', { content, serviceSlug: SLUG });
const serviceBody = (content) => render('services/PlumbingServiceDetail.tsx', { content, serviceSlug: SLUG });
const townBody = (content) => render('trust/PlumbingTownBody.tsx', { content, townSlug: 'maitland' });

// ── No forced graphics ─────────────────────────────────────────────────────────

test('no Plumbing component draws a graphic: no glow, ring or hand-drawn shape', () => {
  const files = [];
  for (const dir of readdirSync(CATALOG)) {
    for (const f of readdirSync(path.join(CATALOG, dir))) if (/^Plumbing.*\.tsx$/.test(f)) files.push(path.join(CATALOG, dir, f));
  }
  assert.ok(files.length >= 16, 'every Plumbing component is checked');
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    const name = path.relative(CONSOLE, f);
    assert.doesNotMatch(src, /<svg\b/, `${name}: a hand-drawn <svg>; icons come from the icon set`);
    assert.doesNotMatch(src, /sign-ring/, `${name}: the ring per sign`);
    assert.doesNotMatch(src, /radial-gradient\(/, `${name}: a background glow`);
  }
});

test('the booking band is flat Plumbing blue: no gradient wash', () => {
  const src = readFileSync(path.join(CATALOG, 'finalCta/PlumbingFinalCta.tsx'), 'utf8');
  assert.doesNotMatch(src, /linear-gradient\(/, 'the diagonal accent-to-navy wash');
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
  assert.match(t, /We find the leak with listening gear before we open a wall\./);
  assert.match(t, /What customers say/);
  for (const q of ['They found the leak in twenty minutes.', 'On time and the price was the price.', 'Clean, quick and friendly.']) assert.ok(t.includes(q), q);
  assert.match(h, /<a [^>]*href="https:\/\/g\.page\/r\/abc"[^>]*>Google<\/a>/);
  assert.match(t, /March 2026/);
  assert.match(t, /Yelp/);
  assert.doesNotMatch(h, /<a [^>]*>Yelp<\/a>/);
  assert.doesNotMatch(t, /last spring/);
  assert.doesNotMatch(t, /\bclient\b/i);
});

test("a job photo carries the client's caption and town; a before photo makes a before and after pair", async () => {
  const h = await serviceBody(full());
  assert.match(text(h), /Slab leak found and repaired/);
  assert.match(h, />Before</);
  assert.match(h, />After</);
  assert.ok(h.includes('/img/2222222222222222'));
  const c = full();
  delete c.work.projects[0].before;
  assert.doesNotMatch(await serviceBody(c), />Before</);
});

test("What to expect: the generated steps when there are some, else the client's own typical visit, never both", async () => {
  assert.match(text(await serviceBody(full())), /We test the system pressure\./);
  const c = full();
  c.services.items[0].page = { expect: ['We start at the meter.'] };
  const gen = text(await serviceBody(c));
  assert.match(gen, /We start at the meter\./);
  assert.doesNotMatch(gen, /We test the system pressure\./);
});

// ── The town page ──────────────────────────────────────────────────────────────

test('a town job names its service (linked to its page), pairs a before photo, and a review names its service, source and date', async () => {
  const h = await townBody(full());
  assert.match(h, /<a [^>]*href="\/services\/leak-detection-repair"[^>]*>Leak Detection &amp; Repair<\/a>/);
  assert.match(h, />Before</);
  assert.match(h, /<a [^>]*href="https:\/\/g\.page\/r\/abc"[^>]*>Google<\/a>/);
});

test('the town page features one review beside the others, and the town name reads in the light blue', async () => {
  const h = await townBody(full());
  assert.match(h.slice(h.indexOf('data-src="review"')), /lg:row-span-2/, 'the first review featured');
  const header = await render('pageHeader/PlumbingTownHeader.tsx', { content: full(), townSlug: 'maitland' });
  assert.match(header, /<span class="[^"]*var\(--accent-2\)[^"]*">Maitland<\/span>/, 'accent2 on navy, not the dim accent');
});

// ── Home and About ─────────────────────────────────────────────────────────────

test("each service card leads with that service's own photo; a card without one has no empty frame", async () => {
  const h = await render('services/PlumbingServices.tsx', { content: full() });
  const cards = h.split(/ id="(?=leak-detection-repair"|drain-clearing")/).slice(1);
  assert.equal(cards.length, 2);
  assert.match(cards[0], /<img [^>]*\/img\/aaaaaaaaaaaaaaaa/);
  assert.doesNotMatch(cards[1], /<img /);
});

test('the About page draws the About photo the client gave, and nothing without one', async () => {
  assert.match(await render('about/PlumbingAbout.tsx', { content: full() }), /<img [^>]*\/img\/ffffffffffffffff/);
  const c = full();
  c.images.about.feature = '';
  assert.doesNotMatch(await render('about/PlumbingAbout.tsx', { content: c }), /<img /);
});

test('home reviews: the town, source and date when given, and the big quote mark on the featured card only', async () => {
  const h = await render('testimonials/PlumbingReviews.tsx', { content: full() });
  assert.match(h, /<a [^>]*href="https:\/\/g\.page\/r\/abc"[^>]*>Google<\/a>/);
  assert.match(text(h), /January 2026/);
  // Since paging (2026-12-09) each review is the featured card in its turn: one mark per review, never
  // one per card beside it.
  const shown = full().testimonials.items.filter((t) => t.q?.trim()).length;
  assert.equal((h.match(/[“”]|&[lr]dquo;/g) ?? []).length, shown, 'one quote mark per featured review');
});

test("the inner page header is the navy split panel with the second hero photo, no watermark", async () => {
  const c = full();
  c.images.hero = { slides: [{ url: '/img/5555555555555555', alt: 'A sink' }, { url: '/img/6666666666666666', alt: 'A plumber' }] };
  const h = await render('pageHeader/PlumbingPageHeader.tsx', { content: c, data: { title: 'About' } });
  assert.match(h, /bg-inkPanel/, 'the navy panel');
  assert.match(h, /<img [^>]*\/img\/6666666666666666/);
});

// ── The lead forms keep their message fields ───────────────────────────────────

test("Growth's contact form keeps its message box, and a service page's closing form opens with the service", async () => {
  const contact = await render('contact/PlumbingContact.tsx', { content: full() });
  assert.match(contact, /<textarea[^>]*name="message"/);
  const cta = await render('finalCta/PlumbingFinalCta.tsx', { content: full(), serviceSlug: SLUG });
  assert.match(cta, /<textarea[^>]*name="message"/);
  assert.match(decode(cta), /Service: Leak Detection & Repair/);
});
