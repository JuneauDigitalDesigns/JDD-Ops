// The calendar upgrade (2026-11-27; mockup approved by Xander, "Build it"): the pure reading of
// meetings and leads in lib/calendarModel.ts, the follow-up date on a To do task, and the words.
//
// What each test guards, in the calendar's own terms:
//   - Needs an outcome must catch a meeting that ended today, not only yesterday's.
//   - Ready to book must not list a lead that already has a meeting booked, nor drop one whose only
//     meeting is past or cancelled.
//   - Overlapping meetings must sit side by side, and back-to-back ones must not shrink.
//   - A follow-up date is a real day (Feb 30 refused), set and cleared through one task op, and in
//     the lead's trail.
//
// Expected values are worked by hand: Nov 29 2026 is a Sunday, Dec 1 2026 a Tuesday.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addDays, addMonths, cleanJoinUrl, followUpsFrom, gridHours, layoutDay, leadSummary, needsOutcome, notesText,
  rangeLabel, readyToBook, shortDay, snapMinutes, untilLabel, weekStartOf, whoOf,
} from '../src/lib/calendarModel.ts';
import { CAL } from '../src/lib/calendar-copy.ts';
import { TODO_UI, applyTaskOp, isDueDay, parseTaskOp } from '../src/lib/leadTasks.ts';
import { ACTIVITY_TEXT, taskActivity } from '../src/lib/leadActivity.ts';

const lead = (extra = {}) => ({
  id: 'L1', receivedAt: 1, source: 'manual', stage: 'contacted', name: 'Dana R.',
  businessName: 'Sample Roofing Co', phone: '(352) 555-0118', planInterest: null, activity: [], ...extra,
});
const meeting = (extra = {}) => ({
  id: 'm1', createdAt: 1, day: '2026-12-01', startMinutes: 10 * 60, durationMinutes: 30, kind: 'call',
  status: 'scheduled', businessName: 'Sample Roofing Co', ...extra,
});
const tid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('needs an outcome: ended and still Scheduled, today included', () => {
  const today = '2026-12-01';
  assert.equal(needsOutcome(meeting({ day: '2026-11-30' }), today, 0), true);
  // 10:00 to 10:30 has ended at 10:30, not before.
  assert.equal(needsOutcome(meeting(), today, 10 * 60 + 29), false);
  assert.equal(needsOutcome(meeting(), today, 10 * 60 + 30), true);
  assert.equal(needsOutcome(meeting({ day: '2026-12-02' }), today, 23 * 60), false);
  for (const status of ['done', 'cancelled', 'no-show']) assert.equal(needsOutcome(meeting({ day: '2026-11-30', status }), today, 0), false);
});

test('ready to book: Contacted leads with no Scheduled meeting from today on', () => {
  const today = '2026-12-01';
  const leads = [
    leadSummary(lead({ id: 'A' })),
    leadSummary(lead({ id: 'B' })),
    leadSummary(lead({ id: 'C' })),
    leadSummary(lead({ id: 'D' })),
    leadSummary(lead({ id: 'E', stage: 'new' })),
  ];
  const meetings = [
    meeting({ leadId: 'B', day: '2026-12-03' }), // booked: out
    meeting({ leadId: 'C', day: '2026-11-20' }), // only a past one: still ready
    meeting({ leadId: 'D', day: '2026-12-03', status: 'cancelled' }), // cancelled: still ready
    meeting({ leadId: 'A', day: today }), // booked today: out
  ];
  assert.deepEqual(readyToBook(leads, meetings, today).map((l) => l.id).sort(), ['C', 'D']);
});

test('follow-ups: every dated task, by day, a lost lead left out', () => {
  const tasks = [
    { id: tid(1), text: 'Send pricing', createdAt: 1, dueDay: '2026-12-02' },
    { id: tid(2), text: 'Undated', createdAt: 1 },
    { id: tid(3), text: 'Call back', createdAt: 1, dueDay: '2026-12-01', doneAt: 5 },
  ];
  const out = followUpsFrom([
    leadSummary(lead({ id: 'A', tasks })),
    leadSummary(lead({ id: 'Z', stage: 'lost', tasks: [{ id: tid(9), text: 'Gone', createdAt: 1, dueDay: '2026-12-01' }] })),
  ]);
  assert.deepEqual(out.map((f) => [f.day, f.text, f.done]), [['2026-12-01', 'Call back', true], ['2026-12-02', 'Send pricing', false]]);
  assert.equal(out[0].businessName, 'Sample Roofing Co');
});

