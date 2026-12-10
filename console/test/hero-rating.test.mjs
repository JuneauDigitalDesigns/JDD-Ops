// Every hero carries the business's Google rating, linked to its reviews (Xander, 2026-12-09: "in
// every template, every hero should mention the Google rating and reviews and have a link to the
// Google business profile. This should be small, but noticeable and not too big").
//
// What was there before: three heroes of eleven (HVAC Standard, Lawn Standard, Lawn Plan bar) showed
// the rating, none linked it, and all three drew the pill for a badge with no rating at all
// ("★ undefined from undefined+ neighbors"). The other eight showed nothing.
//
// The rule, held here on every hero of every template:
//   - a real rating (1 to 5 after rounding, as lib/reviewStars.ts): one rating line, with the stars,
//     the rating and the count, linking where the reviews sections link (the badge's own link, else
//     the Google Business Profile), in a new tab;
//   - a rating with nowhere to link: the same line as text;
//   - no real rating: nothing;
//   - in the Studio's editing preview: never a link.
// The three heroes that already had a pill keep their approved words; it became the one line.
//
// Also here: HVAC Full frame's hero and closing blocks sit beside the form, not against the left
// edge, and Roofing Standard's photo controls sit at the bottom right (both 2026-12-09).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { heroRating, HERO_RATING_WORDS } from '../src/lib/HeroRating.tsx';
import { presetFor } from '../src/lib/verticals.ts';

globalThis.React = React;
// The Studio's EditProvider, loaded as the catalog components load '@/lib/editable' under tsx (see
// review-links.test.mjs): an ESM import would be a second module the components never see.
const { EditProvider } = createRequire(import.meta.url)('../src/lib/editable.tsx');

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OPS = path.join(CONSOLE, '..');
const CATALOG = path.join(CONSOLE, 'src/components/catalog');
const src = (rel) => readFileSync(path.join(CATALOG, rel), 'utf8');
const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

const PROFILE = 'https://maps.app.goo.gl/profile123';
const YELP = 'https://www.yelp.com/biz/peak-air';

/** The eleven templates' heroes, each with the vertical whose preset it is drawn with. */
const HEROES = [
  ['HvacHero', 'hvac'], ['HvacFrameHero', 'hvac'],
  ['RoofingHero', 'roofing'], ['RoofingHorizonHero', 'roofing'],
  ['LawnHero', 'lawn-care'], ['LawnPlanBarHero', 'lawn-care'],
  ['PlumbingHero', 'plumbing'], ['PlumbingDeskHero', 'plumbing'],
  ['DetailHero', 'car-detailing'], ['DetailLanesHero', 'car-detailing'],
  ['WashHero', 'pressure-washing'],
];

function site(vertical, { badge, profiles = [{ kind: 'google', url: PROFILE }], photos = 1 } = {}) {
  const c = structuredClone(presetFor(vertical));
  c.extensions = { ...c.extensions, reviewBadge: badge, profiles };
  c.images = { ...c.images, hero: { slides: Array.from({ length: photos }, (_, i) => ({ url: `/img/${String(i + 1).repeat(16)}`, alt: `Job ${i + 1}` })) } };
  return c;
}

async function render(name, content, { editing = false } = {}) {
  const mod = await import(`../src/components/catalog/hero/${name}.tsx`);
  const C = mod.default?.default ?? mod.default;
  const el = React.createElement(C, { content });
  return renderToStaticMarkup(editing ? React.createElement(EditProvider, { setField: () => {} }, el) : el);
}

/** Every element that is the hero's rating line. */
const lines = (html) => [...html.matchAll(/<(a|span)\b[^>]*data-hero-rating=""[^>]*>/g)].map((m) => ({ tag: m[1], open: decode(m[0]) }));
/** The text of the (single) rating line. */
function lineText(html) {
  const at = html.indexOf('data-hero-rating=""');
  const start = html.lastIndexOf('<', at);
  const tag = html.slice(start + 1, html.indexOf(' ', start));
  let depth = 0;
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
  re.lastIndex = start;
  for (let m; (m = re.exec(html));) {
    depth += m[1] ? -1 : 1;
    if (depth === 0) return text(html.slice(start, m.index));
  }
  return '';
}

