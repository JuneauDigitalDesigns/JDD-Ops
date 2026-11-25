// The Customers board moved down to Starter + AI Receptionist (Xander, 2026-11-25; @jdd/schema
// v1.47.0). The calendar, customer texting and review requests stay Growth and Enterprise, and the
// website plan has the Inbox only.
//
// What shipped wrong before this: the sales tool's plan table is a hand-copied grid, and after the
// gate moved it still showed no Customer pipeline on Starter + AI, which is read out on calls. So
// the grid is held to the portal's own gate (`siteFeature`) here, not to a second copy of the rule.
// The close wizard, plan-change and downgrade panel lines are approved word for word (G11, G12,
// H12, H14, H15).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { siteFeature } from '@jdd/schema';
import { PLAN_ROWS, TIERS } from '../src/lib/sales-tool.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (rel) => readFileSync(join(SRC, rel), 'utf8');

/** A live, wired site on this plan, as the portal sees it. */
const site = (plan) => ({
  slug: 'acme',
  plan,
  status: 'live',
  ...(plan === 'website' ? {} : { receptionistMode: 'forwarded' }),
  airtableBaseId: plan === 'website' ? null : 'appAAAAAAAAAAAAAA',
  vercelProjectId: 'prj_1',
  a2pStatus: 'verified',
});

const onPlan = (plan, feature) => siteFeature(site(plan), feature).state !== 'not-on-plan';

test('the schema gate: board on Starter + AI, calendar and texting Growth and Enterprise only', () => {
  assert.deepEqual(
    TIERS.map((t) => [t.id, onPlan(t.id, 'crm'), onPlan(t.id, 'calendar'), onPlan(t.id, 'messaging')]),
    [
      ['website', false, false, false],
      ['starter', true, false, false],
      ['growth', true, true, true],
      ['enterprise', true, true, true],
    ],
  );
  // The legacy web-only shape is a website client, not a Starter + AI one.
  const legacy = { ...site('starter'), receptionistMode: 'declined', airtableBaseId: null };
  assert.equal(siteFeature(legacy, 'crm').state, 'not-on-plan');
});

test("the sales tool's Customer pipeline row is the portal's own crm gate", () => {
  const row = PLAN_ROWS.find((r) => r.label === 'Customer pipeline');
  assert.ok(row, 'the Customer pipeline row exists');
  TIERS.forEach((t, i) => {
    assert.equal(row.cells[i].kind === 'yes', onPlan(t.id, 'crm'), `${t.id}: the table and the portal disagree`);
  });
});

test("H13: the sales tool's Calendar row is the portal's own calendar gate", () => {
  const row = PLAN_ROWS.find((r) => r.label === 'Calendar');
  assert.ok(row, 'the Calendar row exists');
  assert.deepEqual(
    row.cells.map((c) => c.kind),
    ['no', 'no', 'yes', 'yes'],
    'ticked for Growth and Enterprise only',
  );
  TIERS.forEach((t, i) => {
    assert.equal(row.cells[i].kind === 'yes', onPlan(t.id, 'calendar'), `${t.id}: the table and the portal disagree`);
  });
});

test("the sales tool's customer texts row is the portal's own messaging gate", () => {
  const row = PLAN_ROWS.find((r) => r.label === 'Customer texts and Google reviews');
  assert.ok(row);
  TIERS.forEach((t, i) => {
    assert.equal(row.cells[i].kind !== 'no', onPlan(t.id, 'messaging'), t.id);
  });
});

test('G11: the close wizard plan line, word for word', () => {
  const src = read('components/close/CloseWizard.tsx');
  assert.match(src, /planOfOrder\(order\) === 'website'\) return 'Website';/);
  assert.match(src, /order\.plan === 'starter'\) return 'Website, AI receptionist and CRM';/);
  assert.match(src, /return 'Website, AI receptionist, CRM and calendar';/);
  assert.ok(!src.includes("'Website and AI receptionist'"), 'the old Starter + AI line is gone');
});

test('G12: the Growth → Starter + AI downgrade item, word for word', () => {
  const src = read('components/manage/PlanDowngradePanel.tsx').replace(/\s+/g, ' ');
  assert.ok(
    src.includes(
      'The calendar, customer texting and review requests are withdrawn; the Customers board and Inbox stay.',
    ),
  );
  assert.ok(!src.includes('CRM access is withdrawn'), 'the old item is gone');
});

test('H12: the move down to the website plan says the Customers board goes, word for word', () => {
  const src = read('components/manage/WebsiteDowngradePanel.tsx').replace(/\s+/g, ' ');
  assert.ok(src.includes('The client loses the Customers board; the Inbox stays, and past calls stay viewable.'));
});

test('H14: the upgrade from the website plan says the Customers board unlocks, word for word', () => {
  const src = read('components/manage/PlanControl.tsx').replace(/\s+/g, ' ');
  const line = 'The Customers board unlocks too, and works straight away.';
  assert.ok(src.includes(line));
  // Only an upgrade from the website plan gains the board; Starter + AI → Growth already has it.
  const at = src.indexOf(line);
  assert.ok(src.lastIndexOf("{from === 'website' && (", at) > src.lastIndexOf('</p>', at), 'gated on from === website');
});

test('H15: the Growth downgrade names the plan Starter + AI Receptionist, not Starter', () => {
  // The component itself: what the operator sees, not the file's header comment.
  const panel = read('components/manage/PlanDowngradePanel.tsx').split('export default function PlanDowngradePanel')[1];
  assert.match(panel, /const starter = PLAN_LABELS\.starter\.name;/);
  for (const old of ['the Starter terms', 'to Starter on', 'to Starter at', '— Starter runs', 'the Starter cap']) {
    assert.ok(!panel.includes(old), `still says "${old}"`);
  }
  const route = read('app/api/manage/plan/downgrade/execute/route.ts');
  assert.ok(route.includes('it emails the client the ${PLAN_LABELS.starter.name} terms'));
  assert.ok(!route.includes('it emails the client the Starter terms'));
});
