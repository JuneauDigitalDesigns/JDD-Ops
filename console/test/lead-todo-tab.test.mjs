// The lead card's To do tab, the board card's starred task, and Delete lead's new place (Xander,
// 2026-11-18; mockup approved "Approve all", the card face approved after it was reorganised):
//   - To do: add, check off, star, edit, delete; open tasks first (the starred one on top), a Done
//     group closed until opened; when each was added and how long ago;
//   - opening the tab stamps the clock, and a board card's task or Needs attention opens on it;
//   - the card face: the star right after the business name, source and age top right, the starred
//     task in an amber box (two lines, full text on hover) where the divider was, the activity line
//     bottom left, Website over the plan bottom right;
//   - Delete lead anchored at the card's bottom right on every tab, messages stacked above it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
// tsx compiles JSX to classic React.createElement calls (see brand-chrome.test.mjs).
globalThis.React = React;

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
const code = (rel) => read(rel).replace(/\/\/[^\n]*|\{\/\*[\s\S]*?\*\/\}|\/\*[\s\S]*?\*\//g, '');
const def = (m) => m.default?.default ?? m.default;
const TodoTab = def(await import('../src/components/leads/TodoTab.tsx'));
const { LeadFace, CardTask } = await import('../src/components/leads/LeadCard.tsx');

const HOUR = 3_600_000;
const NOW = new Date(2026, 10, 18, 12, 0).getTime();
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const lead = (extra = {}) => ({
  id: '11111111-1111-4111-8111-111111111111', receivedAt: NOW - 96 * HOUR, source: 'call', stage: 'new', name: 'Sam',
  businessName: 'Sample Roofing Co', phone: '(407) 555-0100', planInterest: 'growth', activity: [], websiteUrl: 'https://example.com', trades: [{ kind: 'vertical', id: 'roofing' }], ...extra,
});
const TASKS = [
  { id: id(1), text: "Send the Growth sign-up link after Thursday's demo call", createdAt: new Date(2026, 10, 16, 9, 40).getTime(), starred: true },
  { id: id(2), text: 'Ask which towns they want pages for first', createdAt: new Date(2026, 10, 17, 15, 0).getTime() },
  { id: id(3), text: 'Find two photos of finished roofs', createdAt: new Date(2026, 10, 18, 9, 5).getTime() },
  { id: id(4), text: 'Confirm their main town is St. Cloud', createdAt: new Date(2026, 10, 15, 14, 30).getTime(), doneAt: NOW - 48 * HOUR },
  { id: id(5), text: 'Call back about pricing', createdAt: new Date(2026, 10, 14, 11, 0).getTime(), doneAt: NOW - 72 * HOUR },
];
const tab = (tasks) => renderToStaticMarkup(React.createElement(TodoTab, { lead: lead({ tasks }), onOp: async () => {}, now: NOW }));

test('To do: the open tasks, starred first then oldest, each with when it was added; Done closed until opened', () => {
  const html = tab(TASKS);
  assert.deepEqual([...html.matchAll(/data-task="([^"]+)"/g)].map((m) => m[1]), [id(1), id(2), id(3)], 'Done rows hidden while closed');
  assert.match(html, />Open · 3</);
  assert.match(html, /aria-expanded="false"[^>]*>.*?Done · 2<\/button>/);
  assert.match(html, /Added Nov 16, 9:40 AM · 2 days ago/);
  assert.match(html, /Added Nov 17, 3:00 PM · 21 h ago/);
  assert.match(html, /Added today, 9:05 AM · 2 h ago/);
  // The starred one: tinted, tagged, its star pressed; the others offer a star.
  const starred = html.slice(html.indexOf(`data-task="${id(1)}"`), html.indexOf(`data-task="${id(2)}"`));
  assert.match(starred, /data-task-starred=""/);
  assert.match(starred, />Shown on the card</);
  assert.match(starred, /aria-pressed="true" aria-label="Starred task"/);
  assert.match(html, /aria-pressed="false" aria-label="Star this task"/);
  assert.match(html, /aria-label="Check off: Ask which towns they want pages for first"/);
  assert.match(html, /aria-label="Edit task"/);
  assert.match(html, /aria-label="Delete task"/);
  assert.ok(!/data-todo-no-star/.test(html), 'a star is set: no hint');
  // The starred one leads even when it is the newest.
  const moved = tab(TASKS.map(({ starred, ...t }) => (t.id === id(3) ? { ...t, starred: true } : t)));
  assert.deepEqual([...moved.matchAll(/data-task="([^"]+)"/g)].map((m) => m[1]), [id(3), id(1), id(2)]);
  // Adding: the box and its button.
  assert.match(html, /maxLength="200" placeholder="Add a task"/);
  assert.match(html, /<button type="submit" class="btn btn-sm" disabled="">Add<\/button>/);
});

test('no star: the hint says the card shows none; no tasks: just the box', () => {
  const none = tab(TASKS.map(({ starred, ...t }) => t));
  assert.match(none, /data-todo-no-star=""[^>]*>No task is starred, so the board card shows none\. Star one to show it there\.</);
  const empty = tab([]);
  assert.ok(!/data-todo-open|data-todo-done/.test(empty));
  assert.match(empty, /placeholder="Add a task"/);
});

test('each change shows at once and is sent one after another, as one taskOp', () => {
  const src = code('components/leads/TodoTab.tsx');
  assert.match(src, /const r = applyTaskOp\(tasks, op, Date\.now\(\)\);\n\s+if \(!r\.ok\) return;\n\s+setTasks\(r\.tasks\);/);
  assert.match(src, /queue\.current = queue\.current\n\s+\.then\(\(\) => onOp\(op\)\)/);
  assert.match(src, /if \(pending\.current === 0\) setTasks\(lead\.tasks \?\? \[\]\);/, 'the saved copy only once nothing is waiting');
  assert.match(src, /send\(\{ kind: 'add', id: newId\(\), text: text\.slice\(0, TASK_MAX\) \}\)/, 'the card names the new id');
  // Esc in an edit cancels it and leaves the card open.
  assert.match(src, /if \(e\.key === 'Escape'\) \{ e\.preventDefault\(\); setText\(task\.text\); onEdit\(false\); \}/);
});

test('the card: To do is the second tab with its open count; opening it stamps the clock; it can open first', () => {
  const modal = code('components/leads/LeadModal.tsx');
  assert.match(modal, /\{ id: 'overview', label: CARD\.tabs\.overview \},\n\s+\{ id: 'todo', label: TODO_UI\.tab, count: openTaskCount\(lead\) \},\n\s+\{ id: 'business'/);
  assert.match(modal, /if \(activeTabRef\.current !== 'todo'\) return;\n\s+void onPatch\(\{ todoOpened: true \}\)/);
  assert.match(modal, /\{activeTab === 'todo' && <TodoTab lead=\{lead\} onOp=\{\(op\) => onPatch\(\{ taskOp: op \}\)\} \/>\}/);
  assert.match(modal, /useState<Tab>\(initialTab \?\? 'overview'\)/);
  assert.match(modal, /setTab\(initialTab \?\? 'overview'\);\n\s+\}, \[lead\.id\]\)/);
});

test('Delete lead: in the foot, bottom right, on every tab; messages stack above it, never over it', () => {
  const modal = code('components/leads/LeadModal.tsx');
  const body = modal.indexOf('<div className="no-scrollbar flex-1 overflow-y-auto">');
  const foot = modal.indexOf('<div data-card-foot="" className="flex shrink-0 flex-col gap-2 border-t border-rule px-5 pb-3 pt-2.5">');
  const messages = modal.indexOf('<div data-card-messages="" role="status" className="flex flex-col gap-2">', foot);
  const del = modal.indexOf('data-delete-lead=""', foot);
  assert.ok(body > 0 && foot > body && messages > foot && del > messages, 'body, then the foot: its messages, then Delete lead');
  assert.match(modal.slice(del - 200, del), /<div className="flex justify-end">\n\s+<button/, 'at the right');
  // Outside every tab's own content: the overview no longer has it.
  assert.equal(modal.match(/Delete lead/g).length, 1);
  const overview = modal.slice(modal.indexOf("{activeTab === 'overview' && ("), modal.indexOf("{activeTab === 'todo'"));
  assert.ok(!/confirmDelete|Delete lead/.test(overview));
  // Both of today's messages are in the stack, with their words kept.
  const stack = modal.slice(messages, del);
  assert.match(stack, /\{closeBlocked && \([\s\S]*Unsaved notes — discard\?/);
  assert.match(stack, /\{confirmDelete && \([\s\S]*This is permanent — are you sure\?/);
  assert.ok(!/absolute/.test(modal.slice(foot, del + 400)), 'nothing positioned over it');
});

test('the card face, as approved: star after the name; source and age top right; the task where the divider was; Website over the plan', () => {
  const l = lead({ tasks: TASKS, starred: true });
  const html = renderToStaticMarkup(React.createElement(LeadFace, { lead: l, extras: { onToggleStar: () => {}, onOpenTodo: () => {} } }));
  const at = (s) => { const i = html.indexOf(s); assert.ok(i >= 0, s); return i; };
  assert.ok(at('>Sample Roofing Co</span>') < at('data-star') && at('data-star') < at('</h3>'), 'the star right after the name');
  const corner = html.slice(at('data-card-corner'), at('data-card-corner') + 1200);
  assert.ok(corner.indexOf('data-card-source') < corner.indexOf('data-card-age'), 'source icon beside the age');
  assert.match(corner, /title="Called the demo agent"/);
  assert.ok(at('>Roofing<') < at('data-card-task') && at('data-card-task') < at('data-card-bottom'), 'chips, then the task, then the bottom row');
  const bottom = html.slice(at('data-card-bottom'));
  assert.ok(bottom.indexOf('data-website-line') < bottom.indexOf('Growth'), 'Website over the plan');
  assert.ok(!/border-t pt-\[7px\]/.test(html), 'the divider is gone');
  // The task: amber box, two lines, the whole text on hover.
  assert.match(html, /<button type="button" data-card-task="" title="Send the Growth sign-up link after Thursday&#x27;s demo call"/);
  assert.match(html, /class="line-clamp-2 text-\[12px\] leading-\[1\.4\]"/);
  // No starred task: nothing; a starred task that is done: nothing.
  assert.ok(!/data-card-task/.test(renderToStaticMarkup(React.createElement(LeadFace, { lead: lead({ tasks: TASKS.slice(1) }) }))));
  assert.ok(!/data-card-task/.test(renderToStaticMarkup(React.createElement(LeadFace, { lead: lead({ tasks: [{ ...TASKS[0], doneAt: NOW }] }) }))));
  // Where nothing opens it (Client Lead Cards), it shows and is not a button.
  assert.match(renderToStaticMarkup(React.createElement(LeadFace, { lead: lead({ tasks: TASKS }) })), /<div data-card-task="" title=/);
});

test('the card\'s task opens the lead on To do, and never drags or opens it on Overview', () => {
  let opened = 0;
  const el = CardTask({ task: TASKS[0], onOpen: () => { opened += 1; } });
  const ev = (key) => { const e = { key, stopped: false, prevented: false }; e.stopPropagation = () => { e.stopped = true; }; e.preventDefault = () => { e.prevented = true; }; return e; };
  const press = ev();
  el.props.onPointerDown(press);
  assert.ok(press.stopped, 'no drag starts');
  const click = ev();
  el.props.onClick(click);
  assert.ok(click.stopped && opened === 1, 'the card does not open on Overview; the To do tab does');
  for (const key of ['Enter', ' ']) {
    const k = ev(key);
    el.props.onKeyDown(k);
    assert.ok(k.stopped && k.prevented);
  }
  assert.equal(opened, 3);
  assert.match(code('components/leads/LeadsView.tsx'), /onOpenTodo: \(\) => showTodo\(lead\.id\),/);
  assert.match(code('components/leads/LeadsView.tsx'), /const showTodo = useCallback\(\(id: string\) => \{ setOpenTab\('todo'\); setOpenId\(id\); \}, \[\]\);/);
});
