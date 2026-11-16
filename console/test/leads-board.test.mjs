// The leads board, v4 (Xander, 2026-11-15; mockup "Leads Board v1" v4 approved, with his answers).
//
// What each test holds:
//   - no lead is ever marked "won": the stages are New, Contacted, Scheduled, New client and Lost,
//     and a stored won/qualified/quoted lead reads as its new stage;
//   - a lead becomes a New client only through the close wizard's conversion, and is then locked:
//     no route moves it anywhere, and the only move is the 24-hour one to Client Lead Cards;
//   - before that, nothing puts a lead in New client: a drop there only asks to open the wizard,
//     and the lead keeps the stage it had;
//   - Leads always opens on the chooser, never on a remembered view;
//   - Add to calendar moves a lead to Scheduled only once the event is created and reads back.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  normaliseStage, stageMoveError, dropAction, dueForClientCards, becameClientAt, inClientCards,
  stageAfterConfirmedEvent, CLIENT_CARDS_AFTER_MS, BOARD_STAGES,
} from '../src/lib/leadStages.ts';
import { LEAD_STAGES } from '../src/lib/leadTypes.ts';
import { BOARD } from '../src/lib/lead-board-copy.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (rel) => readFileSync(join(SRC, rel), 'utf8');
const rel = (p) => relative(SRC, p).split(sep).join('/');
function sourceFiles(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) out.push(...sourceFiles(full));
    else if (/\.(ts|tsx)$/.test(name)) out.push(full);
  }
  return out;
}

const HOUR = 60 * 60 * 1000;
const lead = (over = {}) => ({ id: 'l1', receivedAt: 1, source: 'form', stage: 'new', name: 'A', businessName: 'Acme', phone: '', planInterest: null, activity: [], ...over });

// ── No "won" ──────────────────────────────────────────────────────────────────────────────────

test('the stages are New, Contacted, Scheduled, New client and Lost; there is no won', () => {
  assert.deepEqual(LEAD_STAGES, ['new', 'contacted', 'scheduled', 'client', 'lost']);
  assert.deepEqual(BOARD_STAGES, ['new', 'contacted', 'scheduled', 'client']);
});

test('a stored lead reads as its new stage (the approved mapping table)', () => {
  assert.equal(normaliseStage(lead({ stage: 'new' })), 'new');
  assert.equal(normaliseStage(lead({ stage: 'qualified' })), 'contacted');
  assert.equal(normaliseStage(lead({ stage: 'quoted' })), 'scheduled');
  assert.equal(normaliseStage(lead({ stage: 'won', convertedSlug: 'acme' })), 'client');
  assert.equal(normaliseStage(lead({ stage: 'won', clientRecordId: 'c1' })), 'client');
  assert.equal(normaliseStage(lead({ stage: 'won' })), 'scheduled', 'won without a client is a sale in progress');
  assert.equal(normaliseStage(lead({ stage: 'lost' })), 'lost');
  assert.equal(normaliseStage(lead({ stage: 'nonsense' })), 'new');
  // A lead with a client behind it is a client whatever its stored stage says.
  assert.equal(normaliseStage(lead({ stage: 'quoted', convertedSlug: 'acme' })), 'client');
});

