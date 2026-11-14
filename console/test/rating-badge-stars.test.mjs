// The aggregate rating badge draws the business's real rating (Xander approved, 2026-11-14).
//
// What shipped: beside `extensions.reviewBadge.rating`, the Lawn, Plumbing, Roofing and Detail
// review badges and the HVAC hero drew a fixed ★★★★★. So a 4.2 showed five full stars. HVAC's
// review badge, HeroSplit and TrustReviewsAggregate rounded the rating, so they agreed with the
// number. Every badge now does what HVAC did, through one helper (lib/reviewStars.ts ratingStars):
// whole stars, rounded to the nearest, the rest drawn faded. With no rating there are no stars.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Star } from '@phosphor-icons/react';

import { CONTENT as HVAC } from '../src/data/verticals/hvac.ts';
import { ratingStars } from '../src/lib/reviewStars.ts';

globalThis.React = React;

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OPS = path.resolve(CONSOLE, '..');
const read = (p) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');

const FILL = /d="([^"]+)"/.exec(renderToStaticMarkup(React.createElement(Star, { weight: 'fill' })))[1];
/** Lit stars in a page: ★ glyphs outside a faded span, plus filled Phosphor stars not faded. */
function litStars(html) {
  const glyphs = (html.replace(/<span class="opacity-25">★*<\/span>/g, '').match(/★/g) ?? []).length;
  const icons = [...html.matchAll(/<svg\b[^>]*>(?:(?!<\/svg>)[\s\S])*<\/svg>/g)]
    .filter((m) => m[0].includes(`d="${FILL}"`) && !/class="[^"]*opacity-25/.test(m[0])).length;
  return glyphs + icons;
}
const OUTLINE = /d="([^"]+)"/.exec(renderToStaticMarkup(React.createElement(Star, { weight: 'regular' })))[1];
/** Every star drawn, lit, faded or outline. */
const allStars = (html) => (html.match(/★/g) ?? []).length + (html.split(`d="${FILL}"`).length - 1) + (html.split(`d="${OUTLINE}"`).length - 1);

/** A business with a review badge and one unrated review, so every star drawn is the badge's. */
function site(badge) {
  const c = structuredClone(HVAC);
  c.brand = { ...c.brand, name: 'Tracewell Heating & Air', address: '120 Park Ave, Winter Park, FL 32789' };
  c.extensions = { ...c.extensions, reviewBadge: badge };
  c.testimonials = { ...c.testimonials, items: [{ q: 'Quick and tidy work.', a: 'Dana P.', r: '', company: null }] };
  return c;
}

const BADGES = [
  'testimonials/HvacReviews.tsx', 'testimonials/LawnReviews.tsx', 'testimonials/PlumbingReviews.tsx',
  'testimonials/RoofingReviews.tsx', 'testimonials/DetailReviews.tsx',
  'hero/HvacHero.tsx', 'hero/HeroSplit.tsx', 'trust/TrustReviewsAggregate.tsx',
];

async function render(rel, content) {
  const mod = await import(`../src/components/catalog/${rel}`);
  return renderToStaticMarkup(React.createElement(mod.default, { content }));
}

test('ratingStars: whole stars rounded to the nearest, the rest faded; nothing without a rating', () => {
  assert.deepEqual(ratingStars(4.2), { filled: 4, empty: 1 });
  assert.deepEqual(ratingStars(4.5), { filled: 5, empty: 0 });
  assert.deepEqual(ratingStars(4.9), { filled: 5, empty: 0 });
  assert.deepEqual(ratingStars(3.4), { filled: 3, empty: 2 });
  assert.deepEqual(ratingStars(1), { filled: 1, empty: 4 });
  for (const none of [0, null, undefined, NaN, '4.8', 6, -1]) assert.equal(ratingStars(none), null, String(none));
});

for (const rel of BADGES) {
  test(`${rel}: the badge's stars match the business's real rating`, async () => {
    for (const [rating, lit] of [[4.2, 4], [3.4, 3], [4.8, 5]]) {
      const html = await render(rel, site({ rating, count: 37, url: 'https://g.page/r/x' }));
      assert.ok(html.includes(String(rating)), `${rating} is shown`);
      assert.equal(litStars(html), lit, `${rating} lights ${lit}`);
    }
  });

  test(`${rel}: with no aggregate rating the badge draws no stars`, async () => {
    for (const badge of [null, { rating: 0, count: 37, url: '' }]) {
      assert.equal(allStars(await render(rel, site(badge))), 0, JSON.stringify(badge));
    }
  });
}

test('no catalog component or shared lib hard-codes a five-star row', () => {
  const roots = [path.join(CONSOLE, 'src/components/catalog'), path.join(CONSOLE, 'src/lib'), path.join(OPS, 'template/src')];
  const bad = [];
  const walk = (dir) => {
    for (const f of readdirSync(dir)) {
      const p = path.join(dir, f);
      if (statSync(p).isDirectory()) { if (f !== 'node_modules' && f !== 'data') walk(p); continue; }
      if (!/\.tsx?$/.test(f)) continue;
      const src = read(p);
      for (const m of src.matchAll(/★★★★★|'★'\.repeat\(5\)|Math\.round\([^)]*rating\)/g)) bad.push(`${path.relative(OPS, p)}: ${m[0]}`);
    }
  };
  roots.forEach(walk);
  assert.deepEqual(bad, []);
});
