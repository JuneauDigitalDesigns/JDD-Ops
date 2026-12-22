// Garden (Lawn), Split panel (Plumbing) and Glass (Detail) on the business's own proof: the canvases
// "Garden / Split panel / Glass template mockup: built on the business's own proof" (2026-12-20). Xander
// asked for all three in one PR for him to review, each "different in their own way, but have the same
// changes", and, as for Ledger and Estimate, restyled in place, never a one-for-one overwrite ("I want to
// be sure that we don't just one-for-one to the mockup overwrite and undo a whole bunch of features").
//
// So this file holds:
//   - the KEEP LIST: every feature each template had before still renders;
//   - the new owner and recent-jobs blocks, the town links, and the shared style rules;
//   - the variation: the five Standards place the owner and the jobs differently and keep their own corners.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { presetFor } from '../src/lib/verticals.ts';
import { applyVerticalTemplate } from '../src/app/c/[slug]/build/vertical-templates.tsx';

globalThis.React = React;

const CATALOG = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/components/catalog');
const src = (rel) => readFileSync(path.join(CATALOG, rel), 'utf8');
// Code only: the header comments still describe the history in words.
const code = (rel) => src(rel).replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');

async function render(rel, content, props = {}) {
  const mod = await import(`../src/components/catalog/${rel}`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, { content, ...props }));
}
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/\s+/g, ' ');

function site(trade, patch = {}) {
  const c = structuredClone(presetFor(trade));
  c._meta = { ...c._meta, selectedPlan: 'growth' };
  return Object.assign(c, patch);
}

/** Each template: its trade, its component prefix, and the corner shapes it keeps. */
const STANDARDS = [
  { name: 'Garden', trade: 'lawn-care', P: 'Lawn', ownerShape: /rounded-full/, jobShape: /rounded-\[22px\]/ },
  { name: 'Split panel', trade: 'plumbing', P: 'Plumbing', ownerShape: /rounded-\[12px\]/, jobShape: /rounded-\[12px\]/ },
  { name: 'Glass', trade: 'car-detailing', P: 'Detail', ownerShape: /rounded-\[8px\]/, jobShape: /rounded-\[8px\]/ },
];
const ORDER = {
  Garden: ['LawnHero', 'LawnJobs', 'LawnStats', 'LawnServices', 'LawnOwner', 'LawnTrust', 'LawnReviews', 'LawnFaq', 'LawnFinalCta'],
  'Split panel': ['PlumbingHero', 'PlumbingOwner', 'PlumbingStats', 'PlumbingServices', 'PlumbingJobs', 'PlumbingTrust', 'PlumbingReviews', 'PlumbingFaq', 'PlumbingFinalCta'],
  Glass: ['DetailHero', 'DetailJobs', 'DetailStats', 'DetailServices', 'DetailTrust', 'DetailReviews', 'DetailOwner', 'DetailFaq', 'DetailFinalCta'],
};

// ── The keep list, shared ────────────────────────────────────────────────────

