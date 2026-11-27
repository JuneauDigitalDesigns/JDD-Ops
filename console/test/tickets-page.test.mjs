// The Tickets page (Xander approved the mockup's Top bar design, 2026-11-27): whose turn it is,
// the qualifier search, the view counts, wait-time colours, follow-ups, and the guarantee that an
// internal note never reaches a client.
//
// The note guarantee matters most. Every operator reply or status change emails the client from
// the shared ticket record, and the agency portal shows that record's messages[]. A note written
// there is one portal change, or one email, away from the client. So notes live in console KV
// under jdd:console:*, and the tests below run the real email builder and the real meta store.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { TICKET_KEY_PREFIX, TICKET_INDEX, PLAN_LABELS } from '@jdd/schema';
import {
  DAY,
  HOUR,
  turnOf,
  waitBucket,
  waitedMs,
  isNewTicket,
  newSinceFor,
  isFollowUpDue,
  followUpAtFor,
  followUpAtFromDate,
  dateInputValue,
  parseQuery,
  addToken,
  removeToken,
  chipValue,
  matchesQuery,
  viewCounts,
  visibleRows,
  snippetOf,
  threadItems,
  repliedWhileWaiting,
  VIEWS,
} from '../src/lib/ticketView.ts';
import {
  TICKET_META_PREFIX,
  SAVED_REPLIES_KEY,
  ticketMetaKey,
  applyMetaChange,
  parseMetaChange,
  normalizeMeta,
  addSavedReply,
  removeSavedReply,
} from '../src/lib/ticketConsoleMeta.ts';
import { ticketClientsFrom, manageHref } from '../src/lib/ticketClients.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

const NOW = new Date(2026, 10, 27, 12, 0, 0).getTime();
const msg = (author, ago, text = `${author} ${ago}`) => ({ author, at: NOW - ago, text });
let n = 0;
const ticket = (o = {}) => ({
  id: o.id ?? `t${++n}`,
  createdAt: o.createdAt ?? NOW - 10 * DAY,
  accountEmail: 'owner@example.test',
  siteSlug: o.siteSlug ?? 'example-roofing',
  status: o.status ?? 'open',
  subject: o.subject ?? 'A subject',
  category: o.category ?? 'technical',
  activity: o.activity ?? [],
  messages: o.messages ?? [msg('client', DAY)],
});
const row = (t, meta, clientName = 'Example Roofing Co') => ({ ticket: t, meta, clientName });
const ctx = { boardSince: NOW - 5 * HOUR, now: NOW };

// ── Whose turn ─────────────────────────────────────────────────────────────

test('whose turn comes from who wrote last, and sits beside the five statuses', () => {
  assert.equal(turnOf(ticket({ messages: [msg('client', HOUR)] })), 'needs');
  assert.equal(turnOf(ticket({ messages: [msg('client', DAY), msg('operator', HOUR)] })), 'replied');
  assert.equal(turnOf(ticket({ messages: [msg('client', 2 * DAY), msg('operator', DAY), msg('client', HOUR)] })), 'needs');
  // Status doesn't decide it: a ticket set to Waiting on client that the client answered needs a reply.
  const answered = ticket({ status: 'waiting_on_client', messages: [msg('operator', DAY), msg('client', HOUR)] });
  assert.equal(turnOf(answered), 'needs');
  assert.ok(repliedWhileWaiting(answered));
  // In progress with our reply last is Replied.
  assert.equal(turnOf(ticket({ status: 'in_progress', messages: [msg('client', DAY), msg('operator', HOUR)] })), 'replied');
  // Done whoever wrote last.
  for (const status of ['resolved', 'closed']) assert.equal(turnOf(ticket({ status, messages: [msg('client', HOUR)] })), 'done');
  // A record with no thread is ours to answer.
  assert.equal(turnOf(ticket({ messages: [] })), 'needs');
});

// ── Wait time ──────────────────────────────────────────────────────────────

test('wait colour: neutral under a day, amber from one to three days, red after', () => {
  assert.equal(waitBucket(0), 'fresh');
  assert.equal(waitBucket(23 * HOUR), 'fresh');
  assert.equal(waitBucket(DAY), 'fresh');
  assert.equal(waitBucket(DAY + 1), 'warn');
  assert.equal(waitBucket(3 * DAY), 'warn');
  assert.equal(waitBucket(3 * DAY + 1), 'late');
});

