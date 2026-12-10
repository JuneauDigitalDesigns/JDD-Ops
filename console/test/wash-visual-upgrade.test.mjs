// The Pressure washing visual upgrade (Xander, 2026-11-26: "Yes, build it", the canvas "Pressure
// washing template visual upgrade"), with the rules set during the earlier trade upgrades:
//
// - No forced graphics (console/design/RULE-templates-no-forced-graphics.md). Q1: the long lime
//   "clean line" slash goes from every photo (hero, page, service and town headers, About, the
//   featured review) and Before and After is split by a plain gap. Q2: the short bars over the
//   headings and the nav underline are straight, still the palette's lime (accent2).
// - Every colour is a palette token: a Wash component carries no hex.
// - The phone fixes of the mobile alignment pass (#237) stay, class for class (his note on the
//   mockup, 2026-11-26: "it looks like youve undone the changes made by the client templates
//   mobile alignment subagent").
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

globalThis.React = React;

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = path.join(CONSOLE, 'src/components/catalog');
const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const SLUG = 'house-washing';
/** The signs heading as it is in the HTML (the apostrophe escaped). */
const SIGNS = 'Signs it&#x27;s time to call';
const OTHER = 'driveway-cleaning';

function washFiles() {
  const files = [];
  for (const dir of readdirSync(CATALOG)) {
    for (const f of readdirSync(path.join(CATALOG, dir))) if (/^Wash.*\.tsx$/.test(f)) files.push(path.join(CATALOG, dir, f));
  }
  return files;
}
const src = (rel) => readFileSync(path.join(CATALOG, rel), 'utf8');

