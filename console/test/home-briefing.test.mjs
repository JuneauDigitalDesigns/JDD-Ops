// The home page's briefing strip and card badges (2026-11-15).
//
// Three rules here can fail silently, which is why they are tested:
//   1. A Needs attention source that can't be read must show up as a grey row. Returning nothing
//      would look exactly like "nothing wrong", and the home page says "Nothing wrong across every
//      client and vendor checked" only when every source was read.
//   2. The shared row types are copied byte for byte by two other branches (search-console, the
//      client call reconcile). A drift here turns their merge into a conflict or a type error.
//   3. The badge wording was approved word for word (H4 to H9), and a hidden badge must mean zero,
//      never "couldn't read".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runAttentionSources, failedSourceRow } from '../src/lib/attention/run.ts';
import { groupAttention, countSeverities } from '../src/lib/attention/groups.ts';
import { ATTENTION_SOURCES } from '../src/lib/attention/registry.ts';
import { badgeView, badgeNumber } from '../src/lib/homeBadges.ts';

const client = (slug, brandName) => ({ kind: 'client', slug, brandName });
const row = (id, group, severity, title = id) => ({ id, group, severity, area: 'site', title, detail: 'd' });

test('a source that throws becomes one grey "Couldn’t check {name}" row, and the others still show', async () => {
  const ok = { name: 'good things', read: async () => [row('a', client('acme', 'Acme'), 'red')] };
  const bad = {
    name: 'client call logs',
    read: async () => {
      throw new Error('KV unreachable');
    },
  };
  const rows = await runAttentionSources([ok, bad]);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].id, 'a');
  assert.deepEqual(rows[1], {
    id: 'source-failed:client call logs',
    group: { kind: 'agency' },
    severity: 'unknown',
    area: '',
    title: 'Couldn’t check client call logs',
    detail: 'KV unreachable',
  });
});

test('a non-Error rejection still names the source', () => {
  assert.equal(failedSourceRow('x', 'boom').detail, 'boom');
});

test('the registry is a list the other features append to', () => {
  assert.ok(Array.isArray(ATTENTION_SOURCES));
  for (const s of ATTENTION_SOURCES) {
    assert.equal(typeof s.name, 'string');
    assert.ok(s.name.length > 0);
    assert.equal(typeof s.read, 'function');
  }
});

test('types.ts is exactly the text the other two branches copied', () => {
  const src = readFileSync(new URL('../src/lib/attention/types.ts', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(
    src,
    [
      "export type AttentionSeverity = 'red' | 'amber' | 'unknown';",
      '',
      'export type AttentionGroup =',
      "  | { kind: 'client'; slug: string; brandName: string }",
      "  | { kind: 'tickets' }",
      "  | { kind: 'agency' };",
      '',
      'export interface AttentionRow {',
      '  id: string;',
      '  group: AttentionGroup;',
      '  severity: AttentionSeverity;',
      '  area: string;',
      '  title: string;',
      '  detail: string;',
      '  href?: string;',
      '}',
      '',
      'export interface AttentionSource {',
      '  name: string;',
      '  read: () => Promise<AttentionRow[]>;',
      '}',
      '',
    ].join('\n'),
  );
});

test('groups: worst severity first; Agency leads its tier; a client with more rows next; then by name', () => {
  const groups = groupAttention([
    row('b1', client('bay', 'Bayside'), 'amber'),
    row('ag', { kind: 'agency' }, 'amber'),
    row('t', { kind: 'tickets' }, 'red'),
    row('z1', client('zed', 'Zed'), 'amber'),
    row('z2', client('zed', 'Zed'), 'unknown'),
    row('s1', client('sun', 'Sunrise'), 'unknown'),
    row('s2', client('sun', 'Sunrise'), 'red'),
    row('a1', client('acme', 'Acme'), 'amber'),
  ]);
  assert.deepEqual(
    groups.map((g) => g.key),
    ['client:sun', 'agency', 'client:zed', 'client:acme', 'client:bay'],
  );
  // Inside a group, worst first.
  assert.deepEqual(groups[0].rows.map((r) => r.id), ['s2', 's1']);
  // Tickets render from the payload, never as attention rows.
  assert.ok(groups.every((g) => g.rows.every((r) => r.group.kind !== 'tickets')));
});

test('severity counts leave tickets out', () => {
  assert.deepEqual(
    countSeverities([
      row('a', client('a', 'A'), 'red'),
      row('t', { kind: 'tickets' }, 'red'),
      row('b', { kind: 'agency' }, 'unknown'),
    ]),
    { red: 1, amber: 0, unknown: 1 },
  );
});

test('badges: hidden at zero, approved wording, 99+ above 99', () => {
  assert.equal(badgeView('leads', 0), null);
  assert.equal(badgeView('calendar', 0), null);
  assert.equal(badgeView('tickets', undefined), null);

  assert.deepEqual(badgeView('leads', 3), {
    text: '3',
    style: 'new',
    title: '3 new since you last opened Leads',
    srSuffix: ', 3 new',
  });
  // Tickets is state, not arrival (front-to-back test, 2026-11-15): see home-badges-stamp.test.mjs.
  assert.deepEqual(badgeView('calendar', 1), {
    text: '1',
    style: 'today',
    title: '1 meeting today',
    srSuffix: ', 1 today',
  });
  assert.equal(badgeView('calendar', 2).title, '2 meetings today');
  assert.equal(badgeNumber(99), '99');
  assert.equal(badgeNumber(100), '99+');
  assert.equal(badgeView('leads', 250).text, '99+');
});

test('a count that could not be read is a grey "?", never a hidden badge', () => {
  assert.deepEqual(badgeView('leads', 'error'), {
    text: '?',
    style: 'error',
    title: 'Couldn’t check for new leads',
    srSuffix: '',
  });
  assert.equal(badgeView('tickets', 'error').title, 'Couldn’t check for new tickets');
  assert.equal(badgeView('calendar', 'error').title, 'Couldn’t check today’s meetings');
});
