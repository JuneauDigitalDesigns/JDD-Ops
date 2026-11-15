/**
 * The Search Console missed-run alert in Needs attention (Xander, 2026-11-15).
 *
 * The weekly job (agency, Monday 08:00 UTC) failed silently once already: GitHub never fired the
 * old nightly schedule, nothing was written, and nothing anywhere said so. The rule, per slot and
 * not a rolling window: once a scheduled slot is 2 hours past and no completed run carries that
 * slot, show one amber row in the agency group; clear it when that slot's run (or a later one)
 * completes. Slots before the first Monday after the move to Vercel never show.
 *
 * Imports the pure rule, not the source file, which is server-only. The source is a thin read of
 * `jdd:seo:completed:v1` through `makeSearchConsoleWeekly`, tested here with an injected reader.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FIRST_SLOT,
  GRACE_MS,
  SLOT_HOUR_UTC,
  SLOT_WEEKDAY,
  latestSlot,
  missedSlot,
  missedRunRow,
  makeSearchConsoleWeekly,
} from '../src/lib/attention/sources/searchConsoleWeeklyRule.ts';
import { SC } from '../src/lib/searchConsoleCopy.ts';

const at = (iso) => new Date(iso);
const done = (slot) => ({ slot, completedAt: '2026-11-16T08:04:00.000Z' });

test('the slot is the latest Monday 08:00 UTC at or before now, the same rule the agency records', () => {
  assert.equal(latestSlot(at('2026-11-16T08:00:00Z')).toISOString(), '2026-11-16T08:00:00.000Z');
  assert.equal(latestSlot(at('2026-11-16T07:59:59Z')).toISOString(), '2026-11-09T08:00:00.000Z');
  assert.equal(latestSlot(at('2026-11-22T23:00:00Z')).toISOString(), '2026-11-16T08:00:00.000Z');
  assert.equal(GRACE_MS, 2 * 60 * 60 * 1000);
  assert.equal(FIRST_SLOT, '2026-11-16T08:00:00.000Z', 'the first Monday after #133 merged (2026-11-15)');
});

test("the slot is the agency's: vercel.json `0 8 * * 1`, pinned there by test/search-console-weekly.test.mjs", () => {
  // A separate repo, so the two are pinned to the same numbers on each side rather than read across.
  assert.deepEqual([SLOT_WEEKDAY, SLOT_HOUR_UTC], [1, 8]);
});

test('within the grace after a slot, nothing shows; past it, a slot with no completed run is missed', () => {
  assert.equal(missedSlot(at('2026-11-23T09:59:00Z'), done('2026-11-16T08:00:00.000Z')), null, 'still inside 2 h');
  assert.equal(missedSlot(at('2026-11-23T10:00:00Z'), done('2026-11-16T08:00:00.000Z')), '2026-11-23T08:00:00.000Z');
  assert.equal(missedSlot(at('2026-11-25T12:00:00Z'), done('2026-11-16T08:00:00.000Z')), '2026-11-23T08:00:00.000Z', 'it stays until a run completes');
});

test("it clears when that slot's run completes, late or not, or when a later slot's does", () => {
  assert.equal(missedSlot(at('2026-11-23T12:00:00Z'), done('2026-11-23T08:00:00.000Z')), null);
  assert.equal(missedSlot(at('2026-11-30T12:00:00Z'), done('2026-11-30T08:00:00.000Z')), null);
});

test('no completed run ever: the first slot is missed once it is past its grace, never before it', () => {
  assert.equal(missedSlot(at('2026-11-16T09:00:00Z'), null), null);
  assert.equal(missedSlot(at('2026-11-16T10:00:00Z'), null), '2026-11-16T08:00:00.000Z');
  assert.equal(missedSlot(at('2026-11-15T23:00:00Z'), null), null, 'slots before the first never show');
  assert.equal(missedSlot(at('2026-11-12T12:00:00Z'), null), null);
});

test('the row is one amber agency row, worded as approved (W131, W132), with no link', () => {
  const row = missedRunRow(at('2026-11-23T10:30:00Z'), done('2026-11-16T08:00:00.000Z'));
  assert.deepEqual(row, {
    id: 'searchConsole.weeklyRunMissed:2026-11-23T08:00:00.000Z',
    group: { kind: 'agency' },
    severity: 'amber',
    area: 'search-console',
    title: "Search Console weekly run didn't finish",
    detail:
      "The run due Mon 23 Nov, 08:00 UTC hadn't finished by 10:00 UTC. No client gets new page proposals until one does. Check the search-console cron in the agency's Vercel logs.",
  });
  assert.equal(missedRunRow(at('2026-11-23T10:30:00Z'), done('2026-11-23T08:00:00.000Z')), null);
  assert.equal(SC.missedRunTitle, "Search Console weekly run didn't finish"); // W131
  assert.equal(
    SC.missedRunDetail('2026-11-16T08:00:00.000Z'),
    "The run due Mon 16 Nov, 08:00 UTC hadn't finished by 10:00 UTC. No client gets new page proposals until one does. Check the search-console cron in the agency's Vercel logs.",
  ); // W132
});

test('the source reads the marker once and returns one row or none; a failed read throws, never an all-clear', async () => {
  let reads = 0;
  const src = makeSearchConsoleWeekly(async () => (reads++, null), () => at('2026-11-16T11:00:00Z'));
  assert.equal(src.name, SC.missedRunSource);
  // Approved word for word 2026-11-15: the registry's failure row reads "Couldn't check the Search Console weekly run".
  assert.equal(SC.missedRunSource, 'the Search Console weekly run');
  assert.equal((await src.read()).length, 1);
  assert.equal(reads, 1);
  const quiet = makeSearchConsoleWeekly(async () => done('2026-11-16T08:00:00.000Z'), () => at('2026-11-16T11:00:00Z'));
  assert.deepEqual(await quiet.read(), []);
  const broken = makeSearchConsoleWeekly(async () => {
    throw new Error('KV not reachable');
  });
  await assert.rejects(() => broken.read(), /KV not reachable/);
});

test('a marker without a slot (written before slots existed) counts as no completed run for any slot', () => {
  assert.equal(missedSlot(at('2026-11-16T10:00:00Z'), { completedAt: '2026-11-16T08:04:00.000Z' }), '2026-11-16T08:00:00.000Z');
});

// ── Through console-home's real registry runner and grouping (#129) ───────────────────────────
import { runAttentionSources } from '../src/lib/attention/run.ts';
import { groupAttention } from '../src/lib/attention/groups.ts';
import { ATTENTION_SOURCES } from '../src/lib/attention/registry.ts';

test('the source is registered, and its row lands in the Agency group; a failed read shows "Couldn’t check" there', async () => {
  assert.ok(ATTENTION_SOURCES.some((s) => s.name === SC.missedRunSource), 'registered in ATTENTION_SOURCES');
  const missed = makeSearchConsoleWeekly(async () => null, () => at('2026-11-16T10:30:00Z'));
  const groups = groupAttention(await runAttentionSources([missed]));
  assert.deepEqual(groups.map((g) => [g.kind, g.rows.map((r) => r.title)]), [['agency', ["Search Console weekly run didn't finish"]]]);

  const broken = makeSearchConsoleWeekly(async () => {
    throw new Error('KV not configured');
  });
  const [row] = await runAttentionSources([broken]);
  assert.equal(row.title, 'Couldn’t check the Search Console weekly run');
  assert.deepEqual(row.group, { kind: 'agency' });
});