for (const { name, trade, P } of STANDARDS) {
  test(`${name} keep: the footer still has the review link, the agency credit, the privacy page and the client details`, async () => {
    const c = site(trade);
    c.extensions = { ...c.extensions, profiles: [{ kind: 'facebook', url: 'https://facebook.com/example' }], hours: { 'Mon-Fri': '7am-6pm' }, trustBadges: ['Locally owned since 2011'] };
    c.brand = { ...c.brand, license: 'CCC1234567' };
    const t = text(await render(`footer/${P}Footer.tsx`, c));
    for (const want of ['Privacy Policy', 'Leave a review', 'Created by', 'Juneau Digital Designs', 'All rights reserved', 'Find us on', c.brand.phone, '7am-6pm', 'Locally owned since 2011', 'CCC1234567']) {
      assert.ok(t.includes(want), `${name} footer lost: ${want}`);
    }
    const web = site(trade);
    web._meta = { ...web._meta, selectedPlan: 'website' };
    assert.ok(!text(await render(`footer/${P}Footer.tsx`, web)).includes('Leave a review'), `${name}: Leave a review is Pro and above`);
  });

  test(`${name} keep: the hero keeps its call link (Garden's never had one) and reassurances; the closing keeps its form`, async () => {
    const c = site(trade);
    const h = await render(`hero/${P}Hero.tsx`, c);
    if (P !== 'Lawn') assert.match(h, new RegExp(`href="${c.brand.phoneHref.replace(/\+/g, '\\+')}"`), `${name}: the call link`);
    for (const f of c.hero.frictionReducers) assert.ok(text(h).includes(f), `${name} reassurance: ${f}`);
    assert.match(h, /<form\b/, `${name}: the hero lead form`);
    const cta = await render(`finalCta/${P}FinalCta.tsx`, c);
    assert.match(cta, /<form\b/, `${name}: the closing form`);
    for (const f of c.finalCta.frictionReducers) assert.ok(text(cta).includes(f), `${name} closing reassurance: ${f}`);
  });

  test(`${name} keep: home services cap with "See all", each with its photo and Details to its page`, async () => {
    const c = site(trade);
    const items = Array.from({ length: 12 }, (_, i) => ({ n: String(i + 1), t: `Service ${i + 1}`, d: 'What it is.', tag: 'Same week', slug: `service-${i + 1}`, image: { url: `https://cdn.example/s${i + 1}.jpg`, alt: '' } }));
    c.services = { ...c.services, items };
    c.servicePages = items.map((s) => s.slug);
    c.nav = [{ label: 'Home', href: '/' }, { label: 'Services', href: '/services' }];
    const h = await render(`services/${P}Services.tsx`, c, { home: true });
    const t = text(h);
    assert.ok(t.includes('Service 1') && !t.includes('Service 12'), `${name}: capped on the home page`);
    assert.ok(/See all 12 services/.test(t), `${name}: See all`);
    assert.match(h, /href="\/services\/service-1"/, `${name}: linked to its page`);
    assert.ok(t.includes('Details') && t.includes('Same week'), `${name}: Details and the tag`);
    assert.match(h, /s1\.jpg/, `${name}: the service photo`);
    assert.match(h, /id="service-1"/, `${name}: stable anchor`);
  });

  test(`${name} keep: reviews keep the pager, the rating and the link to every review`, async () => {
    const c = site(trade);
    c.testimonials = { ...c.testimonials, items: Array.from({ length: 12 }, (_, i) => ({ q: `Quote ${i + 1}`, a: `Name ${i + 1}`, r: '', stars: 5, source: 'google', sourceUrl: '' })) };
    c.extensions = { ...c.extensions, reviewBadge: { rating: 4.9, count: 14, url: 'https://www.google.com/maps/place/example' } };
    const h = await render(`testimonials/${P}Reviews.tsx`, c);
    const t = text(h);
    assert.ok(t.includes('See all reviews on Google'), `${name}: the link to every review`);
    assert.ok(t.includes('4.9') && /14\+ verified reviews/.test(t), `${name}: the rating and count`);
    assert.match(h, /aria-label="[^"]*(Next|next)/, `${name}: the pager`);
    assert.doesNotMatch(h, /&ldquo;|“/, `${name}: no decorative quote mark`);
  });

  test(`${name} keep: the FAQ opens the first question and works without script`, async () => {
    assert.match(await render(`faq/${P}Faq.tsx`, site(trade)), /<details[^>]*open=""/);
  });

  test(`${name}: coverage links a town with its own page and leaves the rest as text`, async () => {
    const c = site(trade);
    c.extensions = { ...c.extensions, serviceArea: ['Orlando', 'Winter Park'] };
    c.areaPages = [{ town: 'Winter Park', slug: 'winter-park', spokes: [] }];
    const h = await render(`trust/${P}Trust.tsx`, c);
    assert.match(h, /href="\/areas\/winter-park"/);
    assert.doesNotMatch(h, /href="\/areas\/orlando"/);
    assert.ok(text(h).includes(c.brand.phone), `${name}: the phone`);
    assert.match(h, /id="areas"/, `${name}: the anchor`);
  });
}

// ── The keep list, each template's own features ──────────────────────────────

