// The 14-day free trial in the console (Xander, 2026-12-03: card saved at close, nothing charged,
// both fees charged 14 days after the onboarding form).
//
// What these pin down, each a way the trial could cost money or say something untrue:
//   - the Order step sends the trial to the agency only when it is ticked, and reads it back;
//   - the client-facing card screens never say "Subscribe" or "Payment received" for a trial,
//     and carry the approved card-form sentence;
//   - a trial client isn't provisioned until the subscription that charges them exists, and the
//     paid A2P filings wait for their first charge;
//   - the finances page doesn't count a trial as revenue before it has paid anything.
//
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { orderFormValues, orderSaveBody } from '../src/lib/closeOrderForm.ts';
import {
  PAID_FILINGS,
  TRIAL_FILING_HOLD,
  TRIAL_PROVISIONING_HOLD,
  trialFilingDecision,
  trialProvisioningDecision,
} from '../src/lib/trialHoldRules.ts';
import { classifySubscription } from '../src/lib/financeClients.ts';

const read = (rel) => readFileSync(new URL(`../src/${rel}`, import.meta.url), 'utf8');

const lead = { id: 'lead-1', name: 'Pat Example', businessName: 'Trial Plumbing', phone: '(407) 555-0100', email: 'pat@example.com', planInterest: 'starter', trade: 'plumbing' };
const verticals = [{ id: 'plumbing', label: 'Plumbing' }];
const order = (pricing) => ({
  id: 'ord_t', version: 1, source: 'operator-call', status: 'draft', leadId: 'lead-1', siteSlug: 'trial-plumbing', plan: 'starter', period: 'monthly',
  vertical: 'plumbing', operator: 'xander', receptionistMode: 'forwarded', forwardingNumber: '(407) 555-0199', pricing,
  client: { legalName: 'Trial Plumbing LLC', entityType: 'LLC', address: '1 Example Ave', contactName: 'Pat Example', contactTitle: 'Owner', email: 'pat@example.com', phone: '(407) 555-0111' },
  events: [], createdAt: 1, updatedAt: 2,
});

test('the Order step sends the trial only when ticked, and reads a saved one back', () => {
  const values = orderFormValues(lead, null, verticals);
  assert.equal(values.trial, false, 'a new order starts standard');
  assert.equal('trial' in orderSaveBody(lead.id, values), false, 'a standard order sends nothing');
  assert.equal(orderSaveBody(lead.id, { ...values, trial: true }).trial, true);
  assert.equal(orderFormValues(lead, order({ kind: 'trial', days: 14 }), verticals).trial, true);
  assert.equal(orderFormValues(lead, order({ kind: 'standard' }), verticals).trial, false);
});

test('the Order step offers the switch with the approved label, before the terms', () => {
  const ui = read('components/close/CloseWizard.tsx');
  const orderStep = ui.slice(ui.indexOf('function OrderStep('), ui.indexOf('// ── Terms'));
  assert.match(orderStep, />14-day free trial</);
  assert.match(orderStep, /forwardingNumber, trial,/, 'the save body carries it');
});

test("a trial's card screens say what Xander approved, never 'Subscribe' or 'Payment received'", () => {
  const ui = read('components/close/CloseWizard.tsx');
  assert.match(ui, /preview\.trial \? 'Save card' : 'Subscribe'/);
  assert.match(
    ui.replace(/\s+/g, ' '),
    /By saving your card, you allow Juneau Digital Designs to charge it \{cents\(preview\.trial\.firstChargeCents\)\} when your free trial ends and \{cents\(preview\.recurringCents\)\} each month after that, until you cancel\./,
  );
  // The confirmation for a saved trial card is the wizard's existing "Card added" words.
  const paid = ui.slice(ui.indexOf('function CardPaid('), ui.indexOf('function CardPaid(') + 2500);
  assert.match(paid, /if \(preview\?\.trial\) \{[\s\S]*Card added[\s\S]*Nothing has been charged\./);
  // Setup and Done read the order: a trial is never "Payment received" / "Payment collected".
  assert.match(ui, /order\.pricing\.kind === 'trial'\s*\? \{ text: 'Card added'/);
  assert.match(ui, /order\.pricing\.kind === 'trial'\s*\? \{ title: 'Card added'/);
  // The summary's labels.
  for (const label of ['Due today', 'First charge when the trial ends']) assert.ok(ui.includes(label), label);
});

test('a saved trial card moves the wizard on like a payment', () => {
  const ui = read('components/close/CloseWizard.tsx');
  assert.match(ui, /data\.outcome === 'paid' \|\| data\.outcome === 'card-saved'/);
});

test('the paid A2P filings wait for a trial client’s first charge; the free ones never do', () => {
  assert.deepEqual([...PAID_FILINGS].sort(), ['brand.register', 'campaign.create']);
  for (const status of [null, 'trialing', 'past_due', 'unpaid', 'canceled']) {
    assert.equal(trialFilingDecision({ step: 'brand.register', trial: true, subscriptionStatus: status }), TRIAL_FILING_HOLD, String(status));
  }
  assert.equal(trialFilingDecision({ step: 'brand.register', trial: true, subscriptionStatus: 'active' }), null, 'paid: go ahead');
  assert.equal(trialFilingDecision({ step: 'profile.submit', trial: true, subscriptionStatus: null }), null, 'free TrustHub step');
  assert.equal(trialFilingDecision({ step: 'campaign.create', trial: false, subscriptionStatus: null }), null, 'not a trial');
  // Wired into the one place every filing goes through.
  assert.match(read('lib/a2pServer.ts'), /const held = await trialFilingHold\(ctx\.slug, step\);/);
});

test("a trial client isn't provisioned until the subscription that charges them exists", () => {
  const view = (o) => ({ days: 14, onboardingSubmittedAt: 1, startedAt: null, endsAt: null, subscriptionId: null, needsStart: true, ...o });
  assert.equal(trialProvisioningDecision(view()), TRIAL_PROVISIONING_HOLD);
  assert.equal(trialProvisioningDecision(null), TRIAL_PROVISIONING_HOLD, "can't tell: hold, this is a trial client");
  assert.equal(trialProvisioningDecision(view({ subscriptionId: 'sub_1', startedAt: 1, endsAt: 2, needsStart: false })), null);
  const route = read('app/api/runbook/onboard/route.ts');
  assert.match(route, /const trialHold = dryRun \? null : await trialProvisioningHold\(slug\);/);
});

test("the finances page doesn't count a free trial as revenue", () => {
  const sub = (status) => ({
    id: `sub_${status}`,
    status,
    created: 1_790_000_000,
    ended_at: null,
    metadata: { site_slug: 'trial-plumbing', plan: 'starter' },
    customer: { name: 'Trial Plumbing LLC' },
    items: { data: [{ price: { id: 'price_pro_m', unit_amount: 19700, recurring: { interval: 'month', interval_count: 1 } }, quantity: 1 }] },
  });
  const ids = { starter: ['price_pro_m'] };
  const trial = classifySubscription(sub('trialing'), ids);
  assert.equal(trial.active, false);
  assert.equal(trial.trial, true);
  const paying = classifySubscription(sub('active'), ids);
  assert.equal(paying.active, true);
  assert.equal(paying.trial, false);
});

test('/manage says when a failing payment is a trial that ended unpaid', () => {
  const src = read('lib/reconcileBilling.ts');
  assert.match(src, /Free trial ended unpaid/);
  assert.match(src, /Still unpaid 7 days after the trial ended: end the service with the teardown in Danger\./);
});
