// The sales tool's copy (src/lib/sales-tool.ts).
//
// The call script it replaced was being read out on sales calls with the pre-reprice figures:
// Growth at $297, Starter at $117 plus $100 setup, "no onboarding fee right now", and "cancel with
// thirty days notice". Schedule A had moved to $197 / $497 / $1,097 with no notice period weeks
// earlier, and nothing noticed, because nothing compared the two. These tests pin the shape of
// the figures the tool now quotes and keep the old ones from coming back.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  OBJECTIONS,
  KEY_POINTS,
  TIERS,
  allVisibleCopy,
  searchSalesTool,
} from '../src/lib/sales-tool.ts';

const dollars = (s) => Number(s.replace(/[^\d]/g, ''));

test('no em-dashes or en-dashes anywhere in the copy (house rule)', () => {
  const bad = allVisibleCopy().filter((s) => /[–—]/.test(s));
  assert.deepEqual(bad, []);
});

test('none of the stale figures the old script quoted come back', () => {
  const all = allVisibleCopy().join('\n').toLowerCase();
  for (const stale of ['$117', '$100 setup', 'no onboarding fee', 'thirty days notice', '60 days', 'six hundred']) {
    assert.ok(!all.includes(stale), `stale figure "${stale}" is back in the sales tool`);
  }
  // $297 is the setup fee, and from 2026-12-03 the monthly price of Growth only (it was Pro's,
  // alone, from 2026-11-24 to 2026-12-03, before this reprice moved Pro to $197).
  assert.deepEqual(TIERS.filter((t) => t.monthly === '$297').map((t) => t.id), ['growth']);
});

test('prices are Schedule A: $97 / $197 / $297 / $897 a month, and nothing is quoted yearly', () => {
  assert.deepEqual(
    TIERS.map((t) => [t.id, dollars(t.monthly)]),
    [['website', 97], ['starter', 197], ['growth', 297], ['enterprise', 897]],
  );
  // Annual prepay was withdrawn on 2026-11-16: no tier carries a yearly price.
  for (const t of TIERS) assert.equal('annual' in t, false, `${t.id} still has an annual price`);
  assert.deepEqual(TIERS.map((t) => dollars(t.setup)), [297, 297, 297, 697]);
});

test('every "Answered by" link points at a key point that exists', () => {
  const ids = new Set(KEY_POINTS.map((k) => k.id));
  for (const o of OBJECTIONS) if (o.answeredBy) assert.ok(ids.has(o.answeredBy), `${o.id} -> ${o.answeredBy}`);
});

test('search finds the price objection by the words a prospect actually uses', () => {
  for (const q of ['price', 'expensive', 'COST']) {
    assert.equal(searchSalesTool(q).objections[0]?.id, 'too-expensive', q);
  }
  assert.deepEqual(searchSalesTool('   '), { objections: [], keyPoints: [], planRows: [] });
});
