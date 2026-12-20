// The owner's photo and the crew or truck photo (@jdd/schema v1.51.0, Xander, 2026-12-20): the
// business's own proof, the client's photo or nothing ("Hero only, labelled").
// - Every About that names the owner shows their photo beside the name, when there is one.
// - With no About photo, the crew or truck photo takes its place.
// - The export's image pipeline encodes both, like every other photo place.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { presetFor } from '../src/lib/verticals.ts';

globalThis.React = React;

const ABOUT = new URL('../src/components/catalog/about/', import.meta.url);

async function render(name, content) {
  const mod = await import(new URL(`${name}.tsx`, ABOUT).href);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, { content }));
}

function site({ owner = '', crew = '', about = '', name = 'Dana Ruiz' } = {}) {
  const c = structuredClone(presetFor('hvac'));
  c.extensions = { ...c.extensions, ownerName: name };
  c.images = { ...c.images, about: { feature: about }, owner: { portrait: owner }, crew: { photo: crew } };
  return c;
}

const OWNER_SECTIONS = readdirSync(ABOUT)
  .filter((f) => f.endsWith('.tsx'))
  .map((f) => f.replace(/\.tsx$/, ''))
  .filter((n) => /extensions\.ownerName/.test(readFileSync(new URL(`${n}.tsx`, ABOUT), 'utf8')));

test('every About that names the owner shows their photo beside the name', async () => {
  assert.ok(OWNER_SECTIONS.length >= 13, OWNER_SECTIONS.join(', '));
  for (const n of OWNER_SECTIONS) {
    const html = await render(n, site({ owner: 'https://cdn.example/owner-dana.jpg' }));
    assert.match(html, /<img[^>]*alt="Dana Ruiz"[^>]*src="[^"]*owner-dana|<img[^>]*src="[^"]*owner-dana[^>]*alt="Dana Ruiz"/, `${n}: the owner's photo, named`);
  }
});

test('with no owner photo, the name shows alone; with no name, no photo is drawn', async () => {
  for (const n of OWNER_SECTIONS) {
    assert.doesNotMatch(await render(n, site()), /owner-dana/, n);
    const unnamed = await render(n, site({ owner: 'https://cdn.example/owner-dana.jpg', name: '' }));
    assert.doesNotMatch(unnamed, /owner-dana/, `${n}: a face with no name is not drawn`);
  }
});

test('with no About photo, the crew or truck photo takes its place; the About photo wins when both are given', async () => {
  for (const n of ['HvacAbout', 'HvacFrameAbout', 'WashAbout', 'PlumbingDeskAbout', 'LawnPlanBarAbout']) {
    assert.match(await render(n, site({ crew: 'https://cdn.example/truck.jpg' })), /truck\.jpg/, n);
    const both = await render(n, site({ crew: 'https://cdn.example/truck.jpg', about: 'https://cdn.example/about.jpg' }));
    assert.match(both, /about\.jpg/, n);
    assert.doesNotMatch(both, /truck\.jpg/, n);
  }
});

test('the export pipeline encodes the owner and crew photos', () => {
  const src = readFileSync(new URL('../src/lib/image-pipeline.ts', import.meta.url), 'utf8');
  assert.match(src, /ratioKey: 'aboutFeature', get: \(\) => owner\.portrait/);
  assert.match(src, /ratioKey: 'work', get: \(\) => crew\.photo/);
});