// ── The helper ─────────────────────────────────────────────────────────────────

test('heroRating: only a real rating, never a default', () => {
  const ext = (reviewBadge) => ({ reviewBadge, profiles: [] });
  for (const bad of [null, undefined, {}, { count: 80 }, { rating: 0, count: 80 }, { rating: 0.4, count: 80 }, { rating: 5.6, count: 80 }, { rating: '4.9', count: 80 }, { rating: NaN, count: 80 }]) {
    assert.equal(heroRating(ext(bad)), null, JSON.stringify(bad));
  }
  assert.deepEqual(heroRating(ext({ rating: 4.86, count: 127.4, url: '' })), { rating: '4.9', count: 127, stars: { filled: 5, empty: 0 }, href: null, google: false });
  assert.deepEqual(heroRating(ext({ rating: 4.2, count: 0, url: '' })).stars, { filled: 4, empty: 1 }, 'a 4.2 is four stars, not five');
  assert.equal(heroRating(ext({ rating: 5, count: 0 })).count, null, 'no count, no count words');
  assert.equal(heroRating(ext({ rating: 5 })).rating, '5.0');
  assert.equal(heroRating(undefined), null);
});

test('heroRating links where the reviews sections link: the badge first, then the Google profile', () => {
  const profiles = [{ kind: 'google', url: PROFILE }];
  assert.equal(heroRating({ reviewBadge: { rating: 4.9, count: 9, url: YELP }, profiles }).href, YELP);
  assert.equal(heroRating({ reviewBadge: { rating: 4.9, count: 9, url: YELP }, profiles }).google, false);
  assert.equal(heroRating({ reviewBadge: { rating: 4.9, count: 9, url: '' }, profiles }).href, PROFILE);
  assert.equal(heroRating({ reviewBadge: { rating: 4.9, count: 9, url: '' }, profiles }).google, true);
  assert.equal(heroRating({ reviewBadge: { rating: 4.9, count: 9, url: 'https://maps.app.goo.gl/' }, profiles: [] }).href, null, 'a bare host is no link');
});

test('the draft words say Google only for a Google link', () => {
  assert.equal(HERO_RATING_WORDS.count(127, true), 'from 127+ Google reviews');
  assert.equal(HERO_RATING_WORDS.count(127, false), 'from 127+ reviews');
});

test('lib/HeroRating.tsx ships to client repos byte for byte', () => {
  const a = readFileSync(path.join(CONSOLE, 'src/lib/HeroRating.tsx'));
  assert.ok(a.equals(readFileSync(path.join(OPS, 'template/src/lib/HeroRating.tsx'))), 'HeroRating.tsx differs between console and template');
});

// ── Every hero ─────────────────────────────────────────────────────────────────

test('the list covers every hero a template uses', () => {
  const used = new Set([...readFileSync(path.join(CONSOLE, 'src/app/c/[slug]/build/vertical-templates.tsx'), 'utf8').matchAll(/S\('hero', '(\w+)'\)/g)].map((m) => m[1]));
  assert.equal(used.size, 11, `expected eleven templates' heroes, found ${[...used]}`);
  assert.deepEqual([...used].sort(), HEROES.map(([n]) => n).sort());
});

