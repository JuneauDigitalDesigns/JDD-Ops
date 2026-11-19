// A business name stays on one line beside its logo (Xander, 2026-11-19, on car detailing: with a
// logo the name "has been pushed and squeezed together so that AutoBridge Car is on one line and then
// detailing is right underneath it"). The brand link was the only thing in the nav row allowed to
// shrink, and the logo tile inside it never did, so the name gave way instead. Measured in a browser
// with a 300x90 logo and "Autobridge Car Detailing": car detailing and plumbing wrapped at 1024 to
// 1440px, HVAC at 1024px.
//
// Now the logo tile gives way (narrowing to its square, the logo shrinking inside it) and every trade
// nav keeps the name on one line from lg up. On a phone the name may still wrap.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { BrandBox } from '../src/lib/BrandBox.tsx';

globalThis.React = React;
const read = (rel) => readFileSync(new URL(`../src/${rel}`, import.meta.url), 'utf8');

test('the logo tile gives way before the name: it can narrow, and the logo shrinks inside it', () => {
  const html = renderToStaticMarkup(React.createElement(BrandBox, {
    content: { images: { footer: { logoImage: '/img/l000000000000001' } } },
    fallback: null,
    radius: 'rounded-[8px]',
  }));
  const tile = html.match(/^<span class="([^"]*)"/)[1].split(/\s+/);
  assert.ok(tile.includes('shrink') && !tile.includes('shrink-0'), tile.join(' '));
  assert.ok(tile.some((c) => /^min-w-\[3\dpx\]$/.test(c)), 'it stops at its square');
  const img = html.match(/<img [^>]*class="([^"]*)"/)[1].split(/\s+/);
  assert.ok(img.includes('max-w-full') && img.includes('object-contain'), img.join(' '));
});

for (const v of ['Hvac', 'Roofing', 'Plumbing', 'Lawn', 'Detail', 'Wash']) {
  test(`${v}Nav keeps the business name on one line from lg up, and never shrinks it there`, () => {
    const src = read(`components/catalog/nav/${v}Nav.tsx`);
    const span = src.match(/<span className="([^"]*)">\s*<E p="brand\.name">/)?.[1] ?? '';
    const cls = span.split(/\s+/);
    assert.ok(cls.includes('lg:whitespace-nowrap'), `${v}Nav: ${span}`);
    assert.ok(cls.includes('lg:shrink-0'), `${v}Nav: ${span}`);
  });
}
