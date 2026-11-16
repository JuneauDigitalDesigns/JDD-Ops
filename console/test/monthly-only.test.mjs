// Month to month only (Terms of Service, 2026-11-16), and no billing sync that credits a client.
//
// Annual prepay was withdrawn. On the code before this change these fail: the close wizard
// offered Monthly/Annual chips and "Billed yearly · 12 months for the price of 10", the sales tool
// had a Monthly/Annual toggle with "2 months free", and the go-live price list had nine prices.
//
// The console never writes to Stripe; "Sync billing" proxies to the agency's /api/ops/plan-sync,
// which now refuses a downgrade (it used to move the client down mid-month and credit them). The
// panel has to show that refusal as a refusal, not with the green tick it gave any message
// without the word "fail" in it.
//
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLAN_UI, TIERS, allVisibleCopy } from '../src/lib/sales-tool.ts';

const read = (p) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');

test('the close wizard offers no billing period and quotes a month', () => {
  const src = read('components/close/CloseWizard.tsx');
  assert.doesNotMatch(src, /'annual'/);
  assert.doesNotMatch(src, /Billed yearly|price of 10|2 months free/);
  assert.doesNotMatch(src, /setPeriod/);
  assert.match(src, /const billed = 'Billed monthly';/);
});

test('the sales tool has no annual toggle, price or label', () => {
  for (const t of TIERS) assert.equal('annual' in t, false, t.id);
  assert.deepEqual(Object.keys(PLAN_UI).sort(), ['perMonth', 'theirPick']);
  for (const s of allVisibleCopy()) assert.doesNotMatch(s, /\bannual\b|months free|\/yr\b/i, s);
  const view = read('components/leads/SalesTool.tsx');
  assert.doesNotMatch(view, /setAnnual|PLAN_UI\.annual|PLAN_UI\.monthsFree|PLAN_UI\.perYear/);
});

test('the billing sync panel marks a refused sync as not done, whatever the wording', () => {
  const src = read('components/manage/BillingSyncPanel.tsx');
  assert.doesNotMatch(src, /result\.toLowerCase\(\)\.includes\('fail'\)/);
  assert.match(src, /setResultOk\(Boolean\(body\.ok\)\)/);
});
