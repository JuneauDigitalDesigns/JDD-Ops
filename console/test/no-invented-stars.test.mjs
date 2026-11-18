// A review with no rating shows no stars (found by the intake session, 2026-11-14).
//
// What shipped: every trade's review cards drew `t.stars || 5`, the generic ones `t.stars ?? 5`, and
// the service page and town page proof blocks drew ★★★★★ whatever the review said. A review the
// client sends through the portal wizard has no rating, so the live site showed five stars nobody
// gave: an invented rating. The intake's review editor did the same (`t.stars || 5`), so opening an
// unrated review and saving it wrote the 5 into the content.
//
// The rule: a review's stars are its own rating (1 to 5) or nothing at all. The aggregate badge
// beside the reviews heading is the business's own rating (extensions.reviewBadge) and is not
// what this file is about.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Star } from '@phosphor-icons/react';

import { CONTENT as HVAC } from '../src/data/verticals/hvac.ts';
import { reviewStars } from '../src/lib/reviewStars.ts';
import { draftFromReview, EMPTY_DRAFT } from '../src/lib/review-draft.ts';

globalThis.React = React;

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OPS = path.resolve(CONSOLE, '..');
const read = (p) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const TRADES = ['Hvac', 'Roofing', 'Plumbing', 'Lawn', 'Detail', 'Wash'];
const SLUG = 'ac-installation-service';
const QUOTE = 'Fixed it the same afternoon and explained everything.';

// A Phosphor star draws as one <path d="…">; count those (both weights), plus any ★ glyphs.
const starPaths = ['fill', 'regular'].map((weight) => /d="([^"]+)"/.exec(renderToStaticMarkup(React.createElement(Star, { weight })))[1]);
const countStars = (html) => (html.match(/★/g) ?? []).length + starPaths.reduce((n, d) => n + html.split(`d="${d}"`).length - 1, 0);

/** Tracewell with one review and no aggregate badge, so every star on the page is that review's. */
function site(stars) {
  const c = structuredClone(HVAC);
  c.brand = { ...c.brand, name: 'Tracewell Heating & Air', address: '120 Park Ave, Winter Park, FL 32789', phone: '(407) 555-0177', phoneHref: 'tel:+14075550177' };
  c.extensions = { ...c.extensions, reviewBadge: null, serviceArea: ['Winter Park', 'Maitland'] };
  c.services.items = [{ n: '01', t: 'AC Installation & Service', tag: 'Cooling', slug: SLUG }];
  c.servicePages = [SLUG];
  c.testimonials = { ...c.testimonials, items: [{ q: QUOTE, a: 'Dana P.', r: '', company: null, town: 'Maitland', service: SLUG, ...(stars === undefined ? {} : { stars }) }] };
  c.work = { ...c.work, projects: [{ t: '', caption: 'New condenser', image: { url: '/img/1111111111111111', alt: 'Condenser' }, town: 'Maitland', service: SLUG }] };
  c.areaPages = [{ town: 'Maitland', slug: 'maitland', spokes: [] }];
  return c;
}

/** Every component that draws a review card, with the props that make it draw this one. */
const SURFACES = [
  ...TRADES.map((P) => [`testimonials/${P}Reviews.tsx`, {}]),
  ['testimonials/TestimonialsGrid.tsx', {}],
  ['testimonials/TestimonialsCarousel.tsx', {}],
  ['testimonials/TestimonialsMarquee.tsx', {}],
  ...TRADES.map((P) => [`services/${P}ServiceDetail.tsx`, { serviceSlug: SLUG }]),
  ...TRADES.map((P) => [`trust/${P}TownBody.tsx`, { townSlug: 'maitland' }]),
];

async function render(rel, content, props) {
  const mod = await import(`../src/components/catalog/${rel}`);
  return renderToStaticMarkup(React.createElement(mod.default, { content, ...props }));
}

test('reviewStars: a real 1 to 5 rating, or null; never a default', () => {
  for (const [v, want] of [[5, 5], [4, 4], [1, 1], [4.6, 5], [0, null], [undefined, null], [null, null], ['5', null], [6, null], [-1, null], [NaN, null]]) {
    assert.equal(reviewStars({ stars: v }), want, String(v));
  }
  assert.equal(reviewStars(undefined), null);
});

for (const [rel, props] of SURFACES) {
  test(`${rel}: a review with no rating draws no stars; a rated one draws exactly its own`, async () => {
    for (const none of [undefined, 0]) {
      const html = await render(rel, site(none), props);
      assert.ok(html.includes(QUOTE), 'the review itself still shows');
      assert.equal(countStars(html), 0, `stars: ${String(none)}`);
    }
    const html = await render(rel, site(4), props);
    assert.ok(countStars(html) >= 4, 'a 4-star review draws its stars');
    assert.ok(!/★★★★★/.test(html), 'and never five');
  });
}

test('no component, shared lib or console screen defaults a missing rating to a number', () => {
  const roots = [path.join(CONSOLE, 'src'), path.join(OPS, 'template/src')];
  const bad = [];
  const walk = (dir) => {
    for (const f of readdirSync(dir)) {
      const p = path.join(dir, f);
      if (statSync(p).isDirectory()) { if (f !== 'node_modules' && f !== 'data') walk(p); continue; }
      if (!/\.(tsx?|mjs)$/.test(f)) continue;
      const src = read(p);
      // `stars || 5`, `stars ?? 5`, `(t.stars || 5)`, `stars: t.stars || 4` …
      for (const m of src.matchAll(/\bstars\)?\s*(\|\||\?\?)\s*\d/g)) bad.push(`${path.relative(OPS, p)}: ${m[0]}`);
    }
  };
  roots.forEach(walk);
  assert.deepEqual(bad, []);
});

test('the intake editor never writes a rating nobody gave', () => {
  const draft = draftFromReview({ q: QUOTE, a: 'Dana P.' }, 0);
  assert.equal(draft.stars, 0, 'opening an unrated review keeps it unrated');
  assert.equal(draftFromReview({ q: QUOTE, a: 'Dana P.', stars: 4 }, 0).stars, 4);
  assert.equal(EMPTY_DRAFT.stars, 0, 'a new review starts with no rating until one is picked');
});

test('reviewStars.ts is byte-identical in the console and the template', () => {
  assert.equal(read(path.join(OPS, 'template/src/lib/reviewStars.ts')), read(path.join(CONSOLE, 'src/lib/reviewStars.ts')));
});