test('wait time is measured from the client\'s LAST message, not the first or the last overall', () => {
  const t = ticket({ messages: [msg('client', 5 * DAY), msg('operator', 4 * DAY), msg('client', 2 * HOUR)] });
  assert.equal(waitedMs(t, NOW), 2 * HOUR);
  assert.equal(waitBucket(waitedMs(t, NOW)), 'fresh', 'five days old, but the client wrote two hours ago');
  const ours = ticket({ messages: [msg('client', 2 * DAY), msg('operator', HOUR)] });
  assert.equal(waitedMs(ours, NOW), 2 * DAY);
  assert.equal(waitedMs(ticket({ messages: [] }), NOW), null);
});

// ── New since the last look ────────────────────────────────────────────────

test('new: a client message since the board was opened, cleared per ticket by reading it', () => {
  const t = ticket({ messages: [msg('client', HOUR)] });
  assert.ok(isNewTicket(t, NOW - 5 * HOUR));
  assert.ok(!isNewTicket(t, NOW - 30 * 60_000), 'written before the last opening');
  assert.ok(!isNewTicket(t, null), 'stamp unreadable: marks nothing, never everything');
  assert.ok(!isNewTicket(ticket({ status: 'resolved', messages: [msg('client', HOUR)] }), NOW - 5 * HOUR));
  assert.ok(!isNewTicket(ticket({ messages: [msg('client', 6 * HOUR), msg('operator', HOUR)] }), NOW - 5 * HOUR), 'our reply is not news');
  // Reading this ticket clears only this ticket's dot.
  const read = { notes: [], lastReadAt: NOW - 10 * 60_000 };
  assert.ok(!isNewTicket(t, NOW - 5 * HOUR, read));
  assert.equal(newSinceFor(NOW - 5 * HOUR, read), NOW - 10 * 60_000);
  assert.equal(newSinceFor(NOW - 5 * HOUR, { notes: [], lastReadAt: NOW - 9 * HOUR }), NOW - 5 * HOUR, 'an older read never widens it');
  assert.equal(newSinceFor(null, read), null);
});

// ── Search qualifiers ──────────────────────────────────────────────────────

test('the bar splits into qualifiers (each a chip) and free text', () => {
  const p = parseQuery('status:open,waiting  is:new client:"example roofing" cat:voice-agent has:followup hours saturday');
  assert.deepEqual(p.qualifiers.map((q) => [q.key, q.value]), [
    ['status', 'open,waiting'],
    ['is', 'new'],
    ['client', 'example roofing'],
    ['cat', 'voice-agent'],
    ['has', 'followup'],
  ]);
  assert.deepEqual(p.text, ['hours', 'saturday']);
  assert.equal(p.qualifiers[2].raw, 'client:"example roofing"', 'raw kept, so removing a chip removes exactly that token');
  assert.equal(chipValue(p.qualifiers[0]), 'open, waiting');
  assert.equal(chipValue(p.qualifiers[3]), 'voice agent');
  // Case-insensitive keys; an unknown key is free text; a bare "status:" while typing is ignored.
  assert.deepEqual(parseQuery('STATUS:Open').qualifiers.map((q) => [q.key, q.value]), [['status', 'open']]);
  assert.deepEqual(parseQuery('https://x.test foo:bar').text, ['https://x.test', 'foo:bar']);
  assert.deepEqual(parseQuery('status:'), { qualifiers: [], text: [] });
});

test('"+ Filter" writes a token once; removing a chip leaves the rest of the bar alone', () => {
  assert.equal(addToken('', 'is:new'), 'is:new');
  assert.equal(addToken('leads is:new', 'is:new'), 'leads is:new');
  assert.equal(addToken('leads', 'cat:billing'), 'leads cat:billing');
  assert.equal(removeToken('a client:"x y" b', 'client:"x y"'), 'a b');
  assert.equal(removeToken('status:open is:new', 'status:open'), 'is:new');
});

