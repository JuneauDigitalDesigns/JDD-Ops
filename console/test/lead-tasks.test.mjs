// A lead's To do list (Xander, 2026-11-18; mockup and wording approved, "Approve all"):
//   - add, edit, check off, reopen, star, unstar, delete; at most 200 characters;
//   - one star at a time, only on an open task; checking the starred one off clears it and promotes
//     nothing; reopening it doesn't star it again;
//   - each task says when it was added and how long ago;
//   - every change is a line in the lead's activity, through lib/leadActivity.ts;
//   - opening the tab stamps the clock and writes no line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TASK_MAX, TASKS_MAX, TODO_UI, applyTaskOp, cleanTaskText, doneTasks, openTaskCount, openTasks, parseTaskOp, starredTask, taskAge, taskMeta,
} from '../src/lib/leadTasks.ts';
import { ACTIVITY_TEXT, taskActivity } from '../src/lib/leadActivity.ts';
import { parseSalesFields } from '../src/lib/leadSalesInput.ts';

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const NOW = new Date(2026, 10, 18, 12, 0).getTime();
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const task = (n, extra = {}) => ({ id: id(n), text: `Task ${n}`, createdAt: NOW - n * HOUR, ...extra });
const ok = (r) => { assert.ok(r.ok, r.error); return r; };
const lead = (extra = {}) => ({
  id: '11111111-1111-4111-8111-111111111111', receivedAt: 1, source: 'manual', stage: 'new', name: 'Sam',
  businessName: 'Sample Roofing Co', phone: '(407) 555-0100', planInterest: null, activity: [], ...extra,
});

test('the words, exactly as approved', () => {
  assert.equal(TODO_UI.tab, 'To do');
  assert.equal(TODO_UI.addPlaceholder, 'Add a task');
  assert.equal(TODO_UI.add, 'Add');
  assert.equal(TODO_UI.open(3), 'Open · 3');
  assert.equal(TODO_UI.done(2), 'Done · 2');
  assert.equal(TODO_UI.shownOnCard, 'Shown on the card');
  assert.equal(TODO_UI.noneStarred, 'No task is starred, so the board card shows none. Star one to show it there.');
  assert.deepEqual([TODO_UI.star, TODO_UI.starred, TODO_UI.edit, TODO_UI.remove], ['Star this task', 'Starred task', 'Edit task', 'Delete task']);
  assert.equal(TODO_UI.checkOff('Call back'), 'Check off: Call back');
  assert.equal(TODO_UI.reopen('Call back'), 'Reopen: Call back');
  assert.equal(ACTIVITY_TEXT.taskAdded('A'), 'Task added: A');
  assert.equal(ACTIVITY_TEXT.taskEdited('A', 'B'), 'Task edited: "A" to "B"');
  assert.equal(ACTIVITY_TEXT.taskDeleted('A'), 'Task deleted: A');
  assert.equal(ACTIVITY_TEXT.taskChecked('A'), 'Task checked off: A');
  assert.equal(ACTIVITY_TEXT.taskReopened('A'), 'Task reopened: A');
  assert.equal(ACTIVITY_TEXT.taskStarred('A'), 'Task starred: A');
  assert.equal(ACTIVITY_TEXT.taskUnstarred('A'), 'Task unstarred: A');
});

test('a task is one line of 1 to 200 characters; a change names a real id', () => {
  assert.equal(TASK_MAX, 200);
  assert.equal(cleanTaskText('  Call   back\n Tuesday  '), 'Call back Tuesday');
  assert.equal(cleanTaskText('x'.repeat(200)).length, 200);
  assert.equal(cleanTaskText('x'.repeat(201)), null);
  assert.equal(cleanTaskText('   '), null);
  assert.equal(cleanTaskText(42), null);
  assert.deepEqual(parseTaskOp({ kind: 'add', id: id(1), text: ' Call back ' }), { kind: 'add', id: id(1), text: 'Call back' });
  assert.deepEqual(parseTaskOp({ kind: 'check', id: id(1).toUpperCase() }), { kind: 'check', id: id(1) });
  for (const bad of [null, {}, { kind: 'add', id: id(1) }, { kind: 'add', id: 'abc', text: 'x' }, { kind: 'move', id: id(1) }, { kind: 'edit', id: id(1), text: '' }]) {
    assert.equal(parseTaskOp(bad), null, JSON.stringify(bad));
  }
});

