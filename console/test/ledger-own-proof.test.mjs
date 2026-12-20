// Ledger (the HVAC Standard) on the business's own proof: Xander approved the canvas "Ledger template
// mockup: built on the business's own proof" on 2026-12-20 ("Yes, as drawn"), with one condition said
// in so many words: the mockup is a restyle, never a one-for-one overwrite. "Let's make sure we're
// not losing anything in changing the templates, like the way the footers are currently designed and
// what's included, like the leave a review link at the bottom and the created by Juneau Digital
// Designs link."
//
// So this file holds both halves:
//   - the KEEP LIST: every feature Ledger had before the restyle still renders;
//   - the two new home blocks (the owner, recent jobs) and the style rules the mockup set.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { presetFor } from '../src/lib/verticals.ts';

globalThis.React = React;

const CATALOG = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/components/catalog');
const src = (rel) => readFileSync(path.join(CATALOG, rel), 'utf8');

async function render(rel, content, props = {}) {
  const mod = await import(`../src/components/catalog/${rel}`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, { content, ...props }));
}
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

function site(patch = {}) {
  const c = structuredClone(presetFor('hvac'));
  c._meta = { ...c._meta, selectedPlan: 'growth' };
  return Object.assign(c, patch);
}

// ── The keep list ────────────────────────────────────────────────────────────

test('keep: the footer still has the review link, the agency credit, the privacy page and the client details', async () => {
  const c = site();
  c.extensions = { ...c.extensions, profiles: [{ kind: 'facebook', url: 'https://facebook.com/example' }], hours: { 'Mon-Fri': '7am-6pm' }, trustBadges: ['Locally owned since 2011'] };
  c.brand = { ...c.brand, license: 'CAC1234567' };
  const t = text(await render('footer/HvacFooter.tsx', c));
  for (const want of ['Privacy Policy', 'Leave a review', 'Created by', 'Juneau Digital Designs', 'All rights reserved', 'Find us on', 'Services', 'Company', 'Contact', c.brand.phone, '7am-6pm', 'Locally owned since 2011', 'CAC1234567']) {
    assert.ok(t.includes(want), `footer lost: ${want}`);
  }
});

test('keep: Leave a review still follows the plan (Pro and above, never the website plan)', async () => {
  const web = site();
  web._meta = { ...web._meta, selectedPlan: 'website' };
  assert.ok(!text(await render('footer/HvacFooter.tsx', web)).includes('Leave a review'));
});

test('keep: the hero still has the rating link, the call button, the reassurances, the license line and the lead form', async () => {
  const c = site();
  c.extensions = { ...c.extensions, reviewBadge: { rating: 4.9, count: 14, url: 'https://example.com/reviews' } };
  c.brand = { ...c.brand, license: 'CAC1234567' };
  const h = await render('hero/HvacHero.tsx', c);
  const t = text(h);
  assert.match(h, /href="https:\/\/example\.com\/reviews"/, 'rating link');
  assert.match(h, new RegExp(`href="${c.brand.phoneHref.replace(/\+/g, '\\+')}"`), 'call button');
  for (const f of c.hero.frictionReducers) assert.ok(t.includes(f), `reassurance: ${f}`);
  assert.ok(t.includes('CAC1234567'), 'license line');
  assert.match(h, /<form\b/, 'the lead form');
  assert.ok(t.includes(c.hero.formLabel), 'the form heading');
});

test('keep: an empty form label still means no form in the hero', async () => {
  const c = site();
  c.hero = { ...c.hero, formLabel: '' };
  assert.doesNotMatch(await render('hero/HvacHero.tsx', c), /<form\b/);
});

test('keep: the closing call to action still carries the lead form and the trust badges', async () => {
  const c = site();
  c.extensions = { ...c.extensions, trustBadges: ['Written price before work'] };
  const h = await render('finalCta/HvacFinalCta.tsx', c);
  assert.match(h, /<form\b/);
  assert.ok(text(h).includes('Written price before work'));
});

