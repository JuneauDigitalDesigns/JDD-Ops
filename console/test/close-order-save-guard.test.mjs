// Saving the Order step never overwrites a stored order with blanks or with an older form
// (orchestrator, 2026-11-16, after Xander's resume test: "make sure pressing Continue on a resumed
// Order form can never overwrite the stored values with blanks. Load first, and refuse to save
// blanks over existing values. Test both.").
//
// Before this, the console's POST /api/sales/orders passed the body straight to the agency, which
// replaces the draft's fields with whatever arrives. A form built before the order was saved (the
// stale Resume screen) would have replaced the Site ID with one made from the business name, and
// the DBA with the business name; the agency requires most fields but not the DBA, so a blank DBA
// was dropped from the order.
//
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { orderFormValues, orderSaveBody, orderVersion, saveRefusal } from '../src/lib/closeOrderForm.ts';

const read = (rel) => readFileSync(new URL(`../src/${rel}`, import.meta.url), 'utf8');

const lead = { id: 'lead-1', name: 'Cora Copperline', businessName: 'Copperline Heating & Cooling', phone: '(407) 555-0100', email: 'cora@example.com', planInterest: 'growth', trade: 'hvac' };
const verticals = [{ id: 'hvac', label: 'HVAC' }, { id: 'roofing', label: 'Roofing' }];
const stored = {
  id: 'ord_test', version: 1, source: 'operator-call', status: 'draft', leadId: 'lead-1', siteSlug: 'copperline-e2e2', plan: 'growth', period: 'monthly',
  vertical: 'roofing', operator: 'xander', receptionistMode: 'forwarded', forwardingNumber: '(407) 555-0199', pricing: { kind: 'standard' },
  client: { legalName: 'Copperline Comfort Systems LLC', dba: 'Copperline Comfort Systems', entityType: 'LLC', address: '123 Test St, Orlando, FL 32835', contactName: 'Cora Smith', contactTitle: 'Owner', email: 'office@example.com', phone: '(407) 555-0111' },
  events: [], createdAt: 1, updatedAt: 2,
};
const loaded = () => orderSaveBody(lead.id, orderFormValues(lead, stored, verticals));
const v = orderVersion(stored);

test('a form loaded from the stored order saves', () => {
  assert.equal(saveRefusal(stored, loaded(), v), null);
});

test('load first: a form not built from the stored order is refused, never saved over it', () => {
  // The stale Resume screen: built from no order, so the lead's defaults.
  const fromLead = orderSaveBody(lead.id, orderFormValues(lead, null, verticals));
  assert.deepEqual(saveRefusal(stored, { ...fromLead, client: { ...fromLead.client, address: '1 Anywhere' } }, null), { kind: 'stale' });
  // Built from an older save of the same order.
  assert.deepEqual(saveRefusal(stored, loaded(), orderVersion({ ...stored, updatedAt: 1 })), { kind: 'stale' });
  // Built from another order.
  assert.deepEqual(saveRefusal(stored, loaded(), orderVersion({ ...stored, id: 'ord_other' })), { kind: 'stale' });
});

test('a stored value is never replaced by a blank', () => {
  const blanks = [
    ['siteSlug', (b) => ({ ...b, siteSlug: '' })],
    ['vertical', (b) => ({ ...b, vertical: '' })],
    ['forwardingNumber', (b) => ({ ...b, forwardingNumber: '  ' })],
    ...['legalName', 'dba', 'entityType', 'address', 'contactName', 'contactTitle', 'email', 'phone'].map((k) => [k, (b) => ({ ...b, client: { ...b.client, [k]: ' ' } })]),
  ];
  for (const [field, blank] of blanks) {
    assert.deepEqual(saveRefusal(stored, blank(loaded()), v), { kind: 'blank', field }, field);
  }
});

test('changing a value is fine, and so is dropping the forwarding number with the forwarding', () => {
  const b = loaded();
  assert.equal(saveRefusal(stored, { ...b, client: { ...b.client, legalName: 'Copperline Holdings LLC' } }, v), null);
  assert.equal(saveRefusal(stored, { ...b, receptionistMode: 'published', forwardingNumber: '' }, v), null);
});

test('with no live draft there is nothing to protect', () => {
  const blankDba = { ...loaded(), client: { ...loaded().client, dba: '' } };
  assert.equal(saveRefusal(null, blankDba, null), null);
  assert.equal(saveRefusal({ ...stored, status: 'cancelled' }, blankDba, null), null, 'starting over makes a new order');
});

test('the console route reads the stored order and refuses before anything reaches the agency', () => {
  const route = read('app/api/sales/orders/route.ts');
  const post = route.slice(route.indexOf('export async function POST'), route.indexOf('export async function GET'));
  const check = post.indexOf('saveRefusal(');
  const write = post.indexOf("agencyOrders('', { method: 'POST'");
  assert.ok(check > 0 && write > check, 'the check runs before the write');
  assert.match(post.slice(0, check), /agencyOrders\(`\?leadId=/, 'the stored order comes from the agency');
  assert.match(post, /status: 409/);
  assert.match(post, /basedOn/);
});

test('the Order step says which order it was loaded from, and a refusal loads the stored one', () => {
  const wizard = read('components/close/CloseWizard.tsx');
  const step = wizard.slice(wizard.indexOf('function OrderStep'), wizard.indexOf('function TermsStep'));
  assert.match(step, /basedOn: orderVersion\(order\)/);
  assert.match(step, /saveRefusal\(/, 'blanks are caught before the request too');
  assert.match(step, /onStale\(/);
  const body = wizard.slice(wizard.indexOf('export default function CloseWizard'), wizard.indexOf('function OrderStep'));
  assert.match(body, /onStale=\{/);
});
