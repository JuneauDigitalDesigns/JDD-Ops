// Every trade template's review section opens with a header, and the rating on record takes a
// decimal (Xander, 2026-11-26).
//
// Two bugs that shipped:
//   1. The car-detailing section never drew its title, and the roofing section drew no heading at
//      all without a rating on record (only its panel's fixed "Reviews" label, with one). So a
//      client with no rating entered got a review section with nothing naming it.
//   2. The intake's "Rating on record" Stars box turned each keystroke into a number and showed it
//      back, so typing "4." left "4" and a rating like 4.7 could not be entered at all.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { parseTypedRating, ratingText } from '../src/lib/ratingInput.ts';
import { presetFor } from '../src/lib/verticals.ts';

globalThis.React = React;

const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();

// ── The Stars box ──────────────────────────────────────────────────────────────

test('a typed rating means 0 to 5 with one decimal place; a blank is none', () => {
  assert.equal(parseTypedRating('4.7'), 4.7);
  assert.equal(parseTypedRating('4,7'), 4.7);
  assert.equal(parseTypedRating(' 4.70 '), 4.7);
  assert.equal(parseTypedRating('4.85'), 4.9);
  assert.equal(parseTypedRating('4.'), 4);
  assert.equal(parseTypedRating('.5'), 0.5);
  assert.equal(parseTypedRating('5'), 5);
  assert.equal(parseTypedRating(''), null);
  assert.equal(parseTypedRating('   '), null);
  for (const bad of ['.', '6', '5.1', '-1', '4.7.', 'abc', '4 stars']) {
    assert.equal(parseTypedRating(bad), undefined, `${bad} is not a rating`);
  }
});

test('typing 4.7 one key at a time keeps every keystroke and stores 4.7', () => {
  // The box and the badge, wired exactly as ReviewsStep wires them.
  let stored = null;
  let shown = '';
  for (const key of ['4', '.', '7']) {
    const typed = shown + key;
    const meant = parseTypedRating(typed);
    if (meant !== undefined) stored = meant || null;
    shown = ratingText(typed, stored);
    assert.equal(shown, typed, `after "${typed}" the box shows "${shown}"`);
  }
  assert.equal(stored, 4.7);
  // Leaving the box shows the stored rating.
  assert.equal(ratingText(null, stored), '4.7');
});

test('the box shows the stored rating when the typing no longer matches it', () => {
  assert.equal(ratingText(null, 4.7), '4.7');
  assert.equal(ratingText(null, null), '');
  assert.equal(ratingText(null, 0), '');
  assert.equal(ratingText('4.70', 4.7), '4.70', 'the same rating, as typed');
  assert.equal(ratingText('4.7', 4.8), '4.8', 'changed elsewhere: the stored one');
  assert.equal(ratingText('0', null), '0', '"0" on the way to 0.5 stays');
  assert.equal(ratingText('4.7.', 4.7), '4.7.', 'not a rating yet: as typed, nothing stored');
});

// ── The section header ──────────────────────────────────────────────────────────

const TRADES = [
  ['hvac', 'Hvac'], ['plumbing', 'Plumbing'], ['lawn-care', 'Lawn'], ['roofing', 'Roofing'], ['car-detailing', 'Detail'], ['pressure-washing', 'Wash'],
];
const EYEBROW = 'Customer reviews';
const TITLE = 'What drivers say after we hand back the keys';

function site(vertical, badge) {
  const c = structuredClone(presetFor(vertical));
  c.testimonials = { eyebrow: EYEBROW, title: TITLE, items: [
    { q: 'They did an incredible job with the ceramic coating.', a: 'Bethany A.', r: '', stars: 5, source: 'client' },
    { q: 'Detailed inside and out in under three hours.', a: 'Steve R.', r: '', stars: 5, source: 'client' },
  ] };
  c.extensions = { ...c.extensions, reviewBadge: badge, profiles: [] };
  return c;
}

async function render(T, content) {
  const mod = await import(`../src/components/catalog/testimonials/${T}Reviews.tsx`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, { content }));
}

for (const [vertical, T] of TRADES) {
  test(`${T}Reviews: the title (and the eyebrow, except the Standards on their own proof) heads the section, with or without a rating on record`, async () => {
    for (const badge of [null, { rating: 4.7, count: 120, url: '' }]) {
      const h = await render(T, site(vertical, badge));
      const t = text(h);
      // Ledger (Hvac) and Estimate (Roofing) have no section labels since 2026-12-20 (Xander approved
      // both mockups), and Garden (Lawn), Split panel (Plumbing) and Glass (Detail) on their own proof
      // canvases: the title alone heads it. Every other trade keeps its eyebrow.
      if (['Hvac', 'Roofing', 'Lawn', 'Plumbing', 'Detail'].includes(T)) assert.ok(!t.includes(EYEBROW), `${T}: no section label`);
      else assert.ok(t.includes(EYEBROW), `${T} (${badge ? 'rated' : 'no rating'}): no eyebrow`);
      assert.match(h, /<h2\b[^>]*>[^]*?What[ \u00A0]drivers[ \u00A0]say[ \u00A0]after[ \u00A0]we[ \u00A0]hand[ \u00A0]back[ \u00A0]the[ \u00A0]keys[^]*?<\/h2>/, `${T} (${badge ? 'rated' : 'no rating'}): the title is not the section's heading`);
      // The header comes before the reviews.
      assert.ok(t.indexOf(TITLE) < t.indexOf('They did an incredible job'), `${T}: the title is not above the reviews`);
      if (badge) {
        assert.ok(t.includes('4.7'), `${T}: the rating is missing`);
        assert.match(t, /120\+ verified reviews/, `${T}: the count line is missing`);
        assert.ok(t.indexOf(TITLE) < t.indexOf('120+ verified reviews'), `${T}: the title is not above the rating`);
      } else {
        assert.doesNotMatch(t, /verified reviews/, `${T}: a count line with no rating on record`);
      }
    }
  });
}

test('RoofingReviews: the rating panel has no second "Reviews" label under the heading', async () => {
  const t = text(await render('Roofing', site('roofing', { rating: 4.7, count: 120, url: '' })));
  assert.doesNotMatch(t, /(^|\s)Reviews\s+4\.7/, 'the panel still repeats "Reviews" above the rating');
});
