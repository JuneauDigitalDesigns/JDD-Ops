// TrustReviewsAggregate shows no claim line when trust.label is empty (Xander, 2026-11-14).
//
// What shipped: with no review badge, the band headed the client's certification chips with
// `trust.label ?? 'Certified & accredited'`, so a client who gave no label was called accredited.
// The scanner in fixed-claims.test.mjs never saw it: it only checked text with a "word word" run,
// and "Certified & accredited" is joined by "&". Now an empty label (missing, null, or blank) means
// no line at all, and the chips stand alone. No new wording.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { CONTENT as HVAC } from '../src/data/verticals/hvac.ts';

globalThis.React = React;

const BADGES = ['EPA 608', 'NATE'];
function site(label) {
  const c = structuredClone(HVAC);
  c.extensions = { ...c.extensions, reviewBadge: null, trustBadges: BADGES };
  c.trust = { ...c.trust, label };
  return c;
}
async function render(content) {
  const mod = await import('../src/components/catalog/trust/TrustReviewsAggregate.tsx');
  return renderToStaticMarkup(React.createElement(mod.default, { content }));
}
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

test('no label: no claim line, the certifications stand alone', async () => {
  for (const label of [undefined, null, '', '   ']) {
    const html = await render(site(label));
    assert.ok(!/Certified|accredited/i.test(text(html)), `label=${JSON.stringify(label)}: ${text(html)}`);
    assert.doesNotMatch(html, /uppercase tracking-\[0\.18em\]/, `label=${JSON.stringify(label)}: an empty eyebrow line`);
    for (const b of BADGES) assert.ok(text(html).includes(b), `${b} stays`);
  }
});

test("the client's own label still shows", async () => {
  const html = await render(site('Licensed in Florida'));
  assert.ok(text(html).startsWith('Licensed in Florida'), text(html));
});

test('no rating and no certifications: still no band at all', async () => {
  const c = site(null);
  c.extensions.trustBadges = null;
  c.trust.logos = [];
  assert.equal(await render(c), '');
});
