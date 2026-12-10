// Home sections that never grow (Xander, 2026-12-09; per-template plan approved the same day):
// "the section will just continue to expand ... modify these sections to make sure that they sort
// of concatenate". Before this, every services section drew every service on the home page, and the
// review sections drew two or three reviews (six on Detail Lanes) with no way to see the rest.
//
//   - Reviews: at most 12 real reviews, paged in place (every page in the DOM, one shown), with
//     previous/next only when there is more than one page. The link to all reviews is a button,
//     drawn only with a real link, and says "on Google" only when the link is Google's (R1).
//   - Services on the HOME page: at most HOME_SERVICES[name], then "See all {n} services" to
//     /services. The Services page still lists every service; only the home page hands `home`.
//   - Avatars: the reviewer's initial in a circle whose colour is steady per name and derived from
//     the palette (never a fixed hex).
//
// The real components are rendered, for every one of the eleven templates.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  AVATAR_HUES, HOME_SERVICES, REVIEWS_MAX, avatarColor, avatarInitial, avatarSlot, chunk, homeServices, shownReviews,
} from '../src/lib/sectionCaps.ts';
import { sectionSlugAttrs } from '../src/lib/areaPageSections.ts';
import { serviceSlugs } from '../src/lib/serviceLinks.ts';
import { presetFor } from '../src/lib/verticals.ts';

globalThis.React = React;

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OPS = path.join(CONSOLE, '..');
const read = (p) => readFileSync(p, 'utf8');
const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');

/** Each template's component prefix and the vertical whose sample content it renders. */
const TEMPLATES = [
  ['Hvac', 'hvac'], ['HvacFrame', 'hvac'], ['Roofing', 'roofing'], ['RoofingHorizon', 'roofing'],
  ['Lawn', 'lawn-care'], ['LawnPlanBar', 'lawn-care'], ['Plumbing', 'plumbing'], ['PlumbingDesk', 'plumbing'],
  ['Detail', 'car-detailing'], ['DetailLanes', 'car-detailing'], ['Wash', 'pressure-washing'],
];
const GOOGLE = 'https://maps.app.goo.gl/AbCdEf123';
const YELP = 'https://www.yelp.com/biz/some-business';

async function component(rel) {
  const mod = await import(`../src/components/catalog/${rel}`);
  return mod.default?.default ?? mod.default;
}
async function render(rel, props) {
  return renderToStaticMarkup(React.createElement(await component(rel), props));
}

const NAMES = ['Dana P.', 'Lee R.', 'Sam T.', 'Ana K.', 'Ben O.', 'Cy W.', 'Eve L.', 'Fay M.', 'Gus H.', 'Hal J.', 'Ivy N.', 'Jo Q.', 'Kit S.', 'Lou V.', 'Max Z.'];
function withReviews(vertical, n, { profile = GOOGLE, badge = null } = {}) {
  const c = structuredClone(presetFor(vertical));
  c.testimonials = {
    ...c.testimonials,
    items: Array.from({ length: n }, (_, k) => ({ q: `Review number ${k + 1} words.`, a: NAMES[k], r: '', stars: 5 })),
  };
  c.images = { ...c.images, testimonials: { ...(c.images?.testimonials ?? {}), avatars: [] } };
  c.extensions = { ...c.extensions, reviewBadge: badge, profiles: profile ? [{ kind: 'google', url: profile }] : [] };
  return c;
}
function withServices(vertical, n) {
  const c = structuredClone(presetFor(vertical));
  const base = c.services.items[0];
  c.services = { ...c.services, items: Array.from({ length: n }, (_, k) => ({ ...base, t: `Service ${k + 1}`, slug: `service-${k + 1}`, d: 'Words.' })) };
  c.servicePages = [];
  return c;
}

// ── The rules, as data ────────────────────────────────────────────────────────

