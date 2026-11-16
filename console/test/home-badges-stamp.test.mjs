// The home badges' rules after the front-to-back test (run 2, 2026-11-15) and the Clients badge
// (2026-11-16).
//
// What shipped and broke: "new since you last opened" was a time each browser saved in its own
// localStorage when you LEFT a board. A window that had never left a board had no stamp, so its
// Leads and Tickets badges stayed hidden however many leads arrived, and two windows disagreed.
// Now one stamp per board lives in console KV, saved when the board opens; a first-ever visit
// counts the last 7 days; Tickets counts open, not-started tickets instead of arrivals; and the
// Clients card counts self-serve signups.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { newSince, isBoard, FIRST_VISIT_WINDOW_MS } from '../src/lib/boardOpened.ts';
import { signupOrigin } from '../src/lib/signupOrigin.ts';
import { intakeOrigin } from '@jdd/schema';
import { badgeView } from '../src/lib/homeBadges.ts';
import { countOpenNotStarted } from '../src/lib/ticket-meta.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (rel) => readFileSync(join(SRC, rel), 'utf8');

test('"new" counts from the last opening, or the last 7 days on a first-ever visit', () => {
  const now = 1_800_000_000_000;
  assert.equal(newSince(1_700_000_000_000, now), 1_700_000_000_000);
  assert.equal(FIRST_VISIT_WINDOW_MS, 7 * 24 * 60 * 60 * 1000);
  assert.equal(newSince(null, now), now - FIRST_VISIT_WINDOW_MS, 'no stamp: a week, never "nothing"');
  assert.equal(newSince(0, now), now - FIRST_VISIT_WINDOW_MS);
  assert.equal(newSince(Number.NaN, now), now - FIRST_VISIT_WINDOW_MS);
});

test('the three boards with a stamp', () => {
  for (const b of ['leads', 'tickets', 'clients']) assert.ok(isBoard(b), b);
  for (const b of ['calendar', '', 'leads ', null]) assert.ok(!isBoard(b), String(b));
});

test('the stamp is kept once, in console KV, and recorded with the previous one read back in one step', () => {
  const store = read('lib/boardOpenedStore.ts');
  assert.match(store, /jdd:console:board-opened:v1:\$\{board\}/);
  assert.match(store, /\.set\(boardOpenedKey\(board\), now, \{ get: true \}\)/, 'SET … GET, not a read then a write');
  assert.ok(!/\bex:|expire/i.test(store), 'no TTL: a lapse would re-mark a week as new');
});

test('each board records its opening when it loads; the Leads chooser only reads', () => {
  assert.match(read('components/leads/LeadsView.tsx'), /useBoardOpened\('leads', 'mark'\)/);
  assert.match(read('components/tickets/TicketsView.tsx'), /useBoardOpened\('tickets', 'mark'\)/);
  assert.match(read('components/picker/ClientIndex.tsx'), /useBoardOpened\('clients', 'mark'\)/);
  assert.match(read('components/leads/LeadsChooser.tsx'), /useBoardOpened\('leads', 'read'\)/);
  for (const f of ['components/leads/LeadsView.tsx', 'components/tickets/TicketsView.tsx', 'components/leads/LeadsChooser.tsx', 'components/hub/HubView.tsx']) {
    assert.ok(!/localStorage/.test(read(f)), `${f} keeps no stamp in the browser`);
  }
});

test('the home counts read the stamps and never move them; the page sends no stamp of its own', () => {
  const route = read('app/api/home/counts/route.ts');
  assert.match(route, /readBoardOpened\(/);
  assert.ok(!/markBoardOpened/.test(route), 'opening the home page must not clear a board');
  assert.match(route, /countSelfServeSignupsSince\(await sinceOpened\('clients'\)\)/);
  assert.match(route, /countOpenTickets\(\)/);
  const hub = read('components/hub/HubView.tsx');
  assert.ok(!/leadsSince|ticketsSince/.test(hub));
});

test('self-serve vs a call close: the stamped ids first, then the order\'s address claim', () => {
  assert.equal(intakeOrigin({ orderId: 'ord_1' }), 'operator-call');
  assert.equal(intakeOrigin({ orderId: 'ord_1', purchaseId: 'pur_1' }), 'operator-call', 'an order always wins');
  assert.equal(intakeOrigin({ purchaseId: 'pur_1' }), 'self-serve');
  assert.equal(intakeOrigin({}), null, 'an older intake decides nothing from ids');
  // Ids beat the claim either way.
  assert.equal(signupOrigin({ purchaseId: 'pur_1' }, true), 'self-serve');
  assert.equal(signupOrigin({ orderId: 'ord_1' }, false), 'operator-call');
  // Older intakes fall back to whether an operator order claims the address.
  assert.equal(signupOrigin({}, true), 'operator-call');
  assert.equal(signupOrigin({}, false), 'self-serve');
});

test('Tickets counts open, not started: a ticket moved to In progress drops off, a reopened one counts again', () => {
  const t = (status) => ({ status });
  const queue = [t('open'), t('open'), t('in_progress'), t('waiting_on_client'), t('resolved'), t('closed'), null];
  assert.equal(countOpenNotStarted(queue), 2);
  queue[0] = t('in_progress');
  assert.equal(countOpenNotStarted(queue), 1, 'started: off the badge');
  queue[4] = t('open');
  assert.equal(countOpenNotStarted(queue), 2, 'reopened by the client: back on');
  assert.match(read('lib/ticketStore.ts'), /countOpenNotStarted\(/);
  assert.ok(!/countTicketsSince/.test(read('lib/ticketStore.ts')), 'the arrival count is gone: Tickets reads no stamp');
});

test('two callers share one stamp: the key depends on the board alone, nothing per browser', () => {
  const store = read('lib/boardOpenedStore.ts');
  assert.match(store, /export const boardOpenedKey = \(board: Board\) => `jdd:console:board-opened:v1:\$\{board\}`;/);
  const route = read('app/api/boards/[board]/opened/route.ts');
  assert.match(route, /markBoardOpened\(b\)/);
  assert.match(route, /readBoardOpened\(b\)/);
  assert.ok(!/searchParams|headers|cookies/.test(route), 'no caller-specific input reaches the stamp');
});

test('Tickets: open and not started, worded as approved', () => {
  assert.deepEqual(badgeView('tickets', 2), {
    text: '2',
    style: 'new',
    title: '2 open, not started',
    srSuffix: ', 2 open, not started',
  });
  assert.equal(badgeView('tickets', 0), null);
});

test('Clients: H13 and H14 word for word, "Clients, {n} new" for a screen reader, 99+ above 99', () => {
  assert.deepEqual(badgeView('clients', 1), {
    text: '1',
    style: 'new',
    title: '1 new signup from the agency site since you last opened Clients',
    srSuffix: ', 1 new',
  });
  assert.equal(badgeView('clients', 3).title, '3 new signups from the agency site since you last opened Clients');
  assert.equal(badgeView('clients', 120).text, '99+');
  assert.equal(badgeView('clients', 0), null);
  assert.deepEqual(badgeView('clients', 'error'), { text: '?', style: 'error', title: 'Couldn’t check for new signups', srSuffix: '' });
});

test('the Clients card carries the badge', () => {
  assert.match(read('components/hub/HubView.tsx'), /href: '\/clients',[\s\S]{0,200}badge: 'clients'/);
});