test('add, edit, check off, reopen, delete', () => {
  let r = ok(applyTaskOp([], { kind: 'add', id: id(1), text: 'Call back' }, NOW));
  assert.deepEqual(r.tasks, [{ id: id(1), text: 'Call back', createdAt: NOW }]);
  assert.equal(applyTaskOp(r.tasks, { kind: 'add', id: id(1), text: 'Again' }, NOW).ok, false, 'one id, one task');
  r = ok(applyTaskOp(r.tasks, { kind: 'edit', id: id(1), text: 'Call back Tuesday' }, NOW));
  assert.equal(r.tasks[0].text, 'Call back Tuesday');
  r = ok(applyTaskOp(r.tasks, { kind: 'check', id: id(1) }, NOW + HOUR));
  assert.equal(r.tasks[0].doneAt, NOW + HOUR);
  r = ok(applyTaskOp(r.tasks, { kind: 'uncheck', id: id(1) }, NOW + 2 * HOUR));
  assert.equal(r.tasks[0].doneAt, undefined);
  r = ok(applyTaskOp(r.tasks, { kind: 'delete', id: id(1) }, NOW));
  assert.deepEqual(r.tasks, []);
  assert.equal(applyTaskOp([], { kind: 'check', id: id(9) }, NOW).ok, false, 'a task that is gone');
  const full = Array.from({ length: TASKS_MAX }, (_, i) => task(i + 1));
  assert.equal(applyTaskOp(full, { kind: 'add', id: id(999), text: 'One more' }, NOW).ok, false, `at most ${TASKS_MAX}`);
});

test('one star at a time, on an open task; checked off, it leaves the card and nothing takes its place; reopened, it stays unstarred', () => {
  const tasks = [task(1), task(2), task(3)];
  let r = ok(applyTaskOp(tasks, { kind: 'star', id: id(1) }, NOW));
  assert.deepEqual(r.tasks.filter((t) => t.starred).map((t) => t.id), [id(1)]);
  r = ok(applyTaskOp(r.tasks, { kind: 'star', id: id(2) }, NOW));
  assert.deepEqual(r.tasks.filter((t) => t.starred).map((t) => t.id), [id(2)], 'starring another moves the star');
  assert.equal(starredTask({ tasks: r.tasks }).id, id(2));
  r = ok(applyTaskOp(r.tasks, { kind: 'check', id: id(2) }, NOW));
  assert.equal(r.tasks.find((t) => t.id === id(2)).starred, undefined);
  assert.equal(starredTask({ tasks: r.tasks }), null, 'off the card face');
  assert.deepEqual(r.tasks.filter((t) => t.starred), [], 'nothing promoted');
  r = ok(applyTaskOp(r.tasks, { kind: 'uncheck', id: id(2) }, NOW));
  assert.equal(starredTask({ tasks: r.tasks }), null, 'reopened, not re-starred');
  const done = ok(applyTaskOp(r.tasks, { kind: 'check', id: id(3) }, NOW)).tasks;
  assert.equal(applyTaskOp(done, { kind: 'star', id: id(3) }, NOW).ok, false, 'only an open task is starred');
  r = ok(applyTaskOp(done, { kind: 'star', id: id(1) }, NOW));
  r = ok(applyTaskOp(r.tasks, { kind: 'unstar', id: id(1) }, NOW));
  assert.equal(starredTask({ tasks: r.tasks }), null);
});

test('the lists: open with the starred one first then oldest first; done most recent first; the open count', () => {
  const tasks = [task(1), task(3, { starred: true }), task(5), task(2, { doneAt: NOW - 2 * HOUR }), task(4, { doneAt: NOW - HOUR })];
  assert.deepEqual(openTasks(tasks).map((t) => t.id), [id(3), id(5), id(1)]);
  assert.deepEqual(doneTasks(tasks).map((t) => t.id), [id(4), id(2)]);
  assert.equal(openTaskCount({ tasks }), 3);
  assert.equal(openTaskCount({}), 0);
});