test('keep: home services stop at six with "See all", each with its photo and a Details link to its page', async () => {
  const c = site();
  const items = Array.from({ length: 8 }, (_, i) => ({ n: String(i + 1).padStart(2, '0'), t: `Service ${i + 1}`, d: 'What it is.', tag: '', slug: `service-${i + 1}`, image: { url: `https://cdn.example/s${i + 1}.jpg`, alt: '' } }));
  c.services = { ...c.services, items };
  c.servicePages = items.map((s) => s.slug);
  c.nav = [{ label: 'Home', href: '/' }, { label: 'Services', href: '/services' }];
  const h = await render('services/HvacServices.tsx', c, { home: true });
  const t = text(h);
  assert.ok(t.includes('Service 6') && !t.includes('Service 7'), 'six on the home page');
  assert.ok(t.includes('See all 8 services'));
  assert.match(h, /href="\/services\/service-1"/, 'linked to its page');
  assert.ok(t.includes('Details'));
  assert.match(h, /s1\.jpg/, 'the service photo');
  assert.match(h, /id="service-1"/, 'stable anchor');
});

test('keep: reviews still page twelve in sets of three, with avatars, stars and the link to every review', async () => {
  const c = site();
  c.testimonials = { ...c.testimonials, items: Array.from({ length: 12 }, (_, i) => ({ q: `Quote ${i + 1}`, a: `Name ${i + 1}`, r: '', stars: 5, source: 'google', sourceUrl: '' })) };
  c.extensions = { ...c.extensions, reviewBadge: { rating: 4.9, count: 14, url: 'https://www.google.com/maps/place/example' } };
  const h = await render('testimonials/HvacReviews.tsx', c);
  const t = text(h);
  assert.ok(t.includes('1 / 4'), 'the pager');
  assert.ok(t.includes('See all reviews on Google'), 'the link to every review');
  assert.ok(t.includes('4.9') && /14\+ verified reviews/.test(t), 'the rating and count');
});

test('keep: the FAQ is numbered, opens the first question and works without script', async () => {
  const h = await render('faq/HvacFaq.tsx', site());
  assert.match(h, /<details[^>]*open=""/);
  assert.ok(text(h).includes('01'));
});

// ── New: towns link to their pages ───────────────────────────────────────────

test('the service area links a town with its own page and leaves the rest as text', async () => {
  const c = site();
  c.extensions = { ...c.extensions, serviceArea: ['Orlando', 'Winter Park'] };
  c.areaPages = [{ town: 'Winter Park', slug: 'winter-park', spokes: [] }];
  const h = await render('trust/HvacServiceArea.tsx', c);
  assert.match(h, /href="\/areas\/winter-park"/);
  assert.doesNotMatch(h, /href="\/areas\/orlando"/);
  assert.ok(text(h).includes('Where we work'), 'the approved heading');
});

// ── New: the owner block ─────────────────────────────────────────────────────

test('the owner block: the owner named under their photo, the client story, the About link; nothing with neither name nor photo', async () => {
  const c = site();
  c.extensions = { ...c.extensions, ownerName: 'Marcus Bell' };
  c.images = { ...c.images, owner: { portrait: 'https://cdn.example/marcus.jpg' } };
  c.about = { ...c.about, story: ['Started in 2011 with one truck.'] };
  c.nav = [{ label: 'Home', href: '/' }, { label: 'About', href: '/about' }];
  const h = await render('about/HvacOwner.tsx', c);
  assert.match(h, /alt="Marcus Bell"/);
  assert.ok(text(h).includes('Marcus Bell · Owner'));
  assert.ok(text(h).includes('Started in 2011 with one truck.'));
  assert.match(h, /href="\/about"/);

  const none = site();
  none.extensions = { ...none.extensions, ownerName: '' };
  none.images = { ...none.images, owner: { portrait: '' }, crew: { photo: '' } };
  assert.equal(await render('about/HvacOwner.tsx', none), '');
});