test('qualifiers match: status lists are OR, separate qualifiers are AND', () => {
  const open = row(ticket({ status: 'open' }));
  const waiting = row(ticket({ status: 'waiting_on_client' }));
  const prog = row(ticket({ status: 'in_progress', category: 'voice_agent', siteSlug: 'sample-plumbing' }), undefined, 'Sample Plumbing');
  const m = (r, q) => matchesQuery(r, parseQuery(q), ctx);
  assert.ok(m(open, 'status:open,waiting') && m(waiting, 'status:open,waiting') && !m(prog, 'status:open,waiting'));
  assert.ok(m(prog, 'status:in-progress') && m(prog, 'status:in_progress'));
  assert.ok(m(waiting, 'status:waiting_on_client'));
  assert.ok(m(prog, 'cat:voice-agent') && m(prog, 'cat:voice') && !m(open, 'cat:voice-agent'));
  assert.ok(m(prog, 'client:sample-plumbing') && m(prog, 'client:"sample plumbing"') && !m(open, 'client:plumbing'));
  assert.ok(!m(prog, 'status:in-progress cat:billing'), 'AND across qualifiers');
  assert.ok(!m(open, 'status:nonsense'));
});

test('is: and has: qualifiers', () => {
  const fresh = row(ticket({ messages: [msg('client', HOUR)] }));
  const old = row(ticket({ messages: [msg('client', 2 * DAY)] }));
  const ours = row(ticket({ messages: [msg('client', 2 * DAY), msg('operator', HOUR)] }), { notes: [], followUpAt: NOW + DAY });
  const m = (r, q) => matchesQuery(r, parseQuery(q), ctx);
  assert.ok(m(fresh, 'is:new') && !m(old, 'is:new'));
  assert.ok(m(old, 'is:needs-reply') && !m(ours, 'is:needs-reply'));
  assert.ok(m(ours, 'is:replied') && !m(old, 'is:replied'));
  assert.ok(m(ours, 'has:followup') && !m(old, 'has:followup'));
});

test('free text matches the subject, the client and every message, never the internal notes', () => {
  const t = row(
    ticket({ subject: 'Wrong Saturday hours', siteSlug: 'sample-plumbing', messages: [msg('client', DAY, 'We open at 9'), msg('operator', HOUR, 'Fixed the agent')] }),
    { notes: [{ id: 'n', at: NOW, text: 'shared drive secret' }] },
    'Sample Plumbing',
  );
  const m = (q) => matchesQuery(t, parseQuery(q), ctx);
  assert.ok(m('saturday'));
  assert.ok(m('sample-plumbing'));
  assert.ok(m('Plumbing'));
  assert.ok(m('agent'), 'our own reply is searchable');
  assert.ok(m('saturday agent'), 'every word must match');
  assert.ok(!m('saturday billing'));
  assert.ok(!m('secret'), 'notes are not part of the search haystack');
});

// ── Views, counts, sorting ─────────────────────────────────────────────────

function sampleRows() {
  return [
    row(ticket({ id: 'needs-old', messages: [msg('client', 4 * DAY)] })),
    row(ticket({ id: 'needs-new', messages: [msg('client', HOUR)], category: 'billing' })),
    row(ticket({ id: 'replied-due', status: 'waiting_on_client', messages: [msg('client', 3 * DAY), msg('operator', 2 * DAY)] }), { notes: [], followUpAt: NOW - 2 * HOUR }),
    row(ticket({ id: 'replied-later', status: 'in_progress', messages: [msg('client', 2 * DAY), msg('operator', 6 * HOUR)] }), { notes: [], followUpAt: NOW + 2 * DAY }),
    row(ticket({ id: 'resolved', status: 'resolved', messages: [msg('client', 4 * DAY), msg('operator', 3 * DAY)] }), { notes: [], followUpAt: NOW - DAY }),
    row(ticket({ id: 'closed', status: 'closed', messages: [msg('client', 12 * DAY)] })),
  ];
}