test('Garden keep: the plan picker, "See my price", the plan in the message; the offer ribbon only when the client gave one', async () => {
  const c = site('lawn-care');
  const h = text(await render('hero/LawnHero.tsx', c));
  assert.ok(h.includes('How often?') && h.includes('See my price'), 'the plan picker');
  assert.ok(/Plan: /.test(h), 'the plan chip on the form');
  c.extensions = { ...c.extensions, offerBadge: 'First mow free' };
  assert.ok(text(await render('finalCta/LawnFinalCta.tsx', c)).includes('First mow free'));
  c.extensions = { ...c.extensions, offerBadge: '' };
  assert.ok(!text(await render('finalCta/LawnFinalCta.tsx', c)).includes('First mow free'));
});

test('Garden keep: the approved coverage headings', async () => {
  const c = site('lawn-care');
  c.extensions = { ...c.extensions, serviceArea: ['Orlando'] };
  assert.ok(text(await render('trust/LawnTrust.tsx', c)).includes('Neighborhoods we mow every week.'));
});

test('Split panel keep: "What\'s going on?", "Get a callback now" and "Or call" in the hero card', async () => {
  const t = text(await render('hero/PlumbingHero.tsx', site('plumbing')));
  for (const w of ["What's going on?", 'Get a callback now', 'Or call']) assert.ok(t.includes(w), w);
});

test('Split panel keep: the 24/7 heading only when the hours say so, else "Areas we serve", and the approved line', async () => {
  const c = site('plumbing');
  c.extensions = { ...c.extensions, serviceArea: ['Orlando'], hours: { all: '24/7' } };
  const all = text(await render('trust/PlumbingTrust.tsx', c));
  assert.ok(all.includes('Someone answers, every hour of') && all.includes('24/7'));
  c.extensions = { ...c.extensions, hours: { 'Mon-Fri': '7am-6pm' } };
  const day = text(await render('trust/PlumbingTrust.tsx', c));
  assert.ok(day.includes('Areas we serve') && !day.includes('24/7'));
  assert.ok(day.includes("Not on the list? Call. We'll tell you straight whether we can get to you."));
});

test('Glass keep: "See packages" still routes to the services page (the D16 exception)', async () => {
  const h = await render('hero/DetailHero.tsx', site('car-detailing'));
  assert.match(h, /<a[^>]*href="\/services"[^>]*>\s*See packages\s*<\/a>/);
});

test('Glass keep: the radius heading when the client gave a radius, the plain one when not', async () => {
  const c = site('car-detailing');
  c.extensions = { ...c.extensions, serviceArea: ['Orlando'], serviceRadiusMiles: '25' };
  assert.ok(text(await render('trust/DetailTrust.tsx', c)).includes('25 miles out from the studio.'));
  c.extensions = { ...c.extensions, serviceRadiusMiles: '' };
  assert.ok(text(await render('trust/DetailTrust.tsx', c)).includes('Serving the whole area, studio or mobile.'));
});

// ── New: the owner and recent jobs ───────────────────────────────────────────

