// The Customers board moved down to Starter + AI Receptionist (Xander, 2026-11-25; @jdd/schema
// v1.47.0). The calendar, customer texting and review requests stay Growth and Enterprise, and the
// website plan has the Inbox only.
//
// What shipped wrong before this: the sales tool's plan table is a hand-copied grid, and after the
// gate moved it still showed no Customer pipeline on Starter + AI, which is read out on calls. So
// the grid is held to the portal's own gate (`siteFeature`) here, not to a second copy of the rule.
// The close wizard and downgrade panel lines are approved word for word (G11, G12).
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
