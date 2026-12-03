// Resuming the close wizard (Xander, 2026-11-16: "I clicked the resume wizard and it opened at order
// instead of opening at terms. It also did not save the business address or the site ID. or the
// business name DBA.").
//
// What happened, from the test console's audit log: at 15:07:39 the Order step saved a draft with
// his DBA, address and Site ID; at 15:08:45, after Resume, the Order step tried to save a blank
// address under the Site ID made from the business name. The draft at the agency was intact. The
// Resume screen showed the lead's defaults because it was built from a copy of the close page
// rendered before the save: the wizard moves from Order to Terms in the browser, and Next keeps the
// page it rendered on the way in. Separately, a saved draft resumed at Order by design.
//
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { canResumeClose, closeChipFor, closeResumeStep } from '../src/lib/closeSteps.ts';
import { orderFormValues, orderSaveBody } from '../src/lib/closeOrderForm.ts';

const read = (rel) => readFileSync(new URL(`../src/${rel}`, import.meta.url), 'utf8');
const wizard = read('components/close/CloseWizard.tsx');

const lead = {
  id: 'lead-1',
  name: 'Cora Copperline',
  businessName: 'Copperline Heating & Cooling',
  phone: '(407) 555-0100',
  email: 'cora@example.com',
  planInterest: 'growth',
  trade: 'hvac',
};
const verticals = [{ id: 'plumbing', label: 'Plumbing' }, { id: 'hvac', label: 'HVAC' }, { id: 'roofing', label: 'Roofing' }];

// Every field the Order step saves, each different from what the lead alone would give.
const order = {
  id: 'ord_test',
  version: 1,
  source: 'operator-call',
  status: 'draft',
  leadId: 'lead-1',
  siteSlug: 'copperline-e2e2',
  plan: 'starter',
  period: 'monthly',
  vertical: 'roofing',
  operator: 'xander',
  receptionistMode: 'forwarded',
  forwardingNumber: '(407) 555-0199',
  pricing: { kind: 'standard' },
  client: {
    legalName: 'Copperline Holdings LLC',
    dba: 'Copperline Comfort Systems',
    entityType: 'Corporation',
    address: '123 Test St, Orlando, FL 32835',
    contactName: 'Cora Smith',
    contactTitle: 'Manager',
    email: 'office@example.com',
    phone: '(407) 555-0111',
  },
  events: [],
  createdAt: 1,
  updatedAt: 2,
};

test('a saved draft resumes at Terms: the Order step is finished once it has saved', () => {
  assert.equal(closeResumeStep({ order, a2pStatus: null }), 'terms');
  assert.equal(closeResumeStep({ order: null, a2pStatus: null }), 'order');
  // Past the draft, the shared rule stands.
  assert.equal(closeResumeStep({ order: { ...order, status: 'terms-accepted' }, a2pStatus: null }), 'payment');
  assert.equal(closeResumeStep({ order: { ...order, status: 'awaiting-payment' }, a2pStatus: null }), 'payment');
});

test('the board chip for a saved draft says Terms, where the close stopped', () => {
  assert.deepEqual(closeChipFor(order), { kind: 'started', step: 'Terms' });
  assert.equal(canResumeClose(order), true);
});

test('every place that picks the resume step uses the close rule, not the bare schema one', () => {
  for (const rel of ['app/leads/[id]/close/page.tsx', 'app/api/sales/readiness/route.ts', 'lib/closeSteps.ts']) {
    const src = read(rel);
    const calls = src.match(/resumeStepFor\(/g) ?? [];
    const allowed = rel === 'lib/closeSteps.ts' ? 1 : 0;
    assert.equal(calls.length, allowed, `${rel} calls resumeStepFor directly`);
  }
  assert.match(read('app/leads/[id]/close/page.tsx'), /closeResumeStep\(/);
  assert.match(read('app/api/sales/readiness/route.ts'), /closeResumeStep\(/);
});

test('every Order field comes back from the saved order', () => {
  const v = orderFormValues(lead, order, verticals);
  assert.deepEqual(v, {
    plan: 'starter',
    legalName: 'Copperline Holdings LLC',
    dba: 'Copperline Comfort Systems',
    entityType: 'Corporation',
    address: '123 Test St, Orlando, FL 32835',
    vertical: 'roofing',
    contactName: 'Cora Smith',
    contactTitle: 'Manager',
    email: 'office@example.com',
    phone: '(407) 555-0111',
    siteSlug: 'copperline-e2e2',
    mode: 'forwarded',
    forwardingNumber: '(407) 555-0199',
    // The 14-day free trial (2026-12-03): a standard order comes back unticked.
    trial: false,
  });
});

test('what Save sends is exactly what was saved: a resumed order saves unchanged', () => {
  const body = orderSaveBody(lead.id, orderFormValues(lead, order, verticals));
  assert.deepEqual(body, {
    leadId: order.leadId,
    siteSlug: order.siteSlug,
    // Month to month only: Save sends no period, and the agency always writes "monthly".
    plan: order.plan,
    vertical: order.vertical,
    receptionistMode: order.receptionistMode,
    forwardingNumber: order.forwardingNumber,
    client: order.client,
  });
});

test('with no order the fields start from the lead, as before', () => {
  const v = orderFormValues(lead, null, verticals);
  assert.equal(v.legalName, lead.businessName);
  assert.equal(v.dba, lead.businessName);
  assert.equal(v.address, '');
  assert.equal(v.siteSlug, 'copperline-heating-cooling');
  assert.equal(v.vertical, 'hvac');
  assert.equal(v.contactName, lead.name);
  assert.equal(v.plan, 'growth');
});

test('the Order step starts from orderFormValues and saves through orderSaveBody', () => {
  const step = wizard.slice(wizard.indexOf('function OrderStep'), wizard.indexOf('function TermsStep'));
  assert.match(step, /orderFormValues\(/);
  assert.match(step, /orderSaveBody\(/);
  assert.doesNotMatch(step, /useState\(c\?\./, 'no field reads the order on its own');
});

test('the wizard reads the live order on open, so a stale page cannot show a saved order as blank', () => {
  const body = wizard.slice(wizard.indexOf('export default function CloseWizard'), wizard.indexOf('function OrderStep'));
  assert.match(body, /\/api\/sales\/orders\?leadId=/);
  // The Order step is rebuilt when a different or newer order arrives, so its fields follow it.
  assert.match(body, /<OrderStep[\s\S]*?key=\{/);
  assert.match(body, /closeResumeStep\(/);
});

test('after a cancel the Order step keeps what was typed, from the cancelled order', () => {
  const body = wizard.slice(wizard.indexOf('export default function CloseWizard'), wizard.indexOf('function OrderStep'));
  const cancelled = body.slice(body.indexOf('onCancelled'), body.indexOf('onCancelled') + 300);
  assert.match(cancelled, /setFormSeed\(/);
  assert.match(read('app/leads/[id]/close/page.tsx'), /formSeed=/);
});
