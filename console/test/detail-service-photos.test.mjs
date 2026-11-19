// Car detailing's home services cards each show that service's photo (Xander, 2026-11-19: "each of
// these cards should have its own image with it. These will be the first image provided by a client
// for that specific service"). The photo is services.items[i].image: the client's first photo of the
// service (Intake › Photos, Services › Photos, and the onboarding form's photo 1), or, with none,
// the stock stand-in fillImagePlaceholders gives that slot in the Studio preview and the export
// alike. Through <CoverImage>: the pipeline's srcset, lazy, with width and height. No invented photos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { presetFor } from '../src/lib/verticals.ts';
import { fillImagePlaceholders } from '../src/data/image-placeholders.ts';

globalThis.React = React;

async function html(content) {
  const mod = await import('../src/components/catalog/services/DetailServices.tsx');
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, { content }));
}
const site = (images) => {
  const c = structuredClone(presetFor('car-detailing'));
  c.services.items = c.services.items.slice(0, 2).map((it, i) => ({ ...it, image: images[i] ?? null }));
  return c;
};
const cards = (h) => h.split(/<(?:a|div) id="/).slice(1);

test("a card shows its service's own photo through the pipeline, lazy, with width and height", async () => {
  const h = await html(site([{ url: '/img/c000000000000001', alt: 'Interior detail in Orlando' }, null]));
  const [first, second] = cards(h);
  assert.match(first, /srcSet="\/img\/c000000000000001-640\.webp/, 'the responsive srcset');
  const img = first.match(/<img [^>]*>/)[0];
  assert.match(img, /alt="Interior detail in Orlando"/);
  assert.match(img, /loading="lazy"/);
  assert.match(img, /width="\d+"/);
  assert.match(img, /height="\d+"/);
  assert.doesNotMatch(second, /<img /, 'no photo, no image (and nothing invented)');
});

test('with no client photo, the card shows the same stand-in the Studio and the export give the slot', async () => {
  const { content, filled } = fillImagePlaceholders(site([null, null]), 'car-detailing');
  assert.ok(filled.includes('services.items.0.image'), 'the stand-in is fillImagePlaceholders\'s, marked as filled');
  const h = await html(content);
  assert.ok(h.includes(content.services.items[0].image.url.replace(/&/g, '&amp;').split('?')[0]), 'the stand-in drawn on the card');
});

test("a client's photo is never replaced by a stand-in", async () => {
  const { content, filled } = fillImagePlaceholders(site([{ url: '/img/c000000000000001', alt: 'Interior' }, null]), 'car-detailing');
  assert.equal(content.services.items[0].image.url, '/img/c000000000000001');
  assert.ok(!filled.includes('services.items.0.image'));
});
