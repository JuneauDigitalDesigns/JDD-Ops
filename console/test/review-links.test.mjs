// Review sections link to the business's Google Business Profile and to each review (2026-11-25).
// The data was always there: Testimonial.source / sourceUrl and extensions.reviewBadge.url /
// extensions.profiles. Only TrustBadges ever linked the badge; no review card linked its review.
//
// Wording approved word for word:
//   R1  "See all reviews on Google" when the link is Google's, otherwise "See all reviews"
//   R2  "Read on Google" / "Read on Yelp" / "Read on Facebook" by source; "Read the review" otherwise
//   R3  aria-label "Read {author}'s review on Google" (Yelp, Facebook), or "Read {author}'s review";
//       with no author, the R2 cue
//
// ONE helper (lib/reviewLinks.ts) decides every link and every word, and lib/ReviewCardLink.tsx
// draws them. Both are byte-identical in the console and the template. Every review section must use
// them, found by scanning the catalog, so a new review component without links fails here. The real
// components are rendered, on the live site and inside the Studio's editing preview, where a link
// must not navigate or sit over the words being edited.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  isGoogleUrl, profileLinkText, profileReviewsLink, reviewCue, reviewLinkFor, reviewLinkLabel,
} from '../src/lib/reviewLinks.ts';
import { reviewMeta } from '../src/lib/serviceLinks.ts';
import { presetFor } from '../src/lib/verticals.ts';

globalThis.React = React;
// The Studio's EditProvider, loaded the way the catalog components load '@/lib/editable' under tsx
// (as CommonJS, this package has no "type": "module"). An ESM import of the same file is a second
// module with its own context, and the components would never see the provider.
const { EditProvider } = createRequire(import.meta.url)('../src/lib/editable.tsx');

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OPS = path.join(CONSOLE, '..');
const CATALOG = path.join(CONSOLE, 'src/components/catalog');
const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');

const REVIEW = 'https://g.page/r/review-abc';
const BADGE = 'https://g.page/r/badge-xyz';
const PROFILE = 'https://maps.app.goo.gl/profile123';

// ── The helper's rules ─────────────────────────────────────────────────────────

test('a review links only to a real address with a path: a bare host is no link', () => {
  const cases = [
    ['https://g.page/r/abc', 'https://g.page/r/abc'],
    ['  https://www.yelp.com/biz/peak-air?hrid=1  ', 'https://www.yelp.com/biz/peak-air?hrid=1'],
    ['http://www.facebook.com/peak/reviews', 'http://www.facebook.com/peak/reviews'],
    ['https://maps.app.goo.gl/', null],
    ['https://maps.app.goo.gl', null],
    ['https://www.google.com/?q=peak', null],
    ['javascript:alert(1)', null],
    ['ftp://example.com/review', null],
    ['https://g.page/r/a b', null],
    ['g.page/r/abc', null],
    ['', null],
  ];
  for (const [url, want] of cases) assert.equal(reviewLinkFor({ sourceUrl: url }), want, JSON.stringify(url));
  assert.equal(reviewLinkFor({}), null);
  assert.equal(reviewLinkFor(null), null);
  assert.equal(reviewLinkFor({ sourceUrl: 42 }), null);
});

test("the source link under a reviewer's name follows the same rule as the card", () => {
  assert.equal(reviewMeta({ source: 'google', sourceUrl: 'https://maps.app.goo.gl/' }).sourceUrl, '', 'a bare host linked the name to Maps');
  assert.equal(reviewMeta({ source: 'google', sourceUrl: REVIEW }).sourceUrl, REVIEW);
});

test("the section links to the rating badge's own link first, then the Google Business Profile", () => {
  const profiles = [{ kind: 'facebook', url: 'https://www.facebook.com/peak' }, { kind: 'google', url: PROFILE }];
  assert.equal(profileReviewsLink({ reviewBadge: { rating: 4.9, count: 80, url: BADGE }, profiles }), BADGE, 'reviewBadge.url beats the profile');
  assert.equal(profileReviewsLink({ reviewBadge: { rating: 4.9, count: 80, url: 'https://maps.app.goo.gl/' }, profiles }), PROFILE, 'a bare-host badge falls back to the profile');
  assert.equal(profileReviewsLink({ reviewBadge: null, profiles }), PROFILE);
  assert.equal(profileReviewsLink({ reviewBadge: null, profiles: [{ kind: 'facebook', url: 'https://www.facebook.com/peak' }] }), null, 'only the Google profile');
  assert.equal(profileReviewsLink({ profiles: [{ kind: 'google', url: 'https://www.google.com/search?q=peak+air' }] }), null, 'never a Google search page');
  assert.equal(profileReviewsLink({ profiles: [{ kind: 'google', url: 'https://g.page/' }] }), null);
  assert.equal(profileReviewsLink({}), null);
  assert.equal(profileReviewsLink(undefined), null);
});

