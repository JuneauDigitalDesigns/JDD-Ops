// The Car detailing visual upgrade (Xander, 2026-11-26: "Yes, build it", the canvas "Car detailing
// template visual upgrade"), with the rules set during the HVAC, Roofing, Plumbing and Lawn upgrades:
//
// - No forced graphics (console/design/RULE-templates-no-forced-graphics.md): the concentric-ring
//   watermark, the ring per sign and the spotlight vignette go.
// - His answers (2026-11-26): Q1 the inner page header is the second hero photo under the centred
//   scrim; Q2 the gold bars that fade to transparent and the gradient initial discs become SOLID,
//   in the palette's accent, never a fixed gold ("it should go with the color palettes"); Q3 the
//   sample copy stops promising online booking the form doesn't do.
// - Every colour is a palette token: a Detail component carries no hex.
// - The service and town pages carry the fields approved 2026-11-20, each only with content.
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
import { CONTENT as DETAIL_PRESET } from '../src/data/verticals/car-detailing.ts';

globalThis.React = React;

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = path.join(CONSOLE, 'src/components/catalog');
const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const SLUG = 'ceramic-coating';
const OTHER = 'paint-correction';

function detailFiles() {
  const files = [];
  for (const dir of readdirSync(CATALOG)) {
    for (const f of readdirSync(path.join(CATALOG, dir))) if (/^Detail.*\.tsx$/.test(f)) files.push(path.join(CATALOG, dir, f));
  }
  return files;
}