test('nothing in the console writes or tests for a lead stage of won', () => {
  // The client RECORD has its own lifecycle (@jdd/schema `Stage`, where "won" is a client stage),
  // set through ensureClientRecord; that is not a lead stage. leadStages.ts reads old records.
  const offenders = sourceFiles(SRC)
    .map((f) => [rel(f), readFileSync(f, 'utf8')])
    .filter(([r]) => !r.startsWith('lib/clientRecord') && r !== 'lib/leadStages.ts')
    .filter(([, t]) => t.split('\n').some((line) => !/ensureClientRecord/.test(line)
      && /stage\s*(===|!==|:)\s*'won'|stage === "won"|LEAD_LABEL\.won|\bwon:\s*'Won'|new Set\(\['won'/.test(line)))
    .map(([r]) => r);
  assert.deepEqual(offenders, []);
});

test('the simple convert and the name-match auto-convert are gone', () => {
  assert.equal(existsSync(join(SRC, 'lib/leadConversion.ts')), false);
  const callers = sourceFiles(SRC).filter((f) => /\b(convertLead|reconcileWon)\(/.test(readFileSync(f, 'utf8'))).map(rel);
  assert.deepEqual(callers, []);
});

// ── New client: only by conversion, then locked ──────────────────────────────────────────────

test('nothing but the conversion moves a lead into New client', () => {
  for (const from of ['new', 'contacted', 'scheduled', 'lost']) {
    assert.ok(stageMoveError(lead({ stage: from }), 'client'), `${from} → client is refused`);
  }
  // The one writer that may: markLeadClient, called only by the paid close.
  const callers = sourceFiles(SRC).filter((f) => /\bmarkLeadClient\(/.test(readFileSync(f, 'utf8'))).map(rel).sort();
  assert.deepEqual(callers, ['lib/closeConvert.ts', 'lib/leadQueue.ts']);
  assert.match(read('lib/closeConvert.ts'), /if \(!isOrderPaid\(order\.status\)\)/);
});

test('a New client is locked: no stage change from any route', () => {
  const client = lead({ stage: 'client', convertedSlug: 'acme', becameClientAt: 10 });
  for (const to of ['new', 'contacted', 'scheduled', 'lost']) {
    assert.ok(stageMoveError(client, to), `client → ${to} is refused`);
  }
  // A legacy won lead with a client behind it is locked the same way.
  assert.ok(stageMoveError(lead({ stage: 'won', convertedSlug: 'acme' }), 'contacted'));
  // patchLead enforces it, so every route that writes a lead does too.
  const queue = read('lib/leadQueue.ts');
  assert.match(queue, /const refused = stageMoveError\(prev, patch\.stage\);/);
  assert.match(queue, /throw new LeadStageError\(refused\)/);
  // The PATCH route answers it as a refusal, not a crash.
  assert.match(read('app/api/leads/route.ts'), /e instanceof LeadStageError/);
});

test('the lead stays in the stage it had: a drop on New client only asks to open the wizard', () => {
  for (const from of ['new', 'contacted', 'scheduled']) assert.equal(dropAction(from, 'client'), 'ask-close');
  assert.equal(dropAction('client', 'scheduled'), 'none', 'a client card does not move');
  assert.equal(dropAction('new', 'contacted'), 'move');
  assert.equal(dropAction('contacted', 'contacted'), 'move', 'reordering within a column');
  const board = read('components/leads/LeadBoard.tsx');
  assert.match(board, /dropAction\(from, to\)/);
  assert.match(board, /onAskClose\(id\)/);
  // The phone's Move to sheet takes the same path.
  assert.match(read('components/leads/LeadsView.tsx'), /dropAction\(/);
});

// ── The 24-hour move ─────────────────────────────────────────────────────────────────────────

test('a New client moves to Client Lead Cards 24 hours after it became a client, on load', () => {
  assert.equal(CLIENT_CARDS_AFTER_MS, 24 * HOUR);
  const at = 1_000 * HOUR;
  const client = lead({ stage: 'client', convertedSlug: 'acme', becameClientAt: at });
  assert.equal(dueForClientCards(client, at + 23 * HOUR), false);
  assert.equal(dueForClientCards(client, at + 24 * HOUR + 1), true);
  assert.equal(dueForClientCards({ ...client, clientCardsAt: at + 25 * HOUR }, at + 48 * HOUR), false, 'moves once');
  assert.equal(dueForClientCards(lead({ stage: 'scheduled' }), at * 2), false);
  assert.equal(inClientCards({ ...client, clientCardsAt: 5 }), true);
  // Converted before the stamp existed: the "converted" activity line's time, else due at once.
  const legacy = lead({ stage: 'won', convertedSlug: 'acme', activity: [{ at: 77, kind: 'converted', text: 'Converted to client — acme' }] });
  assert.equal(becameClientAt(legacy), 77);
  assert.equal(dueForClientCards(lead({ stage: 'won', convertedSlug: 'acme' }), 1), true);
  // The board's GET does it; no scheduled job.
  assert.match(read('app/api/leads/route.ts'), /moveDueClientCards\(/);
});

// ── The chooser ──────────────────────────────────────────────────────────────────────────────

test('Leads always opens on the chooser, never on a remembered view', () => {
  const page = read('app/leads/page.tsx');
  assert.match(page, /return <LeadsChooser \/>;/);
  // The one redirect is a link to a lead (?open=), to the view that holds it.
  assert.equal((page.match(/redirect\(/g) ?? []).length, 1);
  assert.match(page, /if \(open\) \{[\s\S]*redirect\(/);
  const chooser = read('components/leads/LeadsChooser.tsx');
  for (const src of [page, chooser]) {
    assert.ok(!/sessionStorage|lastView|LAST_VIEW|leads:view|leads:last/.test(src), 'nothing remembers a view');
    assert.ok(!/router\.(replace|push)\(['`]\/leads\/(live|clients)['`]\)/.test(src), 'nothing skips the chooser');
  }
  // The chooser reads Live Leads' last-opened stamp for "{n} new" and never clears it: 'read', not
  // 'mark' (only opening Live Leads moves it). Nothing is kept in browser storage any more.
  assert.match(chooser, /useBoardOpened\('leads', 'read'\)/);
  assert.ok(!/'mark'/.test(chooser), 'the chooser never records an opening');
  assert.ok(!/localStorage/.test(chooser));
  assert.ok(existsSync(join(SRC, 'app/leads/live/page.tsx')));
  assert.ok(existsSync(join(SRC, 'app/leads/clients/page.tsx')));
  assert.equal(BOARD.live, 'Live Leads');
  assert.equal(BOARD.clientCards, 'Client Lead Cards');
});

test('a Client Lead Card opens the lead card without the Sales tool', () => {
  const modal = read('components/leads/LeadModal.tsx');
  assert.match(modal, /\{!clientCard && \(/);
  assert.match(read('components/leads/ClientLeadCards.tsx'), /clientCard/);
});

test('Close on call is gone from the lead card; the board drop is the way in', () => {
  const modal = read('components/leads/LeadModal.tsx');
  assert.ok(!/Close on call/.test(modal.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '')));
  // Since 2026-11-15 the card links to the wizard only to resume a close already under way (below).
  const links = modal.match(/\/close`/g) ?? [];
  assert.equal(links.length, 1, 'one link to the wizard: Resume close wizard');
  assert.match(modal, /\{canResumeClose && \(\s*<Link\s+href=\{`\/leads\/\$\{lead\.id\}\/close`\}/);
});

// Xander, 2026-11-15: "if a lead is sitting in a onboarding stage, meaning the on sales wizard was
// started and information had begun to be collected then clicking on the card should surface a
// resume onboarding wizard button next to the add to calendar button ... two ways in, one only
// appears once the wizard has been opened and used."
test('Resume close wizard shows only while a close is under way and unpaid', async () => {
  const { canResumeClose } = await import('../src/lib/closeSteps.ts');
  // Started and used: the wizard saved an order (its Order step writes one), not yet paid.
  for (const status of ['draft', 'terms-accepted', 'awaiting-payment']) assert.equal(canResumeClose({ status }), true, status);
  // Not started, or past the wizard's job: paid (the Leads page converts it), fulfilled, cancelled, expired.
  for (const status of ['paid', 'fulfilled', 'cancelled', 'expired']) assert.equal(canResumeClose({ status }), false, status);
  // The open-orders read names those leads, through the same rule.
  const route = read('app/api/sales/orders/route.ts');
  assert.match(route, /if \(canResumeClose\(parsed\.data\)\) resumable\.push\(parsed\.data\.leadId\);/);
  // Live Leads passes it to the card, never for a client; the card shows it beside Add to calendar.
  const view = read('components/leads/LeadsView.tsx');
  assert.match(view, /canResumeClose=\{resumable\.includes\(openLead\.id\) && openLead\.stage !== 'client'\}/);
  const { CARD } = await import('../src/lib/lead-sales-ui-copy.ts');
  assert.equal(CARD.resumeClose, 'Resume close wizard');
  const modal = read('components/leads/LeadModal.tsx');
  const resume = modal.indexOf('{CARD.resumeClose}');
  const calendar = modal.indexOf('<CalendarPlus size={13} /> Add to calendar');
  assert.ok(resume > 0 && calendar > resume, 'beside Add to calendar, before it');
});

// ── Add to calendar → Scheduled ──────────────────────────────────────────────────────────────

test('Add to calendar moves a lead to Scheduled only once the event is confirmed', () => {
  assert.equal(stageAfterConfirmedEvent(lead({ stage: 'new' }), false), null, 'no confirmed event, no move');
  assert.equal(stageAfterConfirmedEvent(lead({ stage: 'new' }), true), 'scheduled');
  assert.equal(stageAfterConfirmedEvent(lead({ stage: 'qualified' }), true), 'scheduled');
  assert.equal(stageAfterConfirmedEvent(lead({ stage: 'lost' }), true), 'scheduled');
  assert.equal(stageAfterConfirmedEvent(lead({ stage: 'scheduled' }), true), null, 'already there');
  assert.equal(stageAfterConfirmedEvent(lead({ stage: 'client', convertedSlug: 'a' }), true), null, 'a client never moves');
  assert.equal(stageAfterConfirmedEvent(lead({ stage: 'client', convertedSlug: 'a', clientCardsAt: 3 }), true), null);
  // The route creates, reads the meeting back, and only then decides.
  const route = read('app/api/meetings/route.ts');
  const created = route.indexOf('await createMeeting(meeting)');
  const readBack = route.indexOf('await getMeeting(meeting.id)');
  const decided = route.indexOf('stageAfterConfirmedEvent(');
  assert.ok(created > 0 && readBack > created && decided > readBack, 'create, then read back, then move');
  assert.match(route, /stageAfterConfirmedEvent\(lead, Boolean\(confirmed\)\)/);
});

test('the board words are the approved ones', () => {
  assert.equal(BOARD.stage.contacted, 'Contacted');
  assert.equal(BOARD.stage.scheduled, 'Scheduled');
  assert.equal(BOARD.stage.client, 'New client');
  assert.equal(BOARD.askClose('Summit Plumbing'), 'Open the close wizard for Summit Plumbing?');
  assert.equal(BOARD.openWizard, 'Open wizard');
  assert.equal(BOARD.clientNote, 'Moves to Client Lead Cards 24 hours after becoming a client.');
  assert.equal(BOARD.moved(['Harbor Plumbing']), 'Harbor Plumbing moved to Client Lead Cards.');
  assert.equal(BOARD.moved(['A', 'B', 'C']), '3 clients moved to Client Lead Cards.');
  const copy = read('lib/lead-board-copy.ts').replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/[–—]/.test(copy), 'no dashes');
});