test('shownReviews keeps real reviews only, in order, with their original index, at most 12', () => {
  const items = [{ q: '' }, ...Array.from({ length: 15 }, (_, k) => ({ q: `r${k}` }))];
  const shown = shownReviews(items);
  assert.equal(REVIEWS_MAX, 12);
  assert.equal(shown.length, 12);
  assert.equal(shown[0].i, 1, 'a blank review never shifts the edit paths');
  assert.equal(shown[0].t.q, 'r0');
  assert.equal(shown[11].t.q, 'r11');
  assert.deepEqual(shownReviews(undefined), []);
  assert.deepEqual(chunk([1, 2, 3, 4, 5, 6, 7], 3), [[1, 2, 3], [4, 5, 6], [7]]);
});

test('homeServices caps only the home page, and counts all of them for the button', () => {
  const refs = Array.from({ length: 15 }, (_, k) => k);
  assert.deepEqual(homeServices(refs, 6, true), { shown: refs.slice(0, 6), more: 15 });
  assert.deepEqual(homeServices(refs, 6, false), { shown: refs, more: 0 }, 'the Services page lists every one');
  assert.deepEqual(homeServices(refs.slice(0, 4), 6, true), { shown: refs.slice(0, 4), more: 0 }, 'no button when all fit');
  assert.deepEqual(homeServices(refs.slice(0, 6), 6, true), { shown: refs.slice(0, 6), more: 0 });
});