test('when it was added, and how long ago', () => {
  assert.equal(taskAge(NOW - 30_000, NOW), 'just now');
  assert.equal(taskAge(NOW - 12 * MIN, NOW), '12 min ago');
  assert.equal(taskAge(NOW - 3 * HOUR, NOW), '3 h ago');
  assert.equal(taskAge(NOW - 21 * HOUR, NOW), '21 h ago');
  assert.equal(taskAge(NOW - DAY, NOW), '1 day ago');
  assert.equal(taskAge(NOW - 2 * DAY - HOUR, NOW), '2 days ago');
  const nov16 = new Date(2026, 10, 16, 9, 40).getTime();
  assert.equal(taskMeta({ createdAt: nov16 }, NOW), 'Added Nov 16, 9:40 AM · 2 days ago');
  assert.equal(taskMeta({ createdAt: new Date(2026, 10, 18, 9, 5).getTime() }, NOW), 'Added today, 9:05 AM · 2 h ago');
  assert.equal(taskMeta({ createdAt: new Date(2026, 10, 17, 16, 15).getTime() }, NOW), 'Added Nov 17, 4:15 PM · 19 h ago');
  assert.equal(taskMeta({ createdAt: nov16, doneAt: NOW - 10_000 }, NOW), 'Added Nov 16, 9:40 AM · 2 days ago · Done just now');
  assert.equal(taskMeta({ createdAt: new Date(2026, 10, 18, 0, 5).getTime() }, NOW), 'Added today, 12:05 AM · 11 h ago');
});

test('every change is a line in the activity; a change that changes nothing writes none', () => {
  const base = lead({ tasks: [task(1, { text: 'Call back' }), task(2, { text: 'Send link', starred: true }), task(3, { text: 'Old', doneAt: NOW - DAY })] });
  const trail = (taskOp) => {
    const r = parseSalesFields({ taskOp }, base, NOW);
    assert.ok(r.ok, r.error);
    return r.activity.map((a) => a.text);
  };
  assert.deepEqual(trail({ kind: 'add', id: id(9), text: 'Find photos' }), ['Task added: Find photos']);
  assert.deepEqual(trail({ kind: 'edit', id: id(1), text: 'Call back Tuesday' }), ['Task edited: "Call back" to "Call back Tuesday"']);
  assert.deepEqual(trail({ kind: 'check', id: id(1) }), ['Task checked off: Call back']);
  assert.deepEqual(trail({ kind: 'uncheck', id: id(3) }), ['Task reopened: Old']);
  assert.deepEqual(trail({ kind: 'star', id: id(1) }), ['Task starred: Call back']);
  assert.deepEqual(trail({ kind: 'unstar', id: id(2) }), ['Task unstarred: Send link']);
  assert.deepEqual(trail({ kind: 'delete', id: id(1) }), ['Task deleted: Call back']);
  // Unchanged: nothing.
  assert.deepEqual(trail({ kind: 'check', id: id(3) }), []);
  assert.deepEqual(trail({ kind: 'star', id: id(2) }), []);
  assert.deepEqual(trail({ kind: 'edit', id: id(1), text: 'Call back' }), []);
  assert.equal(taskActivity('add', null, null), null);
  // The server stamps when; the stored list is the one the change applies to.
  const added = parseSalesFields({ taskOp: { kind: 'add', id: id(9), text: 'Find photos' } }, base, NOW);
  assert.deepEqual(added.patch.tasks.at(-1), { id: id(9), text: 'Find photos', createdAt: NOW });
  assert.equal(added.patch.tasks.length, 4);
  // Refused, with why.
  assert.equal(parseSalesFields({ taskOp: { kind: 'add', id: id(9), text: 'x'.repeat(201) } }, base, NOW).ok, false);
  assert.equal(parseSalesFields({ taskOp: { kind: 'star', id: id(3) } }, base, NOW).ok, false);
});

test('opening the tab stamps the clock and writes nothing in the activity', () => {
  const r = parseSalesFields({ todoOpened: true }, lead(), NOW);
  assert.ok(r.ok);
  assert.equal(r.patch.todoOpenedAt, NOW);
  assert.deepEqual(r.activity, []);
  assert.equal(parseSalesFields({ todoOpened: 'yes' }, lead(), NOW).ok, false);
});
