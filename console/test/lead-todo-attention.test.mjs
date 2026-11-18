// Needs attention for a lead's to-dos (Xander, 2026-11-18; wording approved with the mockup). Every
// lead with open tasks is one amber row in the Agency group, at once (no more waiting 24 hours), the
// longest unopened To do tab first, opening the lead on its To do tab. Opening the tab restarts the
// clock, which changes only the detail and the order; a lead with no open tasks never shows. The
// source follows the existing pattern (lib/attention/sources/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TODO_ATTENTION, leadTodoRows, makeLeadTodos, staleFor, todoClockStart, todoDetail, todoRowLinkLabel } from '../src/lib/attention/sources/leadTodosRule.ts';
import * as rule from '../src/lib/attention/sources/leadTodosRule.ts';
import { runAttentionSources } from '../src/lib/attention/run.ts';
import { ATTENTION_SOURCES } from '../src/lib/attention/registry.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const code = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
const MIN = 60_000;
const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 10, 18, 17, 0);
const task = (n, extra = {}) => ({ id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, text: `Task ${n}`, createdAt: NOW - 100 * HOUR, ...extra });
const lead = (id, extra = {}) => ({
  id: `11111111-1111-4111-8111-${String(id).padStart(12, '0')}`, receivedAt: 1, source: 'manual', stage: 'new', name: 'Sam',
  businessName: `Sample Lead ${id}`, phone: '(407) 555-0100', planInterest: null, activity: [], ...extra,
});

test('a lead with open tasks: one amber Agency row, as approved', () => {
  const l = lead(1, { businessName: 'Sample Roofing Co', tasks: [task(1), task(2), task(3), task(4, { doneAt: NOW - HOUR })], todoOpenedAt: NOW - 50 * HOUR });
  assert.deepEqual(leadTodoRows([l], NOW), [{
    id: `leads.todo:${l.id}`,
    group: { kind: 'agency' },
    severity: 'amber',
    area: 'leads',
    title: '3 open tasks for Sample Roofing Co',
    detail: 'To do not opened for 2 days',
    href: `/leads/live?open=${l.id}&tab=todo`,
  }]);
  const one = lead(2, { businessName: 'Demo Lawn Care', tasks: [task(1)], todoOpenedAt: NOW - 26 * HOUR });
  const [row] = leadTodoRows([one], NOW);
  assert.equal(row.title, '1 open task for Demo Lawn Care');
  assert.equal(row.detail, 'To do not opened for 26 hours');
  assert.equal(todoRowLinkLabel(row.id), 'Open the To do tab');
  assert.equal(todoRowLinkLabel('billing:x'), undefined);
  assert.equal(TODO_ATTENTION.source, 'lead tasks');
});

test('at once: a row whatever the clock says, amber for all; under an hour, "opened in the last hour"', () => {
  assert.equal(TODO_ATTENTION.recent, 'To do opened in the last hour');
  const at = (hoursAgo) => leadTodoRows([lead(1, { tasks: [task(1)], todoOpenedAt: NOW - hoursAgo * HOUR })], NOW);
  for (const [hoursAgo, detail] of [
    [0, 'To do opened in the last hour'],
    [59 / 60, 'To do opened in the last hour'],
    [1, 'To do not opened for 1 hour'],
    [2, 'To do not opened for 2 hours'],
    [23.9, 'To do not opened for 23 hours'],
    [26, 'To do not opened for 26 hours'],
    [47.9, 'To do not opened for 47 hours'],
    [48, 'To do not opened for 2 days'],
    [80, 'To do not opened for 3 days'],
  ]) {
    const rows = at(hoursAgo);
    assert.equal(rows.length, 1, `${hoursAgo} h: a row`);
    assert.equal(rows[0].detail, detail, `${hoursAgo} h`);
    assert.equal(rows[0].severity, 'amber');
  }
  assert.equal(todoDetail(30 * MIN), 'To do opened in the last hour');
  assert.equal(staleFor(HOUR), '1 hour');
  // The 24-hour wait is gone from the rule.
  assert.ok(!('TODO_STALE_MS' in rule));
  assert.ok(!/24 \* 60 \* 60 \* 1000|TODO_STALE_MS/.test(code('lib/attention/sources/leadTodosRule.ts')));
});