test('isGoogleUrl: google.com and its subdomains, and Google short links, nothing else', () => {
  for (const u of ['https://google.com/maps/x', 'https://www.google.com/maps/place/x', 'https://search.google.com/local/reviews?placeid=1', 'https://maps.app.goo.gl/abc', 'https://goo.gl/maps/abc', 'https://g.page/r/abc', 'https://g.co/kgs/abc']) {
    assert.equal(isGoogleUrl(u), true, u);
  }
  for (const u of ['https://www.yelp.com/biz/x', 'https://notgoogle.com/x', 'https://google.com.evil.io/x', 'https://www.facebook.com/x', 'not a url', '', undefined]) {
    assert.equal(isGoogleUrl(u), false, String(u));
  }
});

test('R1: "See all reviews on Google" for a Google link, otherwise "See all reviews"', () => {
  assert.equal(profileLinkText(PROFILE), 'See all reviews on Google');
  assert.equal(profileLinkText('https://www.google.com/maps/place/peak'), 'See all reviews on Google');
  assert.equal(profileLinkText('https://www.yelp.com/biz/peak'), 'See all reviews');
});

test('R2 and R3: the cue and the accessible name by source, word for word', () => {
  const rows = [
    ['google', 'Read on Google', "Read Dana P.'s review on Google"],
    ['yelp', 'Read on Yelp', "Read Dana P.'s review on Yelp"],
    ['facebook', 'Read on Facebook', "Read Dana P.'s review on Facebook"],
    ['client', 'Read the review', "Read Dana P.'s review"],
    ['other', 'Read the review', "Read Dana P.'s review"],
    [undefined, 'Read the review', "Read Dana P.'s review"],
  ];
  for (const [source, cue, label] of rows) {
    const t = { a: 'Dana P.', source, sourceUrl: REVIEW };
    assert.equal(reviewCue(t), cue, String(source));
    assert.equal(reviewLinkLabel(t), label, String(source));
  }
  // The source names the platform even when the link is somewhere else.
  assert.equal(reviewCue({ source: 'google', sourceUrl: 'https://www.yelp.com/biz/x' }), 'Read on Google');
  // No author: the label is the cue.
  assert.equal(reviewLinkLabel({ a: '  ', source: 'yelp' }), 'Read on Yelp');
  assert.equal(reviewLinkLabel({ source: 'client' }), 'Read the review');
});

test('the helper and the link component ship to client repos byte for byte', () => {
  for (const f of ['reviewLinks.ts', 'ReviewCardLink.tsx']) {
    const a = readFileSync(path.join(CONSOLE, 'src/lib', f));
    assert.ok(a.equals(readFileSync(path.join(OPS, 'template/src/lib', f))), `${f} differs between console and template`);
  }
  assert.doesNotMatch(readFileSync(path.join(CONSOLE, 'src/lib/reviewLinks.ts'), 'utf8'), /^import /m, 'reviewLinks.ts imports nothing');
});

// ── Every review section uses them ─────────────────────────────────────────────

