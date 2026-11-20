// The phone nav rule for every trade (Xander, 2026-11-20, "Approve as shown"): below 640px the bar
// keeps its phone button and its menu button only, and the booking button goes, which leaves the
// monogram room beside the name. Nothing changes at 640px and up. Pressure washing already worked
// this way. The layout itself (nothing overlapping, 360 to 430px, with and without a monogram) is
// nav-groups-never-overlap.test.mjs; this holds the rule.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { presetFor } from '../src/lib/verticals.ts';

globalThis.React = React;
const NAVS = [['DetailNav', 'car-detailing'], ['HvacNav', 'hvac'], ['RoofingNav', 'roofing'], ['LawnNav', 'lawn-care'], ['PlumbingNav', 'plumbing'], ['WashNav', 'pressure-washing']];
const cls = (tag) => (tag.match(/class="([^"]*)"/)?.[1] ?? '').split(/\s+/);

for (const [name, vertical] of NAVS) {
  test(`${name}: on a phone, the phone and menu buttons only, and the monogram`, async () => {
    const c = structuredClone(presetFor(vertical));
    c.images = { ...c.images, nav: { logoImage: '/img/0000000000000a11' } };
    const mod = await import(`../src/components/catalog/nav/${name}.tsx`);
    const html = renderToStaticMarkup(React.createElement(mod.default, { content: c }));
    const actions = html.slice(html.indexOf('data-nav-group="actions"'));
    const booking = actions.match(/<a href="\/contact"[^>]*>/)?.[0];
    if (booking) {
      const b = cls(booking);
      assert.ok(b.includes('hidden') && b.includes('sm:inline-flex'), `${name}: the booking button shows on a phone, ${b.join(' ')}`);
    }
    assert.match(actions, /aria-label="Open menu"/, `${name}: no menu button`);
    assert.match(actions, /<a href="tel:[^"]*"[^>]*aria-label="Call /, `${name}: no phone button`);
    const img = html.lastIndexOf('<img', html.indexOf('src="/img/0000000000000a11-640.webp"'));
    const tile = html.slice(0, img).match(/<span class="[^"]*"[^>]*>$/)?.[0];
    assert.ok(tile, `${name}: no monogram`);
    assert.ok(!cls(tile).includes('hidden'), `${name}: the monogram is hidden on a phone`);
  });
}
