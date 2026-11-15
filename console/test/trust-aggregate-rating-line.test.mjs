// TrustReviewsAggregate's rating line is "Rated by {count}+ customers", word for word, and never
// uses trust.label (Xander, 2026-11-15).
//
// What shipped: the line was `Rated by {count}+ {trust.label ?? 'verified customers'}`. With no
// label it called the reviewers "verified", which no client fact backs. With a label it borrowed
// the certifications heading, so a client labelled "Licensed in Florida" read "Rated by 37+
// Licensed in Florida". trust.label now feeds the certifications heading only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';

import { CONTENT as HVAC } from '../src/data/verticals/hvac.ts';

globalThis.React = React;

function site(label) {
  const c = structuredClone(HVAC);
  c.extensions = { ...c.extensions, reviewBadge: { rating: 4.8, count: 37, url: '' }, trustBadges: ['EPA 608'] };
  c.trust = { ...c.trust, label };
  return c;
}
async function render(content) {
  const mod = await import('../src/components/catalog/trust/TrustReviewsAggregate.tsx');
  return renderToStaticMarkup(React.createElement(mod.default, { content }));
}
const text = (h) => h.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

test('the rating line is "Rated by {count}+ customers", with or without a label', async () => {
  for (const label of [undefined, null, '', 'Licensed in Florida', 'Certified by']) {
    const t = text(await render(site(label)));
    assert.ok(t.includes('Rated by 37+ customers'), `label=${JSON.stringify(label)}: ${t}`);
    assert.doesNotMatch(t, /verified/i, `label=${JSON.stringify(label)}: ${t}`);
    if (label) assert.ok(!t.includes(label), `label=${JSON.stringify(label)} leaked into the rating line: ${t}`);
  }
});

test('the rating branch neither reads trust.label nor offers it for editing', () => {
  // Checked as source: <E> only writes its edit path in the editor, so a render can't see it.
  const src = readFileSync(new URL('../src/components/catalog/trust/TrustReviewsAggregate.tsx', import.meta.url), 'utf8');
  const branch = src.slice(src.indexOf('{review ? ('), src.indexOf(') : ('));
  assert.ok(branch.includes('Rated by'), 'rating branch not found');
  assert.doesNotMatch(branch, /label/, branch);
});
