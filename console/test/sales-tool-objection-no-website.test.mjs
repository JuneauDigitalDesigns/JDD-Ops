// The "I don't need a website" objection (Xander, 2026-11-17): a soft opening, then the sourced facts
// on why an online presence matters, moved out of the Script's Opening the sale.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OBJECTIONS, PRESENCE_FACTS, allVisibleCopy, searchSalesTool } from '../src/lib/sales-tool.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const code = (rel) => readFileSync(join(SRC, rel), 'utf8');
const obj = () => OBJECTIONS.find((o) => o.id === 'no-website-needed');

test('the objection opens softly, then gives every fact', () => {
  const o = obj();
  assert.ok(o, 'the objection exists');
  assert.equal(o.says, "I don't need a website");
  assert.equal(o.category, 'site');
  assert.match(o.answer, /^I understand/);
  assert.match(o.answer, /what you're doing now is probably working well for you/);
  assert.match(o.answer, /But did you know:$/);
  assert.deepEqual(o.bullets, PRESENCE_FACTS);
  assert.equal(PRESENCE_FACTS.length, 7);
});

test('every fact is sourced, one says why a business can charge more, none is unverified', () => {
  for (const f of PRESENCE_FACTS) assert.match(f, /\([^()]*\b(19|20)\d\d\)\.?$/, `no source: ${f}`);
  assert.ok(PRESENCE_FACTS.some((f) => /charge (\d+(\.\d+)?% )?more/i.test(f)), 'a fact on charging more');
  // The hotel figure says "hotels" out loud; the Yelp one is revenue, not price.
  assert.ok(PRESENCE_FACTS.some((f) => /^In hotels,/.test(f) && /11\.2%/.test(f)));
  assert.ok(PRESENCE_FACTS.some((f) => /Yelp/.test(f) && /revenue/.test(f)));
  // None of the figures that couldn't be traced to a primary source (2026-11-17).
  const all = PRESENCE_FACTS.join(' ');
  for (const unverified of ['62%', '$126,000', '85%', '27%', '88%']) assert.ok(!all.includes(unverified), `unverified figure ${unverified}`);
});

test('the facts show as a list under the answer, and search finds them', () => {
  assert.match(code('components/leads/SalesTool.tsx'), /o\.bullets\.map\(\(b\) => \(\s*<li key=\{b\}>/);
  assert.ok(searchSalesTool("don't need a website").objections.some((o) => o.id === 'no-website-needed'));
  assert.ok(searchSalesTool('BrightLocal').objections.some((o) => o.id === 'no-website-needed'), 'search reads the bullets');
  for (const f of PRESENCE_FACTS) assert.ok(allVisibleCopy().includes(f), 'the facts are visible copy (dash rule)');
  assert.deepEqual([obj().answer, ...PRESENCE_FACTS].filter((s) => /[\u2013\u2014]/.test(s)), []);
});