test('the clock: from the last opening; never opened, from the oldest open task; opening it moves the lead down', () => {
  const never = lead(3, { tasks: [task(1, { createdAt: NOW - 30 * HOUR }), task(2, { createdAt: NOW - 2 * HOUR })] });
  assert.equal(todoClockStart(never), NOW - 30 * HOUR);
  assert.equal(leadTodoRows([never], NOW)[0].detail, 'To do not opened for 30 hours');
  // Longest unopened first; opening a tab only moves its lead and changes its detail.
  const a = lead(4, { tasks: [task(1)], todoOpenedAt: NOW - 30 * HOUR });
  const b = lead(5, { tasks: [task(1)], todoOpenedAt: NOW - 90 * HOUR });
  const c = lead(6, { tasks: [task(1)], todoOpenedAt: NOW - 10 * MIN });
  assert.deepEqual(leadTodoRows([a, b, c], NOW).map((r) => r.id), [b, a, c].map((l) => `leads.todo:${l.id}`));
  const bOpened = { ...b, todoOpenedAt: NOW };
  const rows = leadTodoRows([a, bOpened, c], NOW);
  assert.deepEqual(rows.map((r) => r.id), [a, c, bOpened].map((l) => `leads.todo:${l.id}`), 'still listed, now last');
  assert.equal(rows.at(-1).detail, 'To do opened in the last hour');
});

test('no open tasks, never a row', () => {
  const doneOnly = lead(1, { tasks: [task(1, { doneAt: NOW - HOUR })], todoOpenedAt: NOW - 90 * HOUR });
  const none = lead(2, { todoOpenedAt: NOW - 90 * HOUR });
  const empty = lead(3, { tasks: [], todoOpenedAt: NOW });
  assert.deepEqual(leadTodoRows([doneOnly, none, empty], NOW), []);
});

test('the source is in the registry, reads the lead store on its first read, and says so when it can\'t', async () => {
  assert.ok(ATTENTION_SOURCES.some((s) => s.name === 'lead tasks'), 'registered');
  const src = code('lib/attention/sources/leadTodos.ts');
  assert.match(src, /await import\('@\/lib\/leadQueue'\)/, 'the store is imported inside read');
  assert.ok(!/^import .*leadQueue/m.test(src));
  assert.match(src, /if \(!leadQueueConfigured\(\)\) throw new Error/);
  const ok = makeLeadTodos(async () => [lead(1, { tasks: [task(1)], todoOpenedAt: NOW })], () => NOW);
  assert.equal((await runAttentionSources([ok])).length, 1, 'just opened, still listed');
  const broken = makeLeadTodos(async () => { throw new Error('KV down'); }, () => NOW);
  const [row] = await runAttentionSources([broken]);
  assert.equal(row.title, 'Couldn’t check lead tasks');
});

test('the home page row links straight to the To do tab and says so on hover', () => {
  const strip = code('components/hub/BriefingStrip.tsx');
  assert.match(strip, /const label = brandName \? `Open \$\{brandName\}` : todoRowLinkLabel\(row\.id\);/);
  assert.match(strip, /<Link href=\{row\.href\} className=\{cls\} title=\{label\} aria-label=\{label \? `\$\{label\}: \$\{row\.title\}` : undefined\}>/);
  // Live Leads opens that lead on To do, then tidies the address.
  const view = code('components/leads/LeadsView.tsx');
  assert.match(view, /if \(searchParams\.get\('tab'\) === 'todo'\) showTodo\(id\);\n\s+else showLead\(id\);/);
  assert.match(view, /rest\.delete\('tab'\);/);
  assert.match(view, /initialTab=\{openTab\}/);
});