test('avatars: the first initial, a colour steady per first name, derived from the palette', () => {
  assert.equal(avatarInitial('dana p.'), 'D');
  assert.equal(avatarInitial('  Élodie'), 'É');
  assert.equal(avatarInitial(''), '?');
  assert.equal(avatarSlot('Dana P.'), avatarSlot('dana'), 'same first name, same colour');
  const slots = new Set(NAMES.map(avatarSlot));
  assert.ok(slots.size >= 5, `names spread over the colours (${slots.size} of ${AVATAR_HUES})`);
  for (const n of NAMES) {
    const c = avatarColor(n);
    assert.match(c, /^oklch\(from var\(--accent\) 0\.48 /, 'a fixed darkness turned from the palette accent');
    assert.doesNotMatch(c, /#[0-9a-f]{3,8}\b/i, 'never a fixed hex');
  }
});

test('the shared files ship to client repos byte for byte', () => {
  for (const f of ['sectionCaps.ts', 'ReviewPager.tsx', 'SeeAllServices.tsx', 'ReviewCardLink.tsx']) {
    assert.equal(read(path.join(OPS, 'template/src/lib', f)), read(path.join(CONSOLE, 'src/lib', f)), `${f} differs between console and template`);
  }
  assert.doesNotMatch(read(path.join(CONSOLE, 'src/lib/sectionCaps.ts')), /^import /m, 'sectionCaps.ts imports nothing');
});

// ── Wiring: only the home page caps ───────────────────────────────────────────

test('the export hands `home` to the home page services sections only', () => {
  for (const name of Object.keys(HOME_SERVICES)) {
    assert.equal(sectionSlugAttrs({ pageType: 'home', route: '' }, name), ' home', name);
    assert.equal(sectionSlugAttrs({ pageType: 'services', route: 'services' }, name), '', `${name} on /services lists every service`);
  }
  assert.equal(sectionSlugAttrs({ pageType: 'home', route: '' }, 'HvacReviews'), '');
  // The Studio renders the home page the same way.
  const compose = read(path.join(CONSOLE, 'src/app/c/[slug]/build/compose-page.tsx'));
  for (const name of Object.keys(HOME_SERVICES)) assert.match(compose, new RegExp(`  ${name}: \\(p\\) => <${name} \\{\\.\\.\\.p\\} home />`), `${name}: the Studio preview is not capped`);
});

test('every template\'s home services section has a cap', () => {
  const src = read(path.join(CONSOLE, 'src/app/c/[slug]/build/vertical-templates.tsx'));
  const homes = [...src.matchAll(/page\('home', '[^']+', \[([\s\S]*?)\]\)/g)].map((m) => m[1]);
  assert.equal(homes.length, 11, 'eleven templates');
  for (const body of homes) {
    const name = body.match(/S\('services', '(\w+)'\)/)?.[1];
    assert.ok(name && HOME_SERVICES[name], `${name}: no home cap`);
  }
});

// ── Rendered: services ────────────────────────────────────────────────────────

for (const [T, vertical] of TEMPLATES) {
  const rel = `services/${T}Services.tsx`;
  test(`${rel}: the home page shows at most ${HOME_SERVICES[`${T}Services`]}, then a button to /services`, async () => {
    const cap = HOME_SERVICES[`${T}Services`];
    const shownSlugs = (h, c) => serviceSlugs(c).filter((s) => h.includes(`id="${s}"`)).length;

    const many = withServices(vertical, 15);
    const home = await render(rel, { content: many, home: true });
    assert.equal(shownSlugs(home, many), cap, 'home shows the cap');
    assert.match(decode(home), /<a [^>]*href="\/services"[^>]*>See all 15 services/, 'the button to the rest');

    const page = await render(rel, { content: many });
    assert.equal(shownSlugs(page, many), 15, '/services lists every service');
    assert.doesNotMatch(page, /See all \d+ services/);

    const few = withServices(vertical, 4);
    const homeFew = await render(rel, { content: few, home: true });
    assert.equal(shownSlugs(homeFew, few), 4);
    assert.doesNotMatch(homeFew, /See all \d+ services/, 'no button when every service shows');
  });
}

// ── Rendered: reviews ─────────────────────────────────────────────────────────

const quotes = (h) => (h.match(/Review number \d+ words\./g) ?? []).length;
const avatars = (h) => (h.match(/linear-gradient\(oklch\(from var\(--accent\)/g) ?? []).length;
const hasPager = (h) => /aria-label="Next reviews"/.test(h) && /aria-label="Previous reviews"/.test(h);

for (const [T, vertical] of TEMPLATES) {
  const rel = `testimonials/${T}Reviews.tsx`;
  test(`${rel}: up to 12 reviews in place, paged, each with an initial avatar`, async () => {
    const one = await render(rel, { content: withReviews(vertical, 1) });
    assert.equal(quotes(one), 1);
    assert.ok(!hasPager(one), 'one review: no pager');
    assert.ok(avatars(one) >= 1, 'the reviewer has an avatar');

    const three = await render(rel, { content: withReviews(vertical, 3) });
    assert.equal(quotes(three), 3, 'every review is on the page');
    assert.ok(avatars(three) >= 3);

    const twelve = await render(rel, { content: withReviews(vertical, 12) });
    assert.equal(quotes(twelve), 12, 'all twelve reviews');
    assert.ok(hasPager(twelve), 'twelve reviews: previous and next');
    assert.ok(avatars(twelve) >= 12);

    const fifteen = await render(rel, { content: withReviews(vertical, 15) });
    assert.equal(quotes(fifteen), 12, 'never more than twelve');
    assert.ok(!fifteen.includes('Review number 13 words.'));
  });

  test(`${rel}: the button to every review shows only with a real link, "on Google" only for Google's`, async () => {
    const google = decode(await render(rel, { content: withReviews(vertical, 3) }));
    assert.match(google, new RegExp(`<a [^>]*href="${GOOGLE}"[^>]*>See all reviews on Google`), 'a Google link: the Google button');
    const none = decode(await render(rel, { content: withReviews(vertical, 3, { profile: null }) }));
    assert.doesNotMatch(none, /See all reviews/, 'no link: no button');
    const yelp = decode(await render(rel, { content: withReviews(vertical, 3, { profile: null, badge: { rating: 4.9, count: 40, url: YELP } }) }));
    assert.match(yelp, /See all reviews/);
    assert.doesNotMatch(yelp, /See all reviews on Google/, 'never says Google for another site');
  });
}

test('pages stack in one place and fade, with no motion under reduced motion', () => {
  const s = read(path.join(CONSOLE, 'src/lib/ReviewPager.tsx'));
  assert.match(s, /\[grid-area:1\/1\]/, 'every page in one grid cell, so the section never grows');
  assert.match(s, /motion-reduce:transition-none/);
  assert.match(s, /invisible opacity-0/, 'hidden pages leave the tab order');
  assert.match(s, /aria-live="polite"/, 'the new set is announced');
  assert.match(s, /e\.key === 'ArrowLeft'/);
});