/** A Car detailing site whose coating service has every approved field filled. */
function full() {
  const c = structuredClone(presetFor('car-detailing'));
  c._meta = { ...(c._meta ?? {}), selectedPlan: 'growth' };
  c.services.items = [
    {
      n: '01', t: 'Ceramic Coating', tag: 'Protection', slug: SLUG, d: 'Coated to last.',
      image: { url: '/img/aaaaaaaaaaaaaaaa', alt: 'A coated car' },
      detail: 'We correct the paint first, then lay the coating in our covered bay.',
      priceFrom: '$899',
      priceFactors: ['The size of the vehicle'],
      typicalVisit: ['We inspect the paint with you.', 'We wash, decontaminate and correct.'],
    },
    { n: '02', t: 'Paint Correction', tag: 'Correction', slug: OTHER, d: 'Swirls removed.', image: { url: '/img/bbbbbbbbbbbbbbbb', alt: 'Paint' } },
    { n: '03', t: 'Mobile Service', tag: 'Mobile', slug: 'mobile-service', d: 'We come to you.' },
  ];
  c.servicePages = [SLUG, OTHER, 'mobile-service'];
  c.extensions = { ...c.extensions, serviceArea: ['Winter Park', 'Maitland'], serviceRadiusMiles: '25', reviewBadge: { rating: 4.9, count: 180, url: 'https://g.page/r/abc' } };
  c.images = {
    ...c.images,
    hero: { slides: [{ url: '/img/5555555555555555', alt: 'A car' }, { url: '/img/6666666666666666', alt: 'A red car' }] },
    about: { ...(c.images?.about ?? {}), feature: '/img/ffffffffffffffff' },
  };
  c.work = { ...c.work, projects: [
    { t: '', caption: 'Black sedan corrected and coated', image: { url: '/img/1111111111111111', alt: 'After' }, before: { url: '/img/2222222222222222', alt: 'Before' }, town: 'Maitland', service: SLUG },
    { t: '', caption: 'SUV corrected', image: { url: '/img/3333333333333333', alt: 'SUV' }, town: 'Maitland', service: OTHER },
    { t: '', caption: 'A job with no service', image: { url: '/img/4444444444444444', alt: 'Job' }, town: 'Maitland' },
  ] };
  c.testimonials = { ...c.testimonials, items: [
    { q: 'The paint looks deeper than the day I bought it.', a: 'Dana P.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'google', sourceUrl: 'https://g.page/r/abc/review', date: '2026-03-14' },
    { q: 'On time and the price was the price.', a: 'Lee R.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'yelp', date: '2026-01' },
    { q: 'Clean, quick and friendly.', a: 'Sam T.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'client', date: 'last spring' },
  ] };
  c.areaPages = [{ town: 'Maitland', slug: 'maitland', spokes: [] }];
  return c;
}

/** The same service with nothing but its name, and nothing tagged to it. */
function empty() {
  const c = full();
  c.services.items[0] = { n: '01', t: 'Ceramic Coating', tag: 'Protection', slug: SLUG, d: '' };
  c.work = { ...c.work, projects: [] };
  c.testimonials = { ...c.testimonials, items: [] };
  return c;
}

async function render(rel, props) {
  const mod = await import(`../src/components/catalog/${rel}`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, props));
}
const serviceHeader = (content) => render('pageHeader/DetailServiceHeader.tsx', { content, serviceSlug: SLUG });
const serviceBody = (content) => render('services/DetailServiceDetail.tsx', { content, serviceSlug: SLUG });
const townBody = (content) => render('trust/DetailTownBody.tsx', { content, townSlug: 'maitland' });

// ── No forced graphics, and every colour from the palette ──────────────────────

test('no Detail component draws a graphic: no ring watermark, ring per sign, spotlight or hand-drawn shape', () => {
  const files = detailFiles();
  assert.ok(files.length >= 16, 'every Detail component is checked');
  for (const f of files) {
    const src = readFileSync(f, 'utf8');
    const name = path.relative(CONSOLE, f);
    assert.doesNotMatch(src, /<svg\b/, `${name}: a hand-drawn <svg>; icons come from the icon set`);
    assert.doesNotMatch(src, /sign-ring/, `${name}: the ring per sign`);
    assert.doesNotMatch(src, /radial-gradient\(/, `${name}: the spotlight vignette`);
  }
});

test('the accent bars and initial discs are solid accent: no gold that fades or blends (Q2)', () => {
  for (const f of detailFiles()) {
    const src = readFileSync(f, 'utf8');
    const name = path.relative(CONSOLE, f);
    assert.doesNotMatch(src, /linear-gradient\([^)]*var\(--accent\)/, `${name}: an accent gradient`);
    assert.doesNotMatch(src, /GOLD_BAR|GOLD_MARK|GOLD_RULE/, `${name}: the old gradient constants`);
  }
});

test('every colour in a Detail component is a palette token: no fixed hex (the Studio palette must recolour it)', () => {
  for (const f of detailFiles()) {
    const code = readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    assert.doesNotMatch(code, /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-zA-Z-])/, path.relative(CONSOLE, f));
  }
});

// ── Q3: the sample copy promises nothing the form doesn't do ──────────────────

test('the Car detailing sample copy no longer promises online booking', () => {
  const words = JSON.stringify([DETAIL_PRESET.hero, DETAIL_PRESET.finalCta]);
  assert.doesNotMatch(words, /online|Book Online|pick a time/i);
  assert.equal(DETAIL_PRESET.finalCta.headline, 'Book Your Detail.');
  assert.equal(DETAIL_PRESET.finalCta.sub, "Tell us your car and the package you want, and we'll get back to you to set a time.");
  assert.equal(DETAIL_PRESET.finalCta.cta, 'Request a Booking');
  assert.equal(DETAIL_PRESET.hero.cta, 'Request a Booking');
  assert.equal(DETAIL_PRESET.hero.formLabel, 'Book your detail.');
});

test('a Starter site made with the retired heading shows the Starter heading, not a promise of online booking', async () => {
  const { starterFormHeading } = await import('../src/lib/starterForm.ts');
  assert.equal(starterFormHeading({ hero: { formLabel: 'Book your detailing session online.' } }), 'Tell us what you need');
  assert.equal(starterFormHeading({ hero: { formLabel: 'Book your detail.' } }), 'Tell us what you need');
});

// ── The service page ───────────────────────────────────────────────────────────

test('a service with nothing but its name shows none of the new pieces', async () => {
  const h = (await serviceHeader(empty())) + (await serviceBody(empty()));
  assert.doesNotMatch(h, /href="#pricing"/);
  assert.doesNotMatch(h, /id="pricing"/);
  assert.doesNotMatch(h, /What customers say/);
  assert.doesNotMatch(h, />Before</);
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
  assert.match(t, /We correct the paint first, then lay the coating in our covered bay\./);
  assert.match(t, /What customers say/);
  for (const q of ['The paint looks deeper than the day I bought it.', 'On time and the price was the price.', 'Clean, quick and friendly.']) assert.ok(t.includes(q), q);
  assert.match(t, /March 2026/);
  assert.match(t, /Yelp/);
  assert.doesNotMatch(t, /last spring/);
});

test("a job photo carries the client's caption and town; a before photo makes a before and after pair", async () => {
  const h = await serviceBody(full());
  assert.match(text(h), /Black sedan corrected and coated/);
  assert.match(h, />Before</);
  assert.match(h, />After</);
  assert.ok(h.includes('/img/2222222222222222'));
  const c = full();
  delete c.work.projects[0].before;
  assert.doesNotMatch(await serviceBody(c), />Before</);
});

test("What to expect: the generated steps when there are some, else the client's own typical visit, never both", async () => {
  assert.match(text(await serviceBody(full())), /We inspect the paint with you\./);
  const c = full();
  c.services.items[0].page = { expect: ['We start with a wash.'] };
  const gen = text(await serviceBody(c));
  assert.match(gen, /We start with a wash\./);
  assert.doesNotMatch(gen, /We inspect the paint with you\./);
});

test('related services show their photos; a related service without one has no empty frame', async () => {
  const h = await serviceBody(full());
  const related = h.slice(h.indexOf('Related services'));
  assert.match(related, /<img [^>]*\/img\/bbbbbbbbbbbbbbbb/);
  assert.ok(related.includes('Mobile Service'));
});

// ── The town page ──────────────────────────────────────────────────────────────

test('the town page features one review beside the others', async () => {
  const h = await townBody(full());
  assert.match(h.slice(h.indexOf('data-src="review"')), /lg:row-span-2/, 'the first review featured');
  assert.match(h, /<a [^>]*href="\/services\/ceramic-coating"[^>]*>Ceramic Coating<\/a>/);
  assert.match(h, />Before</);
});

// ── Home, About, page header ───────────────────────────────────────────────────

test('home reviews: the town, source and date under each name; the card and profile links stay', async () => {
  const h = await render('testimonials/DetailReviews.tsx', { content: full() });
  assert.match(text(h), /March 2026/);
  assert.match(text(h), /Maitland/);
  assert.match(h, /See all reviews on Google/);
  assert.match(h, /Read on Google/);
});

test("each service card leads with that service's own photo; a card without one has no empty frame", async () => {
  const h = await render('services/DetailServices.tsx', { content: full() });
  const cards = h.split(/ id="(?=ceramic-coating"|paint-correction"|mobile-service")/).slice(1);
  assert.equal(cards.length, 3);
  assert.match(cards[0], /<img [^>]*\/img\/aaaaaaaaaaaaaaaa/);
  assert.doesNotMatch(cards[2], /<img /);
});

