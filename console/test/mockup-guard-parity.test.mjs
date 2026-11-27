/**
 * The "never provision this" rule exists twice: lib/mockup-guard.js at the ops root, which
 * onboard.js and sync-env run, and console/src/lib/mockups.ts, which the console's Onboard step,
 * runbook route and roster read (the console can't import from the ops root). If they drift, the
 * console offers a run that onboard.js refuses, or worse, hides nothing while onboard.js would
 * have refused. Same sites in, same answer out, word for word.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import * as root from '../../lib/mockup-guard.js';
import { provisioningRefusal, mockupSlugFor, verticalOfMockupSlug, isMockupSlug, MOCKUP_VERTICALS, SITE_BUILD_MARKS } from '../src/lib/mockups.ts';

const cases = [
  null,
  {},
  { _meta: {} },
  { _meta: { mockup: { vertical: 'roofing' } } },
  { _meta: { mockup: { vertical: 'roofing' }, preview: { leadId: 'lead_1', business: 'Bayside Roofing Co', session: 's' } } },
  { _meta: { mockup: { vertical: 'roofing' }, preview: { leadId: 'lead_1', business: '  ', session: 's' } } },
  { _meta: { mockup: { vertical: 'roofing' }, preview: { leadId: '', business: 'X', session: 's' } } },
  { _meta: { preview: { leadId: 'lead_1', business: 'Not a mockup' } } },
  { _meta: { awaitingPayment: { orderId: 'ord_1', since: '2026-11-27', mockup: '_mockup_roofing' } } },
  { _meta: { awaitingPayment: true } },
];

test('the console and onboard.js give the same refusal for every site', () => {
  for (const site of cases) {
    assert.equal(provisioningRefusal(site), root.provisioningRefusal(site), JSON.stringify(site));
  }
});

test('the mockup folders are the ones onboard.js made', () => {
  assert.equal(mockupSlugFor('roofing'), '_mockup_roofing');
  assert.equal(mockupSlugFor('pressure-washing'), '_mockup_pressure_washing');
  assert.equal(mockupSlugFor('lawn-care'), '_mockup_lawn_care');
  for (const v of MOCKUP_VERTICALS) assert.equal(verticalOfMockupSlug(mockupSlugFor(v)), v);
  assert.equal(isMockupSlug('_e2e_test_starter'), false);
  assert.equal(isMockupSlug('bayside-roofing-co'), false);
});

test('the console and onboard.js keep the same _meta keys out of a client repo', () => {
  assert.deepEqual([...SITE_BUILD_MARKS].sort(), [...root.CONSOLE_ONLY_META].sort());
  const site = { brand: {}, _meta: { selectedPlan: 'website', industry: 'roofing', lead_facts: ['brand.name'], mockup: { vertical: 'roofing' } } };
  assert.deepEqual(root.withoutConsoleOnlyMeta(site)._meta, { selectedPlan: 'website', industry: 'roofing' });
});