for (const { name, trade, P, ownerShape, jobShape } of STANDARDS) {
  test(`${name} owner: named with their photo, the client story, the About link; nothing with neither name nor photo`, async () => {
    const c = site(trade);
    c.extensions = { ...c.extensions, ownerName: 'Marcus Bell' };
    c.images = { ...c.images, owner: { portrait: 'https://cdn.example/marcus.jpg' } };
    c.about = { ...c.about, story: ['', 'Started in 2011 with one truck.'] };
    c.nav = [{ label: 'Home', href: '/' }, { label: 'About us', href: '/about' }];
    const h = await render(`about/${P}Owner.tsx`, c);
    assert.match(h, /alt="Marcus Bell"/);
    assert.ok(text(h).includes('Marcus Bell · Owner'));
    assert.ok(text(h).includes('Started in 2011 with one truck.'), 'the first story paragraph with words');
    assert.match(h, /<a[^>]*href="\/about"[^>]*>About us<\/a>/, 'the menu’s own label');
    assert.match(h, /id="owner"/);
    assert.match(code(`about/${P}Owner.tsx`), ownerShape, `${name}: its own photo shape`);

    const none = site(trade);
    none.extensions = { ...none.extensions, ownerName: '' };
    none.images = { ...none.images, owner: { portrait: '' }, crew: { photo: '' } };
    assert.equal(await render(`about/${P}Owner.tsx`, none), '');
  });

  test(`${name} owner: a face only with its name, the crew photo without one, never stock`, async () => {
    const named = site(trade);
    named.extensions = { ...named.extensions, ownerName: 'Marcus Bell' };
    named.images = { ...named.images, owner: { portrait: '' }, crew: { photo: '' }, about: { feature: 'https://images.unsplash.com/stock.jpg' } };
    const h = await render(`about/${P}Owner.tsx`, named);
    assert.doesNotMatch(h, /<img/, 'the About photo (stock on a demo site) is never used here');
    assert.ok(text(h).includes('Marcus Bell · Owner'));

    const faceless = site(trade);
    faceless.extensions = { ...faceless.extensions, ownerName: '' };
    faceless.images = { ...faceless.images, owner: { portrait: 'https://cdn.example/face.jpg' }, crew: { photo: 'https://cdn.example/truck.jpg' } };
    const f = await render(`about/${P}Owner.tsx`, faceless);
    assert.match(f, /truck\.jpg/, 'the crew photo');
    assert.doesNotMatch(f, /face\.jpg/, 'a face is drawn only with its name');
  });

  test(`${name} jobs: up to three of the client’s photos, town and year, then what was done; a before makes a pair`, async () => {
    const c = site(trade);
    c.work = { ...c.work, hidden: false, title: 'Jobs from around Orlando', projects: [
      { t: 'Replacement', loc: '', yr: '2025', scope: '', size: '', caption: 'New system', town: 'Winter Park', image: { url: 'https://cdn.example/j1.jpg', alt: '' } },
      { t: 'No photo', loc: 'Orlando', yr: '2024', scope: '', size: '', caption: 'Skipped', image: null },
      { t: 'Repair', loc: 'Sanford', yr: null, scope: '', size: '', caption: '', image: { url: 'https://cdn.example/j2.jpg', alt: '' }, before: { url: 'https://cdn.example/j2b.jpg', alt: '' } },
      { t: 'Three', loc: 'Oviedo', yr: '2023', scope: '', size: '', caption: 'Third', image: { url: 'https://cdn.example/j3.jpg', alt: '' } },
      { t: 'Four', loc: 'Apopka', yr: '2023', scope: '', size: '', caption: 'Fourth', image: { url: 'https://cdn.example/j4.jpg', alt: '' } },
    ] };
    const h = await render(`work/${P}Jobs.tsx`, c);
    const t = text(h);
    assert.ok(t.includes('Jobs from around Orlando'), 'the client’s heading');
    assert.ok(t.includes('Winter Park · 2025') && t.includes('New system'));
    assert.ok(t.includes('Sanford') && t.includes('Repair'), 'the title when there is no caption');
    assert.ok(!t.includes('Skipped'), 'a job with no photo is left out');
    assert.ok(t.includes('Before') && t.includes('After') && /j2b\.jpg/.test(h), 'a before photo makes a pair');
    assert.ok(!t.includes('Fourth'), 'three at most');
    assert.match(h, /id="work"/);
    assert.match(code(`work/${P}Jobs.tsx`), jobShape, `${name}: its own photo corners`);
    c.work.hidden = true;
    assert.equal(await render(`work/${P}Jobs.tsx`, c), '');
  });
}

// ── The variation: same changes, different templates ─────────────────────────

test('each template places its own proof where its canvas drew it', () => {
  for (const { name, trade } of STANDARDS) {
    const home = applyVerticalTemplate(trade).pages.find((p) => p.route === '');
    assert.deepEqual(home.sections.map((s) => s.name), ORDER[name], name);
  }
});

