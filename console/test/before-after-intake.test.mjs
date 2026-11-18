// The intake's before-photo control (Xander, 2026-11-18). A job's before photo is only shown by
// pressure washing's Before and After section, so the intake offers it only there: on another trade
// it would be collected and never shown. The agency form keeps the same list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BEFORE_AFTER_VERTICALS, showsBeforeAfter } from '../src/lib/beforeAfter.ts';
import { VERTICAL_TEMPLATES } from '../src/app/c/[slug]/build/vertical-templates.tsx';

const src = readFileSync(new URL('../src/components/wizard/intake/ServicesStep.tsx', import.meta.url), 'utf8');

test('only pressure washing offers a before photo', () => {
  assert.deepEqual([...BEFORE_AFTER_VERTICALS], ['pressure-washing']);
  assert.equal(showsBeforeAfter('pressure-washing'), true);
  for (const v of ['hvac', 'roofing', 'plumbing', 'lawn-care', 'car-detailing', 'health', '', null, undefined]) {
    assert.equal(showsBeforeAfter(v), false, String(v));
  }
});

test('every trade that offers it has a home page section that draws the pair', () => {
  for (const v of BEFORE_AFTER_VERTICALS) {
    const home = VERTICAL_TEMPLATES[v].build().pages.find((p) => p.route === '');
    assert.ok(home.sections.some((s) => s.name === 'WashWork'), v);
  }
});

test('the intake wires the control only through that gate, and can remove it again', () => {
  assert.match(src, /onBefore=\{showsBeforeAfter\(vertical\)\s*\?/);
  assert.match(src, /\{onBefore && \(p\.before\?\.url \?/, 'no control at all without the gate');
  assert.match(src, /aria-label="Remove before photo" onClick=\{\(\) => onBefore\(k, null\)\}/);
  assert.match(src, /const \{ before: _gone, \.\.\.rest \} = p;/, 'removing drops the field, never leaves an empty before');
});