for (const [name, vertical] of HEROES) {
  const rel = `hero/${name}.tsx`;

  test(`${name}: the export carries the rating line and what it reads`, () => {
    const s = src(rel);
    assert.match(s, /from '@\/lib\/HeroRating'/, 'does not use lib/HeroRating');
    for (const dep of ['@/lib/HeroRating', '@/lib/reviewLinks', '@/lib/reviewStars']) {
      assert.match(s, new RegExp(`sharedDeps: \\[[^\\]]*'${dep.replace(/\//g, '\\/')}'`), `sharedDeps lacks ${dep}`);
    }
    for (const field of ['extensions.reviewBadge', 'extensions.profiles']) assert.ok(s.includes(`'${field}'`), `consumes lacks ${field}`);
    assert.doesNotMatch(s, /reviewBadge\b(?!')/, 'reads the badge itself instead of through heroRating');
  });

  test(`${name}: a real rating is one line, linked to the Google profile in a new tab`, async () => {
    const h = await render(name, site(vertical, { badge: { rating: 4.8, count: 127, url: '' } }));
    const found = lines(h);
    assert.equal(found.length, 1, `${found.length} rating lines`);
    const [{ tag, open }] = found;
    assert.equal(tag, 'a');
    assert.match(open, new RegExp(`href="${PROFILE.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}"`));
    assert.match(open, /target="_blank"/);
    assert.match(open, /rel="noopener nofollow"/);
    const words = lineText(h);
    assert.match(words, /4\.8/, 'the rating');
    assert.match(words, /127\+/, 'the count');
    assert.ok((h.match(/★/g) ?? []).length >= 1, 'the stars');
    if (name === 'HvacHero') assert.match(words, /from 127\+ verified reviews/, 'HVAC keeps its approved words');
    else if (name.startsWith('Lawn')) assert.match(words, /from 127\+ neighbors/, 'Lawn keeps its approved words');
    else assert.match(words, /4\.8 out of 5 from 127\+ Google reviews/, 'the new line');
  });

  test(`${name}: with nowhere to link, the same line as text`, async () => {
    const h = await render(name, site(vertical, { badge: { rating: 4.8, count: 127, url: '' }, profiles: [] }));
    const found = lines(h);
    assert.equal(found.length, 1);
    assert.equal(found[0].tag, 'span', 'a link with no address');
    assert.match(lineText(h), /4\.8/);
    if (!name.startsWith('Lawn') && name !== 'HvacHero') assert.match(lineText(h), /from 127\+ reviews/, '"Google" only with a Google link');
  });

  test(`${name}: no rating, no line and no stars`, async () => {
    for (const badge of [null, { rating: 0, count: 0, url: '' }]) {
      const h = await render(name, site(vertical, { badge }));
      assert.equal(lines(h).length, 0, JSON.stringify(badge));
      assert.doesNotMatch(h, /★/, 'a star with no rating');
      assert.doesNotMatch(text(h), /undefined|NaN/);
    }
  });

  test(`${name}: in the Studio's editing preview the line is not a link`, async () => {
    const h = await render(name, site(vertical, { badge: { rating: 4.8, count: 127, url: '' } }), { editing: true });
    const found = lines(h);
    assert.equal(found.length, 1);
    assert.equal(found[0].tag, 'span');
    assert.doesNotMatch(h, new RegExp(`href="${PROFILE.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}"`));
  });
}

// ── Placement ──────────────────────────────────────────────────────────────────

/** The carousel's control: the one element positioned with z-[5] (lib/PhotoCarousel.tsx HeroPhotos). */
function controlsClass(html) {
  const m = /<div class="([^"]*\babsolute z-\[5\][^"]*)"/.exec(html);
  assert.ok(m, 'no photo controls rendered');
  return m[1].split(/\s+/);
}

test('Roofing Standard: the photo controls sit at the bottom right, never the top', async () => {
  const cls = controlsClass(await render('RoofingHero', site('roofing', { badge: null, photos: 3 })));
  for (const c of cls) assert.doesNotMatch(c, /(^|:)top-/, `still placed from the top: ${c}`);
  assert.ok(cls.some((c) => /^bottom-/.test(c)) && cls.some((c) => /^lg:bottom-/.test(c)), 'bottom, on a phone and a desktop');
  assert.ok(cls.some((c) => /^right-/.test(c)) && cls.some((c) => /^lg:right-/.test(c)), 'right, on a phone and a desktop');
  assert.ok(!cls.some((c) => /(^|:)left-/.test(c)), 'not the left');
});

test('Roofing Standard: the copy moves up into the room the top-right controls used to need', async () => {
  const h = await render('RoofingHero', site('roofing', { badge: null, photos: 3 }));
  const grid = /<div class="(relative mx-auto grid[^"]*)"/.exec(h)?.[1].split(/\s+/) ?? [];
  assert.ok(grid.length, 'the hero grid');
  assert.ok(grid.includes('lg:pt-[88px]'), 'desktop top space equals the bottom (was 150px)');
  assert.ok(grid.includes('pt-8'), 'phone top space 32px (was 64px)');
  assert.ok(!grid.some((c) => /^(lg:)?pt-(16|\[150px\])$/.test(c)), 'the old top space is gone');
});

