// The lead card's Google rating and review count, drawn like Google's: ★★★★☆ 4.7 · 128 reviews
// (Xander, 2026-11-16).
//
// What each test holds:
//   - five stars that set a whole rating, each labelled "Set rating to N stars", with a partial
//     fill for a decimal (4.7 fills 70% of the fifth star);
//   - arrow keys, Home and End move the rating by whole stars, 1 to 5;
//   - the count steps by one with its arrows, whole numbers, never below 0;
//   - the save rules are unchanged: a blank never saves, an invalid value is refused, and only a
//     changed value is sent;
//   - no placeholder number: an empty field never shows a rating the business doesn't have.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RATING_UI, commitRating, commitReviewCount, starFill, stepReviewCount, stepStars } from '../src/lib/googleRatingInput.ts';
import * as FieldModule from '../src/components/leads/GoogleRatingField.tsx';

globalThis.React = React;
// tsx hands a .tsx default export back wrapped when 'use client' leads the file.
const GoogleRatingField = FieldModule.default?.default ?? FieldModule.default;
const noop = () => {};
const render = (rating, count) => renderToStaticMarkup(React.createElement(GoogleRatingField, { rating, count, onRating: noop, onCount: noop }));
const fills = (html) => [...html.matchAll(/data-fill="([\d.]+)"/g)].map((m) => Number(m[1]));

test('decimals fill part of a star: 4.7 is four full stars and 70% of the fifth', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map((i) => starFill(4.7, i)), [1, 1, 1, 1, 0.7]);
  assert.deepEqual([1, 2, 3, 4, 5].map((i) => starFill(3, i)), [1, 1, 1, 0, 0]);
  assert.deepEqual([1, 2, 3, 4, 5].map((i) => starFill(undefined, i)), [0, 0, 0, 0, 0]);
  const html = render(4.7, 128);
  assert.deepEqual(fills(html), [1, 1, 1, 1, 0.7]);
  assert.match(html, /width:70%/);
});

test('five stars, each a labelled radio that sets a whole rating', () => {
  const html = render(4.7, 128);
  assert.match(html, /role="radiogroup" aria-label="Google rating"/);
  for (let i = 1; i <= 5; i++) assert.ok(html.includes(`aria-label="${RATING_UI.setStars(i)}"`), `star ${i}`);
  assert.equal(RATING_UI.setStars(4), 'Set rating to 4 stars');
  assert.equal(RATING_UI.setStars(1), 'Set rating to 1 star');
  // 4.7 checks the fifth star (rounded), and only that star takes Tab.
  assert.equal((html.match(/aria-checked="true"/g) ?? []).length, 1);
  assert.match(html, /aria-checked="true" aria-label="Set rating to 5 stars"[^>]*tabindex="0"/);
  assert.equal((html.match(/tabindex="0"/g) ?? []).length, 1 + 0, 'one tab stop in the star group');
});

test('arrow keys, Home and End move by whole stars, 1 to 5', () => {
  assert.equal(stepStars(4.7, 'ArrowRight'), 5);
  assert.equal(stepStars(4.7, 'ArrowLeft'), 4);
  assert.equal(stepStars(5, 'ArrowUp'), 5);
  assert.equal(stepStars(1, 'ArrowDown'), 1);
  assert.equal(stepStars(undefined, 'ArrowRight'), 1);
  assert.equal(stepStars(3, 'Home'), 1);
  assert.equal(stepStars(3, 'End'), 5);
  assert.equal(stepStars(3, 'a'), null);
});

test('the review count steps by one, whole numbers, never below 0', () => {
  assert.equal(stepReviewCount(128, 1), 129);
  assert.equal(stepReviewCount(128, -1), 127);
  assert.equal(stepReviewCount(0, -1), 0);
  assert.equal(stepReviewCount(undefined, 1), 1);
  assert.equal(stepReviewCount(undefined, -1), 0);
  const html = render(4.7, 128);
  assert.ok(html.includes(`aria-label="${RATING_UI.more}"`) && html.includes(`aria-label="${RATING_UI.fewer}"`));
  assert.match(html, /value="128"/);
  assert.match(html, />reviews<\/span>/);
  assert.match(render(4.7, 1), />review<\/span>/);
});

test('a blank never saves, an invalid value is refused, only a change is sent', () => {
  // Rating.
  assert.deepEqual(commitRating('', 4.7), { kind: 'keep' });
  assert.deepEqual(commitRating('   ', 4.7), { kind: 'keep' });
  assert.deepEqual(commitRating('4.7', 4.7), { kind: 'keep' });
  assert.deepEqual(commitRating('4.8', 4.7), { kind: 'save', value: 4.8 });
  assert.deepEqual(commitRating('5', undefined), { kind: 'save', value: 5 });
  for (const bad of ['6', '0', '4.75', 'abc']) assert.deepEqual(commitRating(bad, 4.7), { kind: 'refuse' }, bad);
  // Count.
  assert.deepEqual(commitReviewCount('', 128), { kind: 'keep' });
  assert.deepEqual(commitReviewCount('128', 128), { kind: 'keep' });
  assert.deepEqual(commitReviewCount('1,204', 128), { kind: 'save', value: 1204 });
  for (const bad of ['-1', '12.5', 'lots']) assert.deepEqual(commitReviewCount(bad, 128), { kind: 'refuse' }, bad);
});

test('an empty field shows no number: never a rating the business does not have', () => {
  const html = render(undefined, undefined);
  assert.deepEqual(fills(html), []);
  assert.ok(!/placeholder=/.test(html), 'no placeholder number');
  assert.ok(!/aria-checked="true"/.test(html));
  assert.match(html, /value=""/);
});

test('no em-dashes or en-dashes in the new strings', () => {
  const all = Object.values(RATING_UI).map((v) => (typeof v === 'function' ? `${v(1)} ${v(4)}` : v));
  assert.deepEqual(all.filter((s) => /[–—]/.test(s)), []);
});