test('week layout: overlaps side by side, back-to-back full width', () => {
  const a = meeting({ id: 'a', startMinutes: 600, durationMinutes: 30 });
  const b = meeting({ id: 'b', startMinutes: 615, durationMinutes: 30 });
  const c = meeting({ id: 'c', startMinutes: 645, durationMinutes: 30 }); // starts as b ends: its own group
  const placed = Object.fromEntries(layoutDay([c, b, a]).map((p) => [p.item.id, [p.col, p.cols]]));
  assert.deepEqual(placed, { a: [0, 2], b: [1, 2], c: [0, 1] });
  // A third that starts after the first ends reuses its column.
  const d = meeting({ id: 'd', startMinutes: 600, durationMinutes: 90 });
  const e = meeting({ id: 'e', startMinutes: 600, durationMinutes: 15 });
  const f = meeting({ id: 'f', startMinutes: 630, durationMinutes: 15 });
  const p2 = Object.fromEntries(layoutDay([d, e, f]).map((p) => [p.item.id, [p.col, p.cols]]));
  assert.deepEqual(p2, { d: [0, 2], e: [1, 2], f: [1, 2] });
});

test('drag snaps to 15 minutes inside the grid; the grid widens for early and late meetings', () => {
  assert.equal(snapMinutes(607, 15, 480, 1050), 600);
  assert.equal(snapMinutes(608, 15, 480, 1050), 615);
  assert.equal(snapMinutes(100, 15, 480, 1050), 480);
  assert.equal(snapMinutes(2000, 15, 480, 1050), 1050);
  assert.deepEqual(gridHours([]), { from: 8, to: 18 });
  assert.deepEqual(gridHours([meeting({ startMinutes: 7 * 60 + 30 }), meeting({ startMinutes: 19 * 60, durationMinutes: 45 })]), { from: 7, to: 20 });
});

test('days and labels', () => {
  assert.equal(weekStartOf('2026-12-01'), '2026-11-29');
  assert.equal(weekStartOf('2026-11-29'), '2026-11-29');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addMonths('2026-12-15', 1), '2027-01-01');
  assert.equal(shortDay('2026-12-01'), 'Tue, Dec 1');
  assert.equal(rangeLabel('2026-11-29', '2026-12-05'), 'Nov 29 to Dec 5, 2026');
  assert.equal(rangeLabel('2026-12-06', '2026-12-12'), 'Dec 6 to 12, 2026');
  assert.equal(untilLabel(25), 'in 25 min');
  assert.equal(untilLabel(65), 'in 1 h 5 min');
  assert.equal(untilLabel(120), 'in 2 h');
  assert.equal(untilLabel(0), 'Now');
});

test('who a meeting is with: lead, client or other', () => {
  const leads = new Map([
    ['L', leadSummary(lead({ id: 'L' }))],
    ['C', leadSummary(lead({ id: 'C', stage: 'client', convertedSlug: 'sample-roofing' }))],
  ]);
  assert.equal(whoOf({ leadId: 'L' }, leads), 'lead');
  assert.equal(whoOf({ leadId: 'C' }, leads), 'client');
  assert.equal(whoOf({}, leads), 'other');
  // A lead deleted since: still a lead meeting, drawn from its snapshot.
  assert.equal(whoOf({ leadId: 'gone' }, leads), 'lead');
});

test('the lead summary reads the card: website, site build, notes as words', () => {
  const sum = leadSummary(lead({
    websiteUrl: 'https://example.com',
    siteBuild: { mockup: 'mockup-roofing', vertical: 'roofing', startedAt: '2026-11-27' },
    notes: '<p>Two crews &amp; a <strong>yard</strong>.</p><p>Wants Spanish.</p>',
    googleRating: 4.8,
    googleReviewCount: 61,
    starred: true,
  }));
  assert.equal(sum.website, true);
  assert.deepEqual(sum.siteBuild, { mockup: 'mockup-roofing', trade: 'Roofing' });
  assert.equal(sum.notes, 'Two crews & a yard. Wants Spanish.');
  assert.equal(sum.googleRating, 4.8);
  assert.equal(sum.starred, true);
  assert.equal(leadSummary(lead()).website, false);
  assert.equal(notesText('<p></p>'), null);
  assert.ok(notesText(`<p>${'x'.repeat(400)}</p>`).length <= 280);
});