test('the five views and their counts, with the search applied to every count', () => {
  assert.deepEqual(VIEWS.map((v) => v.label), ['Needs reply', 'Replied', 'Follow-up due', 'Resolved and closed', 'All']);
  const rows = sampleRows();
  assert.deepEqual(viewCounts(rows, parseQuery(''), ctx), { needs: 2, replied: 2, follow: 1, done: 2, all: 6 });
  // A resolved ticket's follow-up is never due.
  assert.deepEqual(viewCounts(rows, parseQuery('cat:billing'), ctx), { needs: 1, replied: 0, follow: 0, done: 0, all: 1 });
  // Each count equals what its tab lists.
  for (const v of VIEWS) {
    assert.equal(
      visibleRows(rows, { view: v.id, query: '', sort: 'wait', ...ctx }).length,
      viewCounts(rows, parseQuery(''), ctx)[v.id],
      v.id,
    );
  }
});

test('follow-up due: today or earlier, on a ticket that isn\'t done; presets land at 9am', () => {
  const t = ticket({ status: 'in_progress' });
  const tonight = new Date(2026, 10, 27, 22, 0).getTime();
  const tomorrow = new Date(2026, 10, 28, 9, 0).getTime();
  assert.ok(isFollowUpDue(t, { notes: [], followUpAt: tonight }, NOW), 'later today is due today');
  assert.ok(isFollowUpDue(t, { notes: [], followUpAt: NOW - DAY }, NOW), 'overdue stays due');
  assert.ok(!isFollowUpDue(t, { notes: [], followUpAt: tomorrow }, NOW));
  assert.ok(!isFollowUpDue(ticket({ status: 'closed' }), { notes: [], followUpAt: NOW - DAY }, NOW));
  assert.ok(!isFollowUpDue(t, { notes: [] }, NOW));
  assert.equal(followUpAtFor(1, NOW), tomorrow);
  assert.equal(followUpAtFor(3, NOW), new Date(2026, 10, 30, 9, 0).getTime());
  assert.equal(followUpAtFor(7, NOW), new Date(2026, 11, 4, 9, 0).getTime(), 'across a month end');
  assert.equal(followUpAtFromDate('2026-11-28'), tomorrow);
  assert.equal(followUpAtFromDate('nope'), null);
  assert.equal(dateInputValue(tomorrow), '2026-11-28');
  assert.equal(dateInputValue(undefined), '');
});

test('default sort is waiting longest: the oldest client message first', () => {
  const rows = sampleRows();
  const needs = visibleRows(rows, { view: 'needs', query: '', sort: 'wait', ...ctx }).map((r) => r.ticket.id);
  assert.deepEqual(needs, ['needs-old', 'needs-new']);
  // All groups by whose turn it is, in display order, so j/k and "n of m" follow the screen.
  const all = visibleRows(rows, { view: 'all', query: '', sort: 'wait', ...ctx }).map((r) => turnOf(r.ticket));
  assert.deepEqual(all, ['needs', 'needs', 'replied', 'replied', 'done', 'done']);
});

// ── Rows and thread ────────────────────────────────────────────────────────

test('the snippet is the last message with who wrote it in front', () => {
  assert.deepEqual(snippetOf(ticket({ messages: [msg('client', HOUR, 'Help')] })), { who: 'New', text: 'Help' });
  assert.deepEqual(snippetOf(ticket({ messages: [msg('client', DAY), msg('operator', 2 * HOUR), msg('client', HOUR, 'Sent it')] })), { who: 'Client', text: 'Sent it' });
  assert.deepEqual(snippetOf(ticket({ messages: [msg('client', DAY), msg('operator', HOUR, 'Done')] })), { who: 'Replied', text: 'Done' });
});

test('the thread shows notes and status changes in time order without writing either into messages[]', () => {
  const t = ticket({
    messages: [msg('client', 3 * DAY), msg('operator', DAY)],
    activity: [{ at: NOW - 3 * DAY, kind: 'created', text: 'Ticket opened' }, { at: NOW - 2 * DAY, kind: 'status', text: 'Status set to In progress' }],
  });
  const before = JSON.stringify(t);
  const items = threadItems(t, [{ id: 'n1', at: NOW - 2 * HOUR, text: 'internal only' }]);
  assert.deepEqual(items.map((i) => i.kind), ['message', 'event', 'message', 'note']);
  assert.equal(JSON.stringify(t), before, 'the ticket is untouched');
  assert.equal(t.messages.length, 2);
});

