// Estimate (the Roofing Standard) on the business's own proof: Xander approved the canvas "Estimate
// template mockup: built on the business's own proof" on 2026-12-20 ("Yes, as drawn"). Like Ledger
// before it, the mockup is a restyle, never a one-for-one overwrite ("I want to be sure that we don't
// just one-for-one to the mockup overwrite and undo a whole bunch of features and work that already
// exists in the templates").
//
// So this file holds both halves:
//   - the KEEP LIST: every feature Estimate had before the restyle still renders;
//   - the two new home blocks (the owner, recent jobs), the town links, and the style rules.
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
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/\s+/g, ' ');

/** A roofing client (Estimate's own words) by default; pass 'hvac' for any other business. */
function site(trade = 'roofing', patch = {}) {
  const c = structuredClone(presetFor(trade));
  c._meta = { ...c._meta, selectedPlan: 'growth' };
  return Object.assign(c, patch);
}

// ── The keep list ────────────────────────────────────────────────────────────

test('keep: the footer still has the review link, the agency credit, the privacy page and the client details', async () => {
  const c = site();
  c.extensions = { ...c.extensions, profiles: [{ kind: 'facebook', url: 'https://facebook.com/example' }], hours: { 'Mon-Fri': '7am-6pm' }, trustBadges: ['Locally owned since 2011'] };
  c.brand = { ...c.brand, license: 'CCC1234567' };
  const t = text(await render('footer/RoofingFooter.tsx', c));
  for (const want of ['Privacy Policy', 'Leave a review', 'Created by', 'Juneau Digital Designs', 'All rights reserved', 'Find us on', 'Contact', c.brand.phone, '7am-6pm', 'Locally owned since 2011', 'CCC1234567']) {
    assert.ok(t.includes(want), `footer lost: ${want}`);
  }
});

test('keep: Leave a review still follows the plan (Pro and above, never the website plan)', async () => {
  const web = site();
  web._meta = { ...web._meta, selectedPlan: 'website' };
  assert.ok(!text(await render('footer/RoofingFooter.tsx', web)).includes('Leave a review'));
});

test('keep: the hero still has the rating link, the call button, the reassurances and the lead form', async () => {
  const c = site();
  c.extensions = { ...c.extensions, reviewBadge: { rating: 4.9, count: 14, url: 'https://example.com/reviews' } };
  const h = await render('hero/RoofingHero.tsx', c);
  const t = text(h);
  assert.match(h, /href="https:\/\/example\.com\/reviews"/, 'rating link');
  assert.match(h, new RegExp(`href="${c.brand.phoneHref.replace(/\+/g, '\\+')}"`), 'call button');
  assert.match(h, /href="\/contact"/, 'the second button');
  for (const f of c.hero.frictionReducers) assert.ok(t.includes(f), `reassurance: ${f}`);
  assert.match(h, /<form\b/, 'the lead form');
});

test('keep: a roofing client keeps Estimate’s own form words; any other business gets its own', async () => {
  const roof = text(await render('hero/RoofingHero.tsx', site()));
  assert.ok(roof.includes('Storm damage?'), 'the roofing card heading');
  const other = site('hvac');
  other._meta = { ...other._meta, industry: 'hvac' };
  const t = text(await render('hero/RoofingHero.tsx', other));
  assert.ok(!t.includes('Storm damage?'), 'no roofing words on an HVAC site');
});

test('keep: the closing call to action still carries the one-row form and the reassurances', async () => {
  const c = site();
  const h = await render('finalCta/RoofingFinalCta.tsx', c);
  assert.match(h, /<form\b/);
  assert.match(h, /id="cta"/, 'the anchor the service page and nav point at');
  for (const f of c.finalCta.frictionReducers) assert.ok(text(h).includes(f), `reassurance: ${f}`);
});

test('keep: home services stop at their cap with "See all", each with its photo and a Details link to its page', async () => {
  const c = site();
  const items = Array.from({ length: 9 }, (_, i) => ({ n: String(i + 1).padStart(2, '0'), t: `Service ${i + 1}`, d: 'What it is.', tag: 'Same week', slug: `service-${i + 1}`, image: { url: `https://cdn.example/s${i + 1}.jpg`, alt: '' } }));
  c.services = { ...c.services, items };
  c.servicePages = items.map((s) => s.slug);
  c.nav = [{ label: 'Home', href: '/' }, { label: 'Services', href: '/services' }];
  const h = await render('services/RoofingServices.tsx', c, { home: true });
  const t = text(h);
  assert.ok(t.includes('Service 1') && !t.includes('Service 9'), 'capped on the home page');
  assert.ok(/See all 9 services/.test(t));
  assert.match(h, /href="\/services\/service-1"/, 'linked to its page');
  assert.ok(t.includes('Details'));
  assert.ok(t.includes('Same week'), 'the tag');
  assert.match(h, /s1\.jpg/, 'the service photo');
  assert.match(h, /id="service-1"/, 'stable anchor');
});