test('a join link is an http(s) URL or nothing', () => {
  assert.equal(cleanJoinUrl(' https://meet.example.com/abc '), 'https://meet.example.com/abc');
  assert.equal(cleanJoinUrl('javascript:alert(1)'), null);
  assert.equal(cleanJoinUrl('meet.example.com'), null);
  assert.equal(cleanJoinUrl(''), null);
  assert.equal(cleanJoinUrl(42), null);
});

test('a follow-up date: a real day, set and cleared by one task op, in the trail', () => {
  assert.equal(isDueDay('2026-12-02'), true);
  assert.equal(isDueDay('2026-02-30'), false);
  assert.equal(isDueDay('12/02/2026'), false);
  assert.deepEqual(parseTaskOp({ kind: 'date', id: tid(1), dueDay: '2026-12-02' }), { kind: 'date', id: tid(1), dueDay: '2026-12-02' });
  assert.deepEqual(parseTaskOp({ kind: 'date', id: tid(1), dueDay: null }), { kind: 'date', id: tid(1), dueDay: null });
  assert.equal(parseTaskOp({ kind: 'date', id: tid(1), dueDay: '2026-02-30' }), null);
  assert.equal(parseTaskOp({ kind: 'date', id: tid(1) }), null);
  assert.deepEqual(parseTaskOp({ kind: 'add', id: tid(2), text: 'Call back', dueDay: '2026-12-02' }), { kind: 'add', id: tid(2), text: 'Call back', dueDay: '2026-12-02' });
  assert.equal(parseTaskOp({ kind: 'add', id: tid(2), text: 'Call back', dueDay: 'soon' }), null);

  const base = [{ id: tid(1), text: 'Send pricing', createdAt: 1, starred: true }];
  const set = applyTaskOp(base, { kind: 'date', id: tid(1), dueDay: '2026-12-02' }, 10);
  assert.ok(set.ok);
  assert.equal(set.tasks[0].dueDay, '2026-12-02');
  assert.equal(set.tasks[0].starred, true, 'a date leaves the star alone');
  assert.equal(taskActivity('date', set.before, set.after).text, ACTIVITY_TEXT.taskDated('Send pricing', 'Wednesday, Dec 2 2026'));
  const cleared = applyTaskOp(set.tasks, { kind: 'date', id: tid(1), dueDay: null }, 11);
  assert.ok(cleared.ok);
  assert.equal('dueDay' in cleared.tasks[0], false);
  assert.equal(taskActivity('date', cleared.before, cleared.after).text, ACTIVITY_TEXT.taskUndated('Send pricing'));
  // The same date again changes nothing and writes no line.
  const same = applyTaskOp(set.tasks, { kind: 'date', id: tid(1), dueDay: '2026-12-02' }, 12);
  assert.equal(taskActivity('date', same.before, same.after), null);

  const added = applyTaskOp([], { kind: 'add', id: tid(3), text: 'Call back: Sample Roofing Co', dueDay: '2026-12-02' }, 13);
  assert.ok(added.ok);
  assert.equal(added.tasks[0].dueDay, '2026-12-02');
});

test('the calendar words: no en or em dashes, as the console rules ask', () => {
  const all = [];
  const walk = (v) => {
    if (typeof v === 'string') all.push(v);
    else if (typeof v === 'function') all.push(String(v(2, 3, true)));
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(CAL);
  walk(TODO_UI.followUpDate);
  walk([ACTIVITY_TEXT.taskDated('a', 'b'), ACTIVITY_TEXT.taskUndated('a')]);
  for (const s of all) assert.doesNotMatch(s, /[–—]/, s);
  assert.equal(CAL.booked('Tue, Dec 1', '10:30a', true), 'Booked Tue, Dec 1 at 10:30a. Lead moved to Scheduled.');
  assert.equal(CAL.callBackText('Sample Roofing Co'), 'Call back: Sample Roofing Co');
});