// ── Notes never reach a client ─────────────────────────────────────────────

test('notes, follow-ups and saved replies live under console keys the portal never reads', () => {
  assert.equal(ticketMetaKey('abc'), 'jdd:console:ticket-meta:v1:abc');
  for (const k of [TICKET_META_PREFIX, SAVED_REPLIES_KEY]) {
    assert.ok(k.startsWith('jdd:console:'), k);
    assert.ok(!k.startsWith(TICKET_KEY_PREFIX) && k !== TICKET_INDEX, `${k} is not a shared ticket key`);
  }
});

test('a note is added to the console meta and nowhere else', () => {
  const t = ticket();
  const before = JSON.stringify(t);
  const change = parseMetaChange({ id: t.id, note: '  Wrap photos are in the drive  ' });
  assert.deepEqual(change, { kind: 'note', text: 'Wrap photos are in the drive' });
  const meta = applyMetaChange(normalizeMeta(null), change, NOW, 'n1');
  assert.deepEqual(meta.notes, [{ id: 'n1', at: NOW, text: 'Wrap photos are in the drive' }]);
  assert.equal(JSON.stringify(t), before);
  // Follow-up and read changes, and junk.
  assert.equal(applyMetaChange(meta, parseMetaChange({ followUpAt: NOW + DAY }), NOW, 'x').followUpAt, NOW + DAY);
  assert.equal('followUpAt' in applyMetaChange({ notes: [], followUpAt: 5 }, parseMetaChange({ followUpAt: null }), NOW, 'x'), false);
  assert.equal(applyMetaChange(meta, parseMetaChange({ read: true }), NOW, 'x').lastReadAt, NOW);
  for (const bad of [{ note: '' }, { note: 3 }, { followUpAt: 'tomorrow' }, { followUpAt: -1 }, {}, null]) {
    assert.ok('error' in parseMetaChange(bad), JSON.stringify(bad));
  }
  assert.deepEqual(normalizeMeta({ notes: [{ bad: 1 }], followUpAt: 'x' }), { notes: [] });
});