test('keep: reviews still page twelve in pairs beside the rating panel, with stars, avatars and the link to every review', async () => {
  const c = site();
  c.testimonials = { ...c.testimonials, items: Array.from({ length: 12 }, (_, i) => ({ q: `Quote ${i + 1}`, a: `Name ${i + 1}`, r: '', stars: 5, source: 'google', sourceUrl: '' })) };
  c.extensions = { ...c.extensions, reviewBadge: { rating: 4.9, count: 14, url: 'https://www.google.com/maps/place/example' } };
  const h = await render('testimonials/RoofingReviews.tsx', c);
  const t = text(h);
  assert.ok(t.includes('1-2 of 12'), 'the pager');
  assert.ok(t.includes('See all reviews on Google'), 'the link to every review');
  assert.ok(t.includes('4.9') && /14\+ verified reviews/.test(t), 'the rating and count');
  assert.ok(t.includes('★★★★★'), 'each rated review keeps its stars');
});

test('keep: the FAQ opens the first question and works without script', async () => {
  const h = await render('faq/RoofingFaq.tsx', site());
  assert.match(h, /<details[^>]*open=""/);
});

test('keep: the coverage index keeps its approved words and the phone', async () => {
  const c = site();
  c.extensions = { ...c.extensions, serviceArea: ['Orlando', 'Winter Park'] };
  const t = text(await render('trust/RoofingTrust.tsx', c));
  assert.ok(t.includes('Where our crews work.') && t.includes('Outside the list? Call and ask.'));
  assert.ok(t.includes(c.brand.phone));
});

// ── New: towns link to their pages ───────────────────────────────────────────

test('coverage links a town with its own page and leaves the rest as text', async () => {
  const c = site();
  c.extensions = { ...c.extensions, serviceArea: ['Orlando', 'Winter Park'] };
  c.areaPages = [{ town: 'Winter Park', slug: 'winter-park', spokes: [] }];
  const h = await render('trust/RoofingTrust.tsx', c);
  assert.match(h, /href="\/areas\/winter-park"/);
  assert.doesNotMatch(h, /href="\/areas\/orlando"/);
});

// ── New: the hero's owner line ───────────────────────────────────────────────

test('the hero draws the owner line the content already carries', async () => {
  const c = site();
  c.hero = { ...c.hero, trust: 'Marcus Bell has run the company since 2011.' };
  assert.ok(text(await render('hero/RoofingHero.tsx', c)).includes('Marcus Bell has run the company since 2011.'));
});

// ── New: the owner block ─────────────────────────────────────────────────────

test('the owner block: the owner named under their photo, the client story, the About link; nothing with neither name nor photo', async () => {
  const c = site();
  c.extensions = { ...c.extensions, ownerName: 'Marcus Bell' };
  c.images = { ...c.images, owner: { portrait: 'https://cdn.example/marcus.jpg' } };
  c.about = { ...c.about, story: ['Started in 2011 with one truck.'] };
  c.nav = [{ label: 'Home', href: '/' }, { label: 'About', href: '/about' }];
  const h = await render('about/RoofingOwner.tsx', c);
  assert.match(h, /alt="Marcus Bell"/);
  assert.ok(text(h).includes('Marcus Bell · Owner'));
  assert.ok(text(h).includes('Started in 2011 with one truck.'));
  assert.match(h, /href="\/about"/);

  const none = site();
  none.extensions = { ...none.extensions, ownerName: '' };
  none.images = { ...none.images, owner: { portrait: '' }, crew: { photo: '' } };
  assert.equal(await render('about/RoofingOwner.tsx', none), '');
});

test('the owner block: a name with no photo stands alone; the crew photo shows without a name; never stock', async () => {
  const named = site();
  named.extensions = { ...named.extensions, ownerName: 'Marcus Bell' };
  named.images = { ...named.images, owner: { portrait: '' }, crew: { photo: '' }, about: { feature: 'https://images.unsplash.com/stock.jpg' } };
  const h = await render('about/RoofingOwner.tsx', named);
  assert.doesNotMatch(h, /<img/, 'the About photo (stock on a demo site) is never used here');
  assert.ok(text(h).includes('Marcus Bell · Owner'));

  const faceless = site();
  faceless.extensions = { ...faceless.extensions, ownerName: '' };
  faceless.images = { ...faceless.images, owner: { portrait: 'https://cdn.example/face.jpg' }, crew: { photo: 'https://cdn.example/truck.jpg' } };
  const f = await render('about/RoofingOwner.tsx', faceless);
  assert.match(f, /truck\.jpg/, 'the crew photo');
  assert.doesNotMatch(f, /face\.jpg/, 'a face is drawn only with its name');
});

// ── New: recent jobs ─────────────────────────────────────────────────────────