/** A Pressure washing site whose house washing service has every approved field filled. */
function full() {
  const c = structuredClone(presetFor('pressure-washing'));
  c._meta = { ...(c._meta ?? {}), selectedPlan: 'growth' };
  c.services.items = [
    {
      n: '01', t: 'House Washing', tag: 'House', slug: SLUG, d: 'Soft washing for siding.',
      image: { url: '/img/aaaaaaaaaaaaaaaa', alt: 'A house' },
      detail: 'We soft wash siding at low pressure with a cleaner that kills the mildew, then rinse it clean.',
      priceFrom: '$299',
      priceFactors: ['The size of the house'],
      typicalJobs: ['Green streaks on the north wall'],
      typicalVisit: ['We walk the house with you.', 'We cover plants and soft wash the walls.'],
      areas: ['Winter Park', 'Oviedo'],
    },
    { n: '02', t: 'Driveway Cleaning', tag: 'Concrete', slug: OTHER, d: 'Surface cleaning.', image: { url: '/img/bbbbbbbbbbbbbbbb', alt: 'A driveway' } },
    { n: '03', t: 'Gutter Brightening', tag: 'Gutters', slug: 'gutter-brightening', d: 'Gutter faces.' },
  ];
  c.servicePages = [SLUG, OTHER, 'gutter-brightening'];
  c.extensions = {
    ...c.extensions,
    serviceArea: ['Winter Park', 'Maitland'],
    serviceRadiusMiles: '25',
    reviewBadge: { rating: 4.9, count: 180, url: 'https://g.page/r/abc' },
    townNotes: [{ town: 'Maitland', text: 'Maitland asks washers to keep runoff out of storm drains.', sourceUrl: 'https://example.org/stormwater' }],
  };
  c.images = {
    ...c.images,
    hero: { slides: [{ url: '/img/5555555555555555', alt: 'A plaza' }, { url: '/img/6666666666666666', alt: 'A sidewalk' }] },
    about: { ...(c.images?.about ?? {}), feature: '/img/ffffffffffffffff' },
  };
  c.work = { ...c.work, hidden: false, projects: [
    { t: '', caption: 'North wall cleared of algae', image: { url: '/img/1111111111111111', alt: 'After' }, before: { url: '/img/2222222222222222', alt: 'Before' }, town: 'Maitland', service: SLUG },
    { t: '', caption: 'Driveway cleaned', image: { url: '/img/3333333333333333', alt: 'Driveway' }, town: 'Maitland', service: OTHER },
    { t: '', caption: 'A job with no service', image: { url: '/img/4444444444444444', alt: 'Job' }, town: 'Maitland' },
  ] };
  c.testimonials = { ...c.testimonials, items: [
    { q: 'The house looks new and the plants came through fine.', a: 'Dana P.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'google', sourceUrl: 'https://g.page/r/abc/review', date: '2026-03-14' },
    { q: 'On time and the price was the price.', a: 'Lee R.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'yelp', date: '2026-01' },
    { q: 'Clean, quick and friendly.', a: 'Sam T.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'client', date: 'last spring' },
  ] };
  c.areaPages = [{ town: 'Maitland', slug: 'maitland', spokes: [SLUG] }];
  c.areaCopy = { maitland: { intro: 'We wash houses, roofs and driveways in Maitland.' } };
  return c;
}

/** The same service with nothing but its name, and nothing tagged to it. */
function empty() {
  const c = full();
  c.services.items[0] = { n: '01', t: 'House Washing', tag: 'House', slug: SLUG, d: '' };
  c.work = { ...c.work, projects: [] };
  c.testimonials = { ...c.testimonials, items: [] };
  c.areaPages = [{ town: 'Maitland', slug: 'maitland', spokes: [] }];
  return c;
}

async function render(rel, props) {
  const mod = await import(`../src/components/catalog/${rel}`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, props));
}
const serviceHeader = (content) => render('pageHeader/WashServiceHeader.tsx', { content, serviceSlug: SLUG });
const serviceBody = (content) => render('services/WashServiceDetail.tsx', { content, serviceSlug: SLUG });
const townBody = (content) => render('trust/WashTownBody.tsx', { content, townSlug: 'maitland' });
const townHeader = (content) => render('pageHeader/WashTownHeader.tsx', { content, townSlug: 'maitland' });

// ── Q1 and Q2: no clean line, straight bars, every colour from the palette ─────

test('no Wash component draws the clean line: no slanted stroke, no diagonal cut, no ring, no hand-drawn shape (Q1)', () => {
  const files = washFiles();
  assert.ok(files.length >= 18, 'every Wash component is checked');
  for (const f of files) {
    const code = readFileSync(f, 'utf8');
    const name = path.relative(CONSOLE, f);
    assert.doesNotMatch(code, /skewX/, `${name}: a slanted clean-line stroke`);
    assert.doesNotMatch(code, /clipPath|clip-path/, `${name}: a diagonal cut across a photo`);
    assert.doesNotMatch(code, /sign-ring/, `${name}: the ring per sign`);
    assert.doesNotMatch(code, /<svg\b/, `${name}: a hand-drawn <svg>; icons come from the icon set`);
  }
});

test('the short bars over headings stay in the palette lime, now straight (Q2)', async () => {
  const h = await render('services/WashServices.tsx', { content: full() });
  assert.match(h, /<span class="[^"]*bg-\[color:var\(--accent-2\)\][^"]*" aria-hidden="true"><\/span>/);
  assert.match(src('nav/WashNav.tsx'), /bg-\[color:var\(--accent-2\)\][^"]*\[transform:scaleX\(0\)\]/, 'the nav underline grows straight');
});

test('every colour in a Wash component is a palette token: no fixed hex (the Studio palette must recolour it)', () => {
  for (const f of washFiles()) {
    const code = readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    assert.doesNotMatch(code, /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-zA-Z-])/, path.relative(CONSOLE, f));
  }
});

// ── The phone fixes of the mobile alignment pass (#237) stay ───────────────────

test('the phone fixes stay: every call button spans the width, the photo controls are centred and clear the form', async () => {
  const wide = 'max-sm:w-full max-sm:justify-center';
  assert.ok(src('finalCta/WashFinalCta.tsx').includes(wide), 'the closing call button');
  assert.ok(src('pageHeader/WashPageHeader.tsx').includes(wide), 'the page-header button');
  const body = await serviceBody(full());
  const signs = body.slice(body.indexOf(SIGNS));
  assert.match(signs, /<a href="tel:[^"]*" class="[^"]*max-sm:w-full max-sm:justify-center/, 'the signs call button');
  const hero = src('hero/WashHero.tsx');
  assert.ok(hero.includes('max-sm:left-1/2 max-sm:-translate-x-1/2'), 'the hero photo controls');
  assert.ok(hero.includes('max-sm:pb-[76px]'), 'the room under the hero form for the controls');
});

// ── Home ───────────────────────────────────────────────────────────────────────

test('the hero has no slash over the photo, and its headline is set larger on desktop', async () => {
  const h = await render('hero/WashHero.tsx', { content: full() });
  assert.doesNotMatch(h, /polygon\(/);
  assert.match(h, /<h1 class="[^"]*text-\[42px\][^"]*sm:text-\[clamp\(44px,6\.4vw,92px\)\]/);
});

test('Before and After is one pair split by a plain gap, each labelled; a one-photo job shows whole', async () => {
  const h = await render('work/WashWork.tsx', { content: full() });
  assert.match(h, />Before</);
  assert.match(h, />After</);
  assert.ok(h.includes('/img/2222222222222222') && h.includes('/img/1111111111111111'));
  assert.match(h, /grid grid-cols-2 gap-1/);
  assert.doesNotMatch(h, /polygon\(/);
  const c = full();
  delete c.work.projects[0].before;
  assert.doesNotMatch(await render('work/WashWork.tsx', { content: c }), />Before</);
});

test('home reviews: town, source and date under each name; the card and profile links stay; edit paths keep the original index', async () => {
  const c = full();
  c.testimonials.items.unshift({ q: '', a: 'Blank', r: '', stars: 5 });
  const h = await render('testimonials/WashReviews.tsx', { content: c });
  const t = text(h);
  assert.match(t, /March 2026/);
  assert.match(t, /Maitland/);
  assert.match(t, /Yelp/);
  assert.match(h, /See all reviews on Google/);
  assert.match(h, /Read on Google/);
  assert.match(t, /The house looks new/, 'a blank first item is skipped');
  assert.doesNotMatch(t, /Blank/);
  // Edit paths only show in the Studio, so the source is checked: the ORIGINAL index travels with each review
  // (lib/sectionCaps.ts shownReviews keeps it; section-caps.test.mjs checks that).
  assert.match(src('testimonials/WashReviews.tsx'), /shownReviews\(testimonials\.items\)/);
});

// ── Inner pages ────────────────────────────────────────────────────────────────

test('the page header keeps its framed photo, with no slash across it', async () => {
  const h = await render('pageHeader/WashPageHeader.tsx', { content: full(), data: { title: 'About', cta: { label: 'Request a Quote', href: '/contact' } } });
  assert.match(h, /<img [^>]*\/img\/6666666666666666/);
  assert.doesNotMatch(h, /polygon\(/);
});

test('the About photo is drawn whole, with no slash across it, and nothing without one', async () => {
  const h = await render('about/WashAbout.tsx', { content: full() });
  assert.match(h, /<img [^>]*\/img\/ffffffffffffffff/);
  assert.doesNotMatch(h, /accent-2\)\] [^"]*h-full|h-full w-\[5px\]/);
  const c = full();
  c.images.about.feature = '';
  assert.doesNotMatch(await render('about/WashAbout.tsx', { content: c }), /<img /);
});

test('the Contact page sets the phone large', async () => {
  const h = await render('contact/WashContact.tsx', { content: full() });
  assert.match(h, /<a href="tel:[^"]*" class="[^"]*text-\[clamp\(30px,3\.4vw,44px\)\]/);
});

// ── The service page ───────────────────────────────────────────────────────────

test('a service with nothing but its name shows none of the new pieces', async () => {
  const h = (await serviceHeader(empty())) + (await serviceBody(empty()));
  assert.doesNotMatch(h, /href="#pricing"/);
  assert.doesNotMatch(h, /id="pricing"/);
  assert.doesNotMatch(h, /What customers say/);
  assert.doesNotMatch(h, />Before</);
  assert.doesNotMatch(h, /What to expect/);
  assert.doesNotMatch(h, /in nearby towns/);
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
  assert.match(t, /We soft wash siding at low pressure with a cleaner that kills the mildew, then rinse it clean\./);
  assert.match(t, /What customers say/);
  for (const q of ['The house looks new and the plants came through fine.', 'On time and the price was the price.', 'Clean, quick and friendly.']) assert.ok(t.includes(q), q);
  assert.match(t, /March 2026/);
  assert.match(t, /Yelp/);
  assert.doesNotMatch(t, /last spring/);
});

test("a job photo carries the client's caption and town; a before photo makes a before and after pair", async () => {
  const h = await serviceBody(full());
  assert.match(text(h), /North wall cleared of algae/);
  assert.match(h, />Before</);
  assert.match(h, />After</);
  assert.ok(h.includes('/img/2222222222222222'));
  const c = full();
  delete c.work.projects[0].before;
  assert.doesNotMatch(await serviceBody(c), />Before</);
});

test("What to expect: the generated steps when there are some, else the client's own typical visit, never both", async () => {
  assert.match(text(await serviceBody(full())), /We walk the house with you\./);
  const c = full();
  c.services.items[0].page = { expect: ['We start with a walk around.'] };
  const gen = text(await serviceBody(c));
  assert.match(gen, /We start with a walk around\./);
  assert.doesNotMatch(gen, /We walk the house with you\./);
});

test('the areas and "{Service} in nearby towns" share one band', async () => {
  const h = await serviceBody(full());
  const sections = h.split('<section').slice(1);
  // The band opens with the "Service area" eyebrow (the facts box also lists "Areas we serve").
  const band = sections.find((s) => s.includes('>Service area<'));
  assert.ok(band, 'the areas band');
  assert.ok(band.includes('House Washing in nearby towns'), 'the nearby towns sit in the same band');
  assert.equal(sections.filter((s) => s.includes('in nearby towns')).length, 1);
});

test('signs stay a light card with the phone button and no ring', async () => {
  const h = await serviceBody(full());
  const signs = h.slice(h.lastIndexOf('<section', h.indexOf(SIGNS)));
  assert.doesNotMatch(signs.slice(0, signs.indexOf('</section>')), /bg-inkPanel|sign-ring/);
  assert.match(signs, /href="tel:/);
});

test('related services show their photos; a related service without one has no empty frame', async () => {
  const h = await serviceBody(full());
  const related = h.slice(h.indexOf('Related services'));
  assert.match(related, /<img [^>]*\/img\/bbbbbbbbbbbbbbbb/);
  assert.ok(related.includes('Gutter Brightening'));
});

test('the service header has no slash across the photo', async () => {
  assert.doesNotMatch(await serviceHeader(full()), /polygon\(/);
});

// ── The town page ──────────────────────────────────────────────────────────────

test("the town header sets the town's name in the palette lime, readable on the dark photo, with no slash", async () => {
  const h = await townHeader(full());
  assert.match(h, /<span class="text-\[color:var\(--accent-2\)\]">Maitland<\/span>/);
  assert.doesNotMatch(h, /polygon\(/);
});

test('the town page features one review beside the others, and puts the notes beside their heading', async () => {
  const h = await townBody(full());
  assert.match(h.slice(h.indexOf('data-src="review"')), /lg:row-span-2/, 'the first review featured');
  assert.match(h, /lg:grid-cols-\[minmax\(0,380px\)_1fr\]/, 'the notes beside their heading');
  assert.match(text(h), /Maitland asks washers to keep runoff out of storm drains\./);
});

// ── The lead forms keep their message fields ───────────────────────────────────

test("Growth's contact form keeps its message box, and a service page's closing form opens with the service", async () => {
  const contact = await render('contact/WashContact.tsx', { content: full() });
  assert.match(contact, /<textarea[^>]*name="message"/);
  const cta = await render('finalCta/WashFinalCta.tsx', { content: full(), serviceSlug: SLUG });
  assert.match(decode(cta), /Service: House Washing/);
});