test('HVAC Full frame: the hero block is anchored beside the form, not to the left edge', async () => {
  const h = await render('HvacFrameHero', site('hvac', { badge: null, photos: 3 }));
  const block = /<div class="([^"]*lg:absolute[^"]*lg:p-11[^"]*)"/.exec(h)?.[1].split(/\s+/) ?? [];
  assert.ok(block.length, 'the headline block');
  assert.ok(!block.some((c) => /^lg:left-|^xl:left-/.test(c)), 'still pinned to the left');
  assert.ok(block.includes('lg:right-[476px]'), '56px left of the hero form card (1024 to 1279)');
  assert.ok(block.includes('xl:right-[calc(var(--frame-rail-right)+436px)]'), '64px left of the rail (1280 and wider)');
  // The rail's position here is the rail's own (lib/FrameRail.tsx).
  assert.match(readFileSync(path.join(CONSOLE, 'src/lib/FrameRail.tsx'), 'utf8'), /right: 'max\(48px, calc\(\(100vw - 1280px\) \/ 2 \+ 48px\)\)'/);
  assert.match(h, /--frame-rail-right:max\(48px, calc\(\(100vw - 1280px\) \/ 2 \+ 48px\)\)/);
  assert.match(readFileSync(path.join(CONSOLE, 'src/lib/FrameRail.tsx'), 'utf8'), /w-\[372px\]/, 'the rail is 372 wide');
  // The photo controls moved out from under the block: below its right corner.
  const cls = controlsClass(h);
  assert.ok(cls.includes('lg:right-[476px]') && cls.includes('xl:right-[calc(var(--frame-rail-right)+436px)]'), 'controls under the block');
  assert.ok(block.includes('lg:bottom-[88px]') && cls.includes('lg:bottom-7'), 'controls fit under the block');
});

test('HVAC Full frame: the closing block is anchored beside the form card, not to the left edge', async () => {
  const mod = await import('../src/components/catalog/finalCta/HvacFrameFinalCta.tsx');
  const C = mod.default?.default ?? mod.default;
  const h = renderToStaticMarkup(React.createElement(C, { content: site('hvac', { badge: null, photos: 3 }) }));
  const block = /<div class="([^"]*lg:absolute[^"]*lg:p-11[^"]*)"/.exec(h)?.[1].split(/\s+/) ?? [];
  assert.ok(block.length, 'the closing block');
  assert.ok(!block.some((c) => /^lg:left-|^xl:left-/.test(c)), 'still pinned to the left');
  assert.ok(block.includes('lg:right-[calc(var(--frame-rest-right)+436px)]'), '64px left of the 372px card');
  assert.match(h, /<section id="cta"[^>]*--frame-rest-right:max\(48px/, 'the section carries the card position for both');
  assert.match(h, /data-frame-rest=""[^>]*lg:w-\[372px\][^>]*lg:\[margin-right:var\(--frame-rest-right\)\]/, 'the card is where the rail rests');
});
