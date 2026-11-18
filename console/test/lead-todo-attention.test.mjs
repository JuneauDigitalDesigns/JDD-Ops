// Needs attention for a lead's to-dos (Xander, 2026-11-18; wording approved with the mockup): a lead
// with open tasks whose To do tab hasn't been opened for 24 hours is one amber row in the Agency
// group, opening the lead on its To do tab. Opening the tab restarts the clock; a lead with no open
// tasks never shows. The source follows the existing pattern (lib/attention/sources/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TODO_ATTENTION, TODO_STALE_MS, leadTodoRows, makeLeadTodos, staleFor, todoClockStart, todoRowLinkLabel } from '../src/lib/attention/sources/leadTodosRule.ts';
import { runAttentionSources } from '../src/lib/attention/run.ts';
import { ATTENTION_SOURCES } from '../src/lib/attention/registry.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const code = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
const HOUR = 3_600_000;
const NOW = Date.UTC(2026, 10, 18, 17, 0);
const task = (n, extra = {}) => ({ id: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`, text: `Task ${n}`, createdAt: NOW - 100 * HOUR, ...extra });
const lead = (id, extra = {}) => ({
  id: `11111111-1111-4111-8111-${String(id).padStart(12, '0')}`, receivedAt: 1, source: 'manual', stage: 'new', name: 'Sam',
  businessName: `Sample Lead ${id}`, phone: '(407) 555-0100', planInterest: null, activity: [], ...extra,
});

test('a lead with open tasks and its tab not opened for 24 hours: one amber Agency row, as approved', () => {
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

test('the clock: 24 hours from the last opening; never opened, from the oldest open task', () => {
  assert.equal(TODO_STALE_MS, 24 * HOUR);
  const at = (hoursAgo) => lead(1, { tasks: [task(1)], todoOpenedAt: NOW - hoursAgo * HOUR });
  assert.equal(leadTodoRows([at(23.9)], NOW).length, 0, 'opened under a day ago');
  assert.equal(leadTodoRows([at(24)], NOW).length, 1, 'a day exactly');
  // Opening the tab restarts it: the same lead just opened has no row.
  assert.equal(leadTodoRows([at(0)], NOW).length, 0);
  const never = lead(3, { tasks: [task(1, { createdAt: NOW - 30 * HOUR }), task(2, { createdAt: NOW - 2 * HOUR })] });
  assert.equal(todoClockStart(never), NOW - 30 * HOUR);
  assert.equal(leadTodoRows([never], NOW)[0].detail, 'To do not opened for 30 hours');
  assert.equal(staleFor(47 * HOUR), '47 hours');
  assert.equal(staleFor(48 * HOUR), '2 days');
  assert.equal(staleFor(80 * HOUR), '3 days');
});

test('no open tasks, never a row; longest waiting first', () => {
  const doneOnly = lead(1, { tasks: [task(1, { doneAt: NOW - HOUR })], todoOpenedAt: NOW - 90 * HOUR });
  const none = lead(2, { todoOpenedAt: NOW - 90 * HOUR });
  const empty = lead(3, { tasks: [], todoOpenedAt: NOW - 90 * HOUR });
  assert.deepEqual(leadTodoRows([doneOnly, none, empty], NOW), []);
  const a = lead(4, { tasks: [task(1)], todoOpenedAt: NOW - 30 * HOUR });
  const b = lead(5, { tasks: [task(1)], todoOpenedAt: NOW - 90 * HOUR });
  assert.deepEqual(leadTodoRows([a, b], NOW).map((r) => r.id), [`leads.todo:${b.id}`, `leads.todo:${a.id}`]);
});

test('the source is in the registry, reads the lead store on its first read, and says so when it can\'t', async () => {
  assert.ok(ATTENTION_SOURCES.some((s) => s.name === 'lead tasks'), 'registered');
  const src = code('lib/attention/sources/leadTodos.ts');
  assert.match(src, /await import\('@\/lib\/leadQueue'\)/, 'the store is imported inside read');
  assert.ok(!/^import .*leadQueue/m.test(src));
  assert.match(src, /if \(!leadQueueConfigured\(\)\) throw new Error/);
  const ok = makeLeadTodos(async () => [lead(1, { tasks: [task(1)], todoOpenedAt: NOW - 30 * HOUR })], () => NOW);
  assert.equal((await runAttentionSources([ok])).length, 1);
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
