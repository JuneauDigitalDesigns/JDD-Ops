// Pressure washing's Before and After section (Xander, 2026-11-18). Only the client's real job
// photos; a job with a before photo (@jdd/schema v1.41.0, Project.before) is ONE pair split by the
// clean line, before on the left and after on the right, labelled "Before" and "After"; a job with
// one photo shows it whole; no job photos, no section. Every photo goes through the local-image
// pipeline (<CoverImage>), never a raw URL or a CSS background.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { presetFor } from '../src/lib/verticals.ts';

globalThis.React = React;

const job = (n, extra = {}) => ({
  t: 'Driveway & Sidewalk Cleaning', loc: '', yr: null, scope: '', size: '', caption: `Driveway ${n}`,
  image: { url: `/img/a00000000000000${n}`, alt: `Driveway ${n}` }, ...extra,
});
function site(projects, hidden = false) {
  const c = structuredClone(presetFor('pressure-washing'));
  c.work = { ...c.work, hidden, projects };
  return c;
}
async function html(content) {
  const mod = await import('../src/components/catalog/work/WashWork.tsx');
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, { content }));
}

test('no job photos, or the section hidden: nothing renders', async () => {
  assert.equal(await html(site([])), '');
  assert.equal(await html(site([job(1)], true)), '');
  assert.equal(await html(site([{ ...job(1), image: null }])), '');
});

test('a job with one photo shows it whole: no split, no labels', async () => {
  const h = await html(site([job(1)]));
  assert.equal((h.match(/<img /g) ?? []).length, 1);
  assert.match(h, /srcSet="\/img\/a000000000000001-640\.webp/);
  // The section title "Before and After" is W23; the pair labels are their own spans.
  assert.doesNotMatch(h, />Before<\/span>|>After<\/span>/);
  assert.doesNotMatch(h, /clip-path/);
});

// The lime clean line between the two went in the visual upgrade (Xander, 2026-11-26, Q1: "Remove it
// everywhere"): the pair is split by a plain gap, like every other trade's.
test('a job with a before photo is one pair: before left, after right, a plain gap between', async () => {
  const h = await html(site([job(1, { before: { url: '/img/b000000000000001', alt: 'Driveway 1 stained' } })]));
  const imgs = [...h.matchAll(/<img [^>]*>/g)].map((m) => m[0]);
  assert.equal(imgs.length, 2);
  assert.match(imgs[0], /src="\/img\/b000000000000001-1024\.webp"/, 'the before comes first, on the left');
  assert.match(imgs[0], /alt="Driveway 1 stained"/);
  assert.match(imgs[1], /src="\/img\/a000000000000001-1024\.webp"/, 'then the after');
  assert.match(imgs[1], /alt="Driveway 1"/);
  assert.match(h, /class="absolute inset-0 grid grid-cols-2 gap-1 /, 'two halves split by a plain gap');
  assert.doesNotMatch(h, /clip-path|polygon\(/, 'no diagonal cut, no lime line');
  assert.match(h, />Before<\/span>.*>After<\/span>/, 'labelled Before, then After');
});

test('an uncaptioned before photo takes the job\'s own alt, never invented words', async () => {
  const h = await html(site([job(2, { before: { url: '/img/b000000000000002', alt: '' } })]));
  assert.equal((h.match(/alt="Driveway 2"/g) ?? []).length, 2);
});

test('pairs and single photos sit side by side in one section', async () => {
  const h = await html(site([job(1, { before: { url: '/img/b000000000000001', alt: '' } }), job(2)]));
  assert.equal((h.match(/<figure /g) ?? []).length, 2);
  assert.equal((h.match(/<img /g) ?? []).length, 3);
});