function catalogFiles() {
  const out = [];
  for (const dir of readdirSync(CATALOG, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    for (const f of readdirSync(path.join(CATALOG, dir.name))) if (f.endsWith('.tsx')) out.push(`${dir.name}/${f}`);
  }
  return out;
}
const src = (rel) => readFileSync(path.join(CATALOG, rel), 'utf8');

test('every catalog component that draws reviews links them, and the section to all reviews', () => {
  const files = catalogFiles();
  // A review section is any component that reads the reviews: every testimonials component, and
  // anything that reads testimonials.items or a service's or town's reviews.
  const review = files.filter((rel) => rel.startsWith('testimonials/') || /testimonials\.items|serviceProof\(|townReviews\(/.test(src(rel)));
  for (const want of [
    'testimonials/DetailReviews.tsx', 'testimonials/HvacReviews.tsx', 'testimonials/LawnReviews.tsx', 'testimonials/PlumbingReviews.tsx',
    'testimonials/RoofingReviews.tsx', 'testimonials/WashReviews.tsx', 'testimonials/TestimonialsGrid.tsx', 'testimonials/TestimonialsCarousel.tsx',
    'testimonials/TestimonialsMarquee.tsx', 'services/HvacServiceDetail.tsx', 'services/DetailServiceDetail.tsx', 'trust/HvacTownBody.tsx',
  ]) assert.ok(review.includes(want), `${want} is not found as a review section`);
  assert.ok(review.length >= 21, `only ${review.length} review sections found`);
  for (const rel of review) {
    const s = src(rel);
    assert.match(s, /sharedDeps: \[[^\]]*'@\/lib\/ReviewCardLink'/, `${rel}: the export does not carry ReviewCardLink`);
    assert.match(s, /sharedDeps: \[[^\]]*'@\/lib\/reviewLinks'/, `${rel}: the export does not carry reviewLinks`);
    if (/<TownBody\b/.test(s)) continue; // drawn by lib/TownPage.tsx, checked below
    assert.match(s, /from '@\/lib\/ReviewCardLink'/, `${rel}: does not import the review links`);
    assert.match(s, /<ReviewCardLink\b/, `${rel}: its review cards do not link to the review`);
    assert.match(s, /<ProfileReviewsLink\b/, `${rel}: no link to all of the business's reviews`);
  }
  for (const side of ['console/src/lib/TownPage.tsx', 'template/src/lib/TownPage.tsx']) {
    const s = readFileSync(path.join(OPS, side), 'utf8');
    assert.match(s, /<ReviewCardLink\b/, side);
    assert.match(s, /<ProfileReviewsLink\b/, side);
  }
  // The aggregate band links to the reviews it counts.
  assert.match(src('trust/TrustReviewsAggregate.tsx'), /<ProfileReviewsLink\b/);
  assert.match(src('trust/TrustReviewsAggregate.tsx'), /sharedDeps: \[[^\]]*'@\/lib\/ReviewCardLink'/);
});

test('no review component writes its own link words or its own link rule', () => {
  for (const rel of catalogFiles()) {
    const s = src(rel);
    assert.doesNotMatch(s, /See all reviews|Read on (Google|Yelp|Facebook)|Read the review/, `${rel}: link words belong to lib/reviewLinks.ts`);
    assert.doesNotMatch(s, /\.sourceUrl\b/, `${rel}: a review's link is lib/reviewLinks.ts reviewLinkFor`);
  }
});

// ── Rendered ───────────────────────────────────────────────────────────────────

const SLUG = 'review-service';
const TOWN = 'Maitland';

/** A site with a linked Google review, a review whose link is a bare host, and the client's own. */
function site(vertical, { badge = null, profile = PROFILE } = {}) {
  const c = structuredClone(presetFor(vertical));
  c.services.items = [{ ...c.services.items[0], slug: SLUG }, ...c.services.items.slice(1)];
  c.servicePages = [SLUG];
  c.areaPages = [{ town: TOWN, slug: 'maitland', spokes: [] }];
  c.testimonials = { ...c.testimonials, items: [
    { q: 'Quiet, tidy and on time.', a: 'Dana P.', r: '', stars: 5, source: 'google', sourceUrl: REVIEW, town: TOWN, service: SLUG },
    { q: 'Fair price and clean work.', a: 'Lee R.', r: '', stars: 5, source: 'yelp', sourceUrl: 'https://maps.app.goo.gl/', town: TOWN, service: SLUG },
    { q: 'We would hire them again.', a: 'Sam T.', r: '', stars: 5, source: 'client', town: TOWN, service: SLUG },
  ] };
  c.extensions = {
    ...c.extensions,
    serviceArea: ['Winter Park', TOWN],
    reviewBadge: badge,
    profiles: profile ? [{ kind: 'google', url: profile }] : [],
  };
  return c;
}

async function component(rel) {
  const mod = await import(`../src/components/catalog/${rel}`);
  return mod.default?.default ?? mod.default;
}
async function render(rel, props, { editing = false } = {}) {
  const el = React.createElement(await component(rel), props);
  return renderToStaticMarkup(editing ? React.createElement(EditProvider, { setField: () => {} }, el) : el);
}

const TRADES = [
  ['hvac', 'Hvac'], ['plumbing', 'Plumbing'], ['lawn-care', 'Lawn'], ['roofing', 'Roofing'], ['car-detailing', 'Detail'], ['pressure-washing', 'Wash'],
];
const SECTIONS = [
  ...TRADES.map(([v, T]) => [`testimonials/${T}Reviews.tsx`, v, {}]),
  ...['TestimonialsGrid', 'TestimonialsCarousel', 'TestimonialsMarquee'].map((n) => [`testimonials/${n}.tsx`, 'hvac', {}]),
  ...TRADES.map(([v, T]) => [`services/${T}ServiceDetail.tsx`, v, { serviceSlug: SLUG }]),
  ...TRADES.map(([v, T]) => [`trust/${T}TownBody.tsx`, v, { townSlug: 'maitland' }]),
];

const reviewAnchor = new RegExp(`<a [^>]*href="${esc(REVIEW)}"[^>]*>`, 'g');

for (const [rel, vertical, props] of SECTIONS) {
  test(`${rel}: the linked review is a whole-card link, the rest are as before, and the section links to all reviews`, async () => {
    const h = await render(rel, { content: site(vertical), ...props });
    assert.ok(text(h).includes('Quiet, tidy and on time.'), 'the review does not render');
    const cards = [...h.matchAll(reviewAnchor)].map((m) => decode(m[0])).filter((a) => a.includes('aria-label'));
    assert.equal(cards.length, 1, 'one card link to the review');
    const a = cards[0];
    assert.match(a, /target="_blank"/);
    assert.match(a, /rel="noopener nofollow"/);
    assert.match(a, /aria-label="Read Dana P\.'s review on Google"/);
    assert.match(a, /after:absolute after:inset-0/, 'the link covers the whole card');
    assert.match(text(h), /Read on Google/);
    assert.doesNotMatch(text(h), /Read on Yelp|Read the review/, 'a review without a real link draws no cue');
    assert.doesNotMatch(h, /href="https:\/\/maps\.app\.goo\.gl\/"/, 'a bare host is never linked');
    assert.match(h, new RegExp(`<a [^>]*href="${esc(PROFILE)}"[^>]*>See all reviews on Google`), 'the section links to the profile');
  });

  test(`${rel}: in the Studio's editing preview nothing is a link and nothing covers the words`, async () => {
    const h = await render(rel, { content: site(vertical), ...props }, { editing: true });
    assert.ok(text(h).includes('Quiet, tidy and on time.'));
    // The card link is gone. (The platform's name under a reviewer, lib/TownPage.tsx ReviewDetails,
    // stays the small link it always was: it covers nothing, and the preview frame cancels every
    // link click, preview-links-inert.test.mjs.)
    assert.doesNotMatch(h, /<a [^>]*aria-label="Read /, 'a card link in the editor');
    assert.doesNotMatch(h, new RegExp(`href="${esc(PROFILE)}"`), 'a profile link in the editor');
    assert.doesNotMatch(h, /after:absolute after:inset-0/, 'an overlay over the editable words');
    assert.match(text(h), /Read on Google/, 'the cue still shows, as plain text');
  });

  test(`${rel}: no link anywhere when there is nothing to link to`, async () => {
    const c = site(vertical, { profile: null });
    for (const t of c.testimonials.items) delete t.sourceUrl;
    const h = await render(rel, { content: c, ...props });
    assert.doesNotMatch(text(h), /See all reviews|Read on |Read the review/);
    assert.doesNotMatch(h, /after:absolute after:inset-0/);
  });
}

for (const [rel, vertical] of [...TRADES.map(([v, T]) => [`testimonials/${T}Reviews.tsx`, v]), ['trust/TrustReviewsAggregate.tsx', 'hvac']]) {
  test(`${rel}: with a rating badge, its own link wins and sits with the rating`, async () => {
    const h = await render(rel, { content: site(vertical, { badge: { rating: 4.8, count: 120, url: BADGE } }) });
    assert.match(h, new RegExp(`<a [^>]*href="${esc(BADGE)}"[^>]*>See all reviews on Google`));
    assert.doesNotMatch(h, new RegExp(`href="${esc(PROFILE)}"`), 'the badge link beats the profile');
    const yelp = await render(rel, { content: site(vertical, { badge: { rating: 4.8, count: 120, url: 'https://www.yelp.com/biz/peak' } }) });
    assert.match(yelp, /<a [^>]*href="https:\/\/www\.yelp\.com\/biz\/peak"[^>]*>See all reviews</);
    assert.doesNotMatch(yelp, /See all reviews on Google/, 'R1: only a Google link says Google');
  });
}