test('recent jobs: up to three of the client’s photos, each with town and year, then what was done', async () => {
  const c = site();
  c.work = { ...c.work, hidden: false, title: 'Roofs from around Orlando', projects: [
    { t: 'Replacement', loc: '', yr: '2025', scope: '', size: '', caption: 'New shingle roof', town: 'Winter Park', image: { url: 'https://cdn.example/j1.jpg', alt: '' } },
    { t: 'No photo', loc: 'Orlando', yr: '2024', scope: '', size: '', caption: 'Skipped', image: null },
    { t: 'Repair', loc: 'Sanford', yr: null, scope: '', size: '', caption: '', image: { url: 'https://cdn.example/j2.jpg', alt: '' }, before: { url: 'https://cdn.example/j2b.jpg', alt: '' } },
    { t: 'Three', loc: 'Oviedo', yr: '2023', scope: '', size: '', caption: 'Flashing', image: { url: 'https://cdn.example/j3.jpg', alt: '' } },
    { t: 'Four', loc: 'Apopka', yr: '2023', scope: '', size: '', caption: 'Fourth', image: { url: 'https://cdn.example/j4.jpg', alt: '' } },
  ] };
  const h = await render('work/RoofingJobs.tsx', c);
  const t = text(h);
  assert.ok(t.includes('Roofs from around Orlando'), 'the client’s heading');
  assert.ok(t.includes('Winter Park · 2025') && t.includes('New shingle roof'));
  assert.ok(!t.includes('Skipped'), 'a job with no photo is left out');
  assert.ok(t.includes('Before') && t.includes('After'), 'a before photo makes a pair');
  assert.ok(!t.includes('Fourth'), 'three at most');
  c.work.hidden = true;
  assert.equal(await render('work/RoofingJobs.tsx', c), '');
});

// ── The style the mockup set ─────────────────────────────────────────────────

const ESTIMATE_HOME = ['nav/RoofingNav.tsx', 'hero/RoofingHero.tsx', 'stats/RoofingStats.tsx', 'about/RoofingOwner.tsx', 'work/RoofingJobs.tsx', 'services/RoofingServices.tsx', 'trust/RoofingTrust.tsx', 'faq/RoofingFaq.tsx', 'testimonials/RoofingReviews.tsx', 'finalCta/RoofingFinalCta.tsx', 'footer/RoofingFooter.tsx'];
// Code only: the header comments still describe the history in words.
const code = (rel) => src(rel).replace(/^\s*\/\/.*$/gm, '').replace(/\{\/\*[\s\S]*?\*\/\}/g, '');

test('style: no section labels, no accent ticks, no shadows, no hover lift, 4px corners', () => {
  for (const f of ESTIMATE_HOME) {
    const s = code(f);
    assert.doesNotMatch(s, /\.eyebrow\b/, `${f}: a section label`);
    assert.doesNotMatch(s, /h-\[2px\] w-\[22px\]/, `${f}: an accent tick`);
    assert.doesNotMatch(s, /shadow-brand|boxShadow/, `${f}: a shadow`);
    assert.doesNotMatch(s, /hover-lift|hover:-translate-y|active:scale/, `${f}: a hover lift`);
    assert.doesNotMatch(s, /rounded-\[(?!4px)[^\]]+\]|rounded-(?:md|lg|xl)\b|rounded-b-/, `${f}: a corner other than 4px`);
    assert.doesNotMatch(s, /rv-stagger/, `${f}: a staggered arrival`);
  }
});

test('style: headlines in one colour, the second accent off the numbers, sentence case', () => {
  for (const f of ['hero/RoofingHero.tsx', 'finalCta/RoofingFinalCta.tsx']) {
    assert.doesNotMatch(code(f), /headlineEmphasis|emphasis=/, `${f}: an accent phrase in the headline`);
  }
  for (const f of ['hero/RoofingHero.tsx', 'stats/RoofingStats.tsx', 'services/RoofingServices.tsx', 'testimonials/RoofingReviews.tsx', 'finalCta/RoofingFinalCta.tsx', 'footer/RoofingFooter.tsx']) {
    assert.doesNotMatch(code(f), /var\(--accent-2\)/, `${f}: the second accent`);
    assert.doesNotMatch(code(f), /\buppercase\b/, `${f}: forced capitals`);
  }
  assert.doesNotMatch(code('services/RoofingServices.tsx'), /WebkitTextStroke/, 'the outlined numeral');
});

test('style: no decorative icons; the phone icon on the call button stays', () => {
  assert.match(code('hero/RoofingHero.tsx'), /<Phone\b/, 'the call button keeps its phone icon');
  for (const f of ['hero/RoofingHero.tsx', 'services/RoofingServices.tsx', 'trust/RoofingTrust.tsx', 'finalCta/RoofingFinalCta.tsx']) {
    assert.doesNotMatch(code(f), /<(Check|CheckCircle|ArrowRight|MapPin)\b/, `${f}: a decorative icon`);
  }
  assert.doesNotMatch(code('footer/RoofingFooter.tsx'), /<(Phone|EnvelopeSimple|Clock)\b/, 'footer contact icons');
});