test('the meta route and store cannot write the ticket or send mail; the reply route takes no note', () => {
  for (const f of ['src/app/api/tickets/meta/route.ts', 'src/lib/ticketConsoleStore.ts', 'src/app/api/tickets/saved-replies/route.ts']) {
    const src = read(f);
    assert.ok(!/patchTicket|saveTicket|appendTicketMessage/.test(src), `${f} never writes the shared ticket`);
    assert.ok(!/emails\/|notifyClient|resend/i.test(src), `${f} sends no email`);
  }
  const ticketsRoute = read('src/app/api/tickets/route.ts');
  assert.ok(!/\bnote\b\s*[:?]/.test(ticketsRoute.split('interface PatchBody')[1].split('}')[0]), 'PatchBody has no note field');
  assert.match(ticketsRoute, /author: 'operator'/, 'the only message the console writes is an operator reply');
  // The UI sends a note to the meta route, never to /api/tickets.
  const view = read('src/components/tickets/TicketsView.tsx');
  assert.match(view, /fetch\('\/api\/tickets\/meta'/);
  const detail = read('src/components/tickets/TicketDetail.tsx');
  assert.match(detail, /onMeta\(\{ note: text \}\)/);
  assert.ok(!/onPatch\(\{[^}]*note/.test(detail));
});

test('end to end: a saved note leaves the ticket, its thread and the client email exactly as they were', () => {
  // Runs the real store (in sample mode, in memory) and the real email builder in a child process:
  // both are server-only, which loads only under the react-server condition.
  const script = `
    const pick = (m) => ({ ...(m.default ?? {}), ...m });
    const { sampleStore } = pick(await import('./src/lib/ticketSamples.ts'));
    const { changeTicketMeta, readTicketMetas } = pick(await import('./src/lib/ticketConsoleStore.ts'));
    const { buildTicketUpdateEmail } = pick(await import('./src/lib/emails/ticket-update.ts'));
    const NOTE = 'INTERNAL-NOTE-' + Math.random().toString(36).slice(2);
    const before = JSON.stringify(sampleStore().get('t2'));
    await changeTicketMeta('t2', { kind: 'note', text: NOTE });
    await changeTicketMeta('t2', { kind: 'followUp', at: Date.now() + 86400000 });
    const after = sampleStore().get('t2');
    const reply = sampleStore().patch('t2', { message: 'A real reply' });
    const emails = [buildTicketUpdateEmail(reply, 'reply'), buildTicketUpdateEmail(reply, 'status')];
    const meta = (await readTicketMetas(['t2'])).t2;
    console.log(JSON.stringify({
      same: JSON.stringify(after) === before,
      inMessages: JSON.stringify(reply.messages).includes(NOTE),
      inTicket: JSON.stringify(reply).includes(NOTE),
      inEmail: emails.some((e) => (e.subject + e.html + e.text).includes(NOTE)),
      replyInEmail: emails[0].text.includes('A real reply'),
      inMeta: meta.notes.some((n) => n.text === NOTE),
    }));
  `;
  const out = execFileSync(process.execPath, ['--conditions=react-server', '--import', 'tsx', '--input-type=module', '-e', script], {
    cwd: ROOT,
    env: { ...process.env, CONSOLE_TICKET_SAMPLES: '1', KV_REST_API_URL: '', KV_REST_API_TOKEN: '' },
    encoding: 'utf8',
  });
  const r = JSON.parse(out.trim().split('\n').pop());
  assert.deepEqual(r, { same: true, inMessages: false, inTicket: false, inEmail: false, replyInEmail: true, inMeta: true });
});

test('saved replies: add once, remove by id', () => {
  let list = addSavedReply([], ' Thanks, looking now ', NOW, 's1');
  assert.deepEqual(list, [{ id: 's1', text: 'Thanks, looking now', createdAt: NOW }]);
  assert.equal(addSavedReply(list, 'Thanks, looking now', NOW, 's2'), list, 'no duplicate');
  assert.equal(addSavedReply(list, '   ', NOW, 's3'), list);
  list = addSavedReply(list, 'Live now', NOW, 's2');
  assert.deepEqual(removeSavedReply(list, 's1').map((s) => s.id), ['s2']);
});

// ── Client card ────────────────────────────────────────────────────────────

test('the client card names the plan from PLAN_LABELS and links Manage to the right site', () => {
  const ctx2 = (slug, plan, sites) => ({ slug, plan, brandName: sites[0][1], sites: sites.map(([s, b, c]) => ({ slug: s, brandName: b, canonical: c ?? null })) });
  const map = ticketClientsFrom([
    ctx2('sample-plumbing', 'starter', [['sample-plumbing', 'Sample Plumbing', 'sampleplumbing.test']]),
    ctx2('lawn', 'enterprise', [['lawn-site-1', 'Lawn North'], ['lawn-site-2', 'Lawn South']]),
  ]);
  assert.equal(map['sample-plumbing'].planLabel, PLAN_LABELS.starter.name);
  assert.notEqual(map['sample-plumbing'].planLabel, 'Starter', 'the id starter is not shown as Starter');
  assert.equal(map['sample-plumbing'].liveUrl, 'https://sampleplumbing.test');
  assert.equal(manageHref(map['sample-plumbing']), '/c/sample-plumbing/manage/overview');
  assert.equal(manageHref(map['lawn-site-2']), '/c/lawn/manage/overview?site=lawn-site-2');
  assert.match(map['lawn-site-2'].liveUrl, /^https:\/\/.+\.vercel\.app$/);
});

// ── The page ───────────────────────────────────────────────────────────────

test('the list works at narrow widths: the "Not enough room" block is gone', () => {
  const view = read('src/components/tickets/TicketsView.tsx');
  assert.ok(!/Not enough room/.test(view));
  assert.ok(!/innerWidth\s*<\s*900/.test(view));
  assert.match(read('src/components/tickets/tickets.module.css'), /@media \(max-width: 640px\)/);
});

test('sample mode never touches the real tickets stamp', () => {
  const route = read('src/app/api/boards/[board]/opened/route.ts');
  const i = route.indexOf("board === 'tickets' && sampleMode()");
  assert.ok(i > -1 && i < route.indexOf('if (!boardOpenedConfigured())'), 'checked before any KV call');
});