test('the five Standards do not share one layout: owner and jobs sit in a different place on each', () => {
  const where = (trade, re) => applyVerticalTemplate(trade).pages.find((p) => p.route === '').sections.findIndex((s) => re.test(s.name));
  const shapes = ['hvac', 'roofing', 'lawn-care', 'plumbing', 'car-detailing'].map((t) => {
    const owner = where(t, /Owner$/);
    const jobs = where(t, /Jobs$/);
    assert.ok(owner > 0 && jobs > 0, `${t}: both blocks are on the home page`);
    return `${owner}:${jobs}`;
  });
  // Ledger and Estimate share "owner, then jobs, after the numbers" (approved one at a time); the
  // three here each take a place of their own.
  assert.equal(new Set(shapes.slice(2)).size, 3, `Garden, Split panel and Glass differ: ${shapes.join(' ')}`);
  for (const s of shapes.slice(2)) assert.ok(!shapes.slice(0, 2).includes(s), `${s} copies Ledger or Estimate`);
});

// ── The shared style ─────────────────────────────────────────────────────────

const HOME = (P) => [`nav/${P}Nav.tsx`, `hero/${P}Hero.tsx`, `stats/${P}Stats.tsx`, `about/${P}Owner.tsx`, `work/${P}Jobs.tsx`, `services/${P}Services.tsx`, `trust/${P}Trust.tsx`, `faq/${P}Faq.tsx`, `testimonials/${P}Reviews.tsx`, `finalCta/${P}FinalCta.tsx`, `footer/${P}Footer.tsx`];

test('style: no section labels, accent ticks, shadows, hover lift, staggered arrival or forced capitals', () => {
  for (const { name, P } of STANDARDS) {
    for (const f of HOME(P)) {
      const s = code(f);
      assert.doesNotMatch(s, /\.eyebrow\b/, `${name} ${f}: a section label`);
      assert.doesNotMatch(s, /h-\[2px\] w-\[22px\]|h-\[3px\] w-7|accent-bar|w-\[72px\] bg-accent|border-l-accent/, `${name} ${f}: an accent tick or bar`);
      assert.doesNotMatch(s, /shadow-brand|boxShadow|shadow-\[/, `${name} ${f}: a shadow`);
      assert.doesNotMatch(s, /hover-lift|hover:-translate-y|active:scale/, `${name} ${f}: a hover lift`);
      assert.doesNotMatch(s, /rv-stagger/, `${name} ${f}: a staggered arrival`);
      assert.doesNotMatch(s, /(?<!first-letter:)\buppercase\b/, `${name} ${f}: forced capitals`); // a capital first letter is a sentence
    }
  }
});

test('style: headlines in one colour; numbers and scores in ink; no decorative icons, the call buttons keep the phone', () => {
  for (const { name, P } of STANDARDS) {
    for (const f of [`hero/${P}Hero.tsx`, `finalCta/${P}FinalCta.tsx`]) {
      assert.doesNotMatch(code(f), /headlineEmphasis|emphasis=/, `${name} ${f}: an accent phrase in the headline`);
    }
    assert.doesNotMatch(code(`stats/${P}Stats.tsx`), /text-accent\b/, `${name}: numerals in the accent`);
    for (const f of [`hero/${P}Hero.tsx`, `services/${P}Services.tsx`, `trust/${P}Trust.tsx`, `finalCta/${P}FinalCta.tsx`]) {
      assert.doesNotMatch(code(f), /<(Check|CheckCircle|ArrowRight|MapPin)\b/, `${name} ${f}: a decorative icon`);
    }
    assert.doesNotMatch(code(`trust/${P}Trust.tsx`), /<Phone\b/, `${name}: the coverage phone is a plain link`);
    assert.doesNotMatch(code(`footer/${P}Footer.tsx`), /<(Phone|EnvelopeSimple|Clock)\b/, `${name}: footer contact icons`);
    assert.match(code(`nav/${P}Nav.tsx`), /<Phone\b/, `${name}: the nav call button keeps its phone icon`);
  }
  assert.match(code('hero/DetailHero.tsx'), /<Phone\b/, 'Glass: the hero call button keeps its phone icon');
});

test('style: no icon badge on a service photo; the icon stays on a card without one', () => {
  for (const { name, P } of STANDARDS) {
    const s = code(`services/${P}Services.tsx`);
    assert.match(s, /!photo/, `${name}: the icon only when there is no photo`);
    assert.doesNotMatch(s, /top-\[-28px\]|bottom-\[-26px\]/, `${name}: a badge overlapping the photo`);
  }
});