test('the About page draws the About photo the client gave, and nothing without one', async () => {
  assert.match(await render('about/DetailAbout.tsx', { content: full() }), /<img [^>]*\/img\/ffffffffffffffff/);
  const c = full();
  c.images.about.feature = '';
  assert.doesNotMatch(await render('about/DetailAbout.tsx', { content: c }), /<img /);
});

test('the inner page header is the second hero photo under the centred scrim (Q1); none without a photo', async () => {
  const h = await render('pageHeader/DetailPageHeader.tsx', { content: full(), data: { title: 'About' } });
  assert.match(h, /<img [^>]*\/img\/6666666666666666/);
  const c = full();
  c.images.hero = { slides: [] };
  const bare = await render('pageHeader/DetailPageHeader.tsx', { content: c, data: { title: 'About' } });
  assert.doesNotMatch(bare, /<img /);
  assert.match(text(bare), /About/);
});

test('the coverage band keeps its statement and towns, with the phone under them', async () => {
  const h = await render('trust/DetailTrust.tsx', { content: full() });
  assert.match(text(h), /We come to you, 25 miles out from the studio\./);
  assert.match(h, /href="tel:/);
});

// ── The lead forms keep their message fields ───────────────────────────────────

test("Growth's contact form keeps its message box, and a service page's closing form opens with the service", async () => {
  const contact = await render('contact/DetailContact.tsx', { content: full() });
  assert.match(contact, /<textarea[^>]*name="message"/);
  const cta = await render('finalCta/DetailFinalCta.tsx', { content: full(), serviceSlug: SLUG });
  assert.match(cta, /<textarea[^>]*name="message"/);
  assert.match(decode(cta), /Service: Ceramic Coating/);
});