test('the owner block: a name with no photo stands alone; the crew photo shows without a name; never stock', async () => {
  const named = site();
  named.extensions = { ...named.extensions, ownerName: 'Marcus Bell' };
  named.images = { ...named.images, owner: { portrait: '' }, crew: { photo: '' }, about: { feature: 'https://images.unsplash.com/stock.jpg' } };
  const h = await render('about/HvacOwner.tsx', named);
  assert.doesNotMatch(h, /<img/, 'the About photo (stock on a demo site) is never used here');
  assert.ok(text(h).includes('Marcus Bell · Owner'));

  const crew = site();
  crew.extensions = { ...crew.extensions, ownerName: '' };
  crew.images = { ...crew.images, owner: { portrait: '' }, crew: { photo: 'https://cdn.example/truck.jpg' } };
  assert.match(await render('about/HvacOwner.tsx', crew), /truck\.jpg/);
});

// ── New: recent jobs ─────────────────────────────────────────────────────────

test('recent jobs: up to three of the client’s photos, each with town and year, then what was done', async () => {
  const c = site();
  c.work = { ...c.work, hidden: false, title: 'Jobs from around Orlando', projects: [
    { t: 'Install', loc: '', yr: '2025', scope: '', size: '', caption: 'New heat pump', town: 'Winter Park', image: { url: 'https://cdn.example/j1.jpg', alt: '' } },
    { t: 'No photo', loc: 'Orlando', yr: '2024', scope: '', size: '', caption: 'Skipped', image: null },
    { t: 'Repair', loc: 'Sanford', yr: null, scope: '', size: '', caption: '', image: { url: 'https://cdn.example/j2.jpg', alt: '' }, before: { url: 'https://cdn.example/j2b.jpg', alt: '' } },
    { t: 'Three', loc: 'Oviedo', yr: '2023', scope: '', size: '', caption: 'Duct seal', image: { url: 'https://cdn.example/j3.jpg', alt: '' } },
    { t: 'Four', loc: 'Apopka', yr: '2023', scope: '', size: '', caption: 'Fourth', image: { url: 'https://cdn.example/j4.jpg', alt: '' } },
  ] };
  const h = await render('work/HvacJobs.tsx', c);
  const t = text(h);
  assert.ok(t.includes('Winter Park · 2025') && t.includes('New heat pump'));
  assert.ok(!t.includes('Skipped'), 'a job with no photo is left out');
  assert.ok(t.includes('Before') && t.includes('After'), 'a before photo makes a pair');
  assert.ok(!t.includes('Fourth'), 'three at most');
  c.work.hidden = true;
  assert.equal(await render('work/HvacJobs.tsx', c), '');
});

// ── The style the mockup set ─────────────────────────────────────────────────

const LEDGER_HOME = ['hero/HvacHero.tsx', 'about/HvacOwner.tsx', 'work/HvacJobs.tsx', 'services/HvacServices.tsx', 'trust/HvacServiceArea.tsx', 'testimonials/HvacReviews.tsx', 'faq/HvacFaq.tsx', 'finalCta/HvacFinalCta.tsx', 'footer/HvacFooter.tsx'];

test('style: no section labels, no accent bars, no shadows, no hover lift, 4px corners', () => {
  for (const f of LEDGER_HOME) {
    const s = src(f);
    assert.doesNotMatch(s, /\.eyebrow\b/, `${f}: a section label`);
    assert.doesNotMatch(s, /accent-bar/, `${f}: an accent bar`);
    assert.doesNotMatch(s, /shadow-brand|boxShadow/, `${f}: a shadow`);
    assert.doesNotMatch(s, /hover-lift|hover:-translate-y/, `${f}: a hover lift`);
    assert.doesNotMatch(s, /rounded-\[(?!4px)\d+px\]|rounded-(?:md|lg|xl)\b/, `${f}: a corner other than 4px`);
  }
});

test('style: no decorative icons; the phone icon on the call button stays', () => {
  const hero = src('hero/HvacHero.tsx');
  assert.match(hero, /<PhoneCall\b/, 'the call button keeps its phone icon');
  for (const f of ['hero/HvacHero.tsx', 'services/HvacServices.tsx', 'trust/HvacServiceArea.tsx', 'finalCta/HvacFinalCta.tsx']) {
    assert.doesNotMatch(src(f), /<(Check|ArrowRight|MapPin|Ico)\b/, `${f}: a decorative icon`);
  }
  assert.doesNotMatch(src('footer/HvacFooter.tsx'), /<(Phone|EnvelopeSimple|Clock)\b/, 'footer contact icons');
});
