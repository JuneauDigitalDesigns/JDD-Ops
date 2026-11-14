// The intake's "Insured" tick (Xander approved the wording word for word, 2026-11-14).
//
// The site says "Licensed & insured" only for a client marked insured (test/insured-claim.test.mjs).
// This is where the operator marks it: a checkbox in the Business step's Contact & hours card,
// directly under the License row, saved as extensions.insured. It starts unticked, and unticked is
// an answer (not insured), so it never counts as a missing fact.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { InsuredTick } from '../src/components/wizard/intake/ui.tsx';
import { BUSINESS_GROUPS } from '../src/lib/intake-todo.ts';

globalThis.React = React;

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const LABEL = 'Insured';
const HINT = 'Ticked: the site says "Licensed & insured" beside the license number';

const html = (value) => renderToStaticMarkup(React.createElement(InsuredTick, { value, onSave: () => {} }));
const plain = (h) => h.replace(/<[^>]+>/g, '\n').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

test('the tick carries the approved label and hint, word for word', () => {
  const lines = plain(html(undefined)).split('\n').map((s) => s.trim()).filter(Boolean);
  assert.deepEqual(lines, [LABEL, HINT]);
});

test('it is a checkbox, unticked unless extensions.insured is true', () => {
  for (const v of [undefined, null, false, 'yes', 1]) {
    const h = html(v);
    assert.match(h, /<input[^>]*type="checkbox"/, String(v));
    assert.doesNotMatch(h, /\schecked=""/, String(v));
  }
  assert.match(html(true), /<input[^>]*\schecked=""/);
});

test('ticking saves true, unticking saves false', () => {
  const saved = [];
  const el = InsuredTick({ value: false, onSave: (v) => saved.push(v) });
  const find = (n) => {
    if (!n || typeof n !== 'object') return null;
    if (n.type === 'input') return n;
    for (const c of [].concat(n.props?.children ?? [])) { const f = find(c); if (f) return f; }
    return null;
  };
  const input = find(el);
  assert.ok(input, 'an input');
  input.props.onChange({ target: { checked: true } });
  input.props.onChange({ target: { checked: false } });
  assert.deepEqual(saved, [true, false]);
});

test('the Business step shows it directly under the License row, saving extensions.insured', () => {
  const s = read(path.join(CONSOLE, 'src/components/wizard/intake/BusinessStep.tsx'));
  assert.match(s, /f\.path === 'brand\.license' && \(\s*<InsuredTick\b[^>]*value=\{getPath\(content, 'extensions\.insured'\)\}[^>]*onSave=\{\(v\) => setField\('extensions\.insured', v\)\}/);
});

test('it is not a checklist fact: unticked is an answer, not a gap', () => {
  const paths = BUSINESS_GROUPS.flatMap((g) => g.fields.map((f) => f.path));
  assert.ok(paths.includes('brand.license'));
  assert.ok(!paths.includes('extensions.insured'));
});
