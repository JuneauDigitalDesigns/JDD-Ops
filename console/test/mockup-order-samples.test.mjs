// A trade mockup's sample business never reaches an order, its terms or Stripe.
//
// Found 2026-11-27 on the site builds click-through: the Roofing mockup held a test lead with no
// address, so its site still had the sample "123 Main St, Your City, ST 00000". The Order step
// started from the mockup's site (`address: brand.address || ''`), and the sample went into the
// order, the accepted terms PDF ("a LLC located at 123 Main St…") and Stripe's billing details.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { presetFor } from '../src/lib/verticals.ts';
import { startSiteBuild, saveMockupDefault, readSiteFile, mockupPaths } from '../src/lib/mockupStore.ts';
import { mockupSamples, realOrBlank, sampleField, sampleFieldForLead, readMockupSamples } from '../src/lib/mockupSamples.ts';
import { saveRefusalText } from '../src/lib/closeOrderForm.ts';

const read = (rel) => readFileSync(fileURLToPath(new URL(`../src/${rel}`, import.meta.url)), 'utf8');
const MOCKUP = '_mockup_roofing';
const SAMPLE_ADDRESS = '123 Main St, Your City, ST 00000';
let root;
const realFetch = globalThis.fetch;

function mockupSite() {
  const p = presetFor('roofing');
  return {
    ...p,
    brand: { ...p.brand, name: 'Your Roofing Co.', short: 'Your Roofing Co.', phone: '(555) 010-0000', email: 'hello@example.com', address: SAMPLE_ADDRESS },
    _meta: { ...p._meta, selectedPlan: 'website', mockup: { vertical: 'roofing' } },
  };
}

// A lead like the click-through's: a name, a phone and an email, and no address.
const LEAD = {
  id: 'lead_t', receivedAt: 1, source: 'manual', stage: 'new', name: 'Test Lead', businessName: 'Click-through Test Roofing',
  phone: '(407) 555-0123', email: 'owner@example.org', planInterest: 'website', activity: [], mainTown: 'Testville',
  trades: [{ kind: 'vertical', id: 'roofing' }],
};
const orderClient = (over = {}) => ({
  legalName: 'Click-through Test Roofing', dba: 'Click-through Test Roofing', entityType: 'LLC', address: '9 Real Rd, Orlando, FL 32801',
  contactName: 'Test Lead', contactTitle: 'Owner', email: 'owner@example.org', phone: '(407) 555-0123', ...over,
});

beforeEach(async () => {
  root = mkdtempSync(join(tmpdir(), 'jdd-order-samples-'));
  const dir = join(root, 'clients', MOCKUP);
  mkdirSync(join(dir, 'repo'), { recursive: true });
  writeFileSync(join(dir, 'site.ts'), `// TEMPORARY MOCKUP FIXTURE\nexport const CONTENT = ${JSON.stringify(mockupSite(), null, 2)};\n`);
  globalThis.fetch = () => { throw new Error('No network'); };
  await saveMockupDefault(root, MOCKUP, null);
  await startSiteBuild({ repoRoot: root, slug: MOCKUP, lead: LEAD, session: 's-t' });
});
afterEach(() => {
  globalThis.fetch = realFetch;
  rmSync(root, { recursive: true, force: true });
});

test('a held mockup still has the sample address; the Order step starts with none', async () => {
  const { site } = await readSiteFile(mockupPaths(root, MOCKUP).siteFile);
  assert.equal(site.brand.address, SAMPLE_ADDRESS, 'the lead had no address, so the sample stays on the mockup');
  const samples = await readMockupSamples(root, MOCKUP);
  assert.equal(realOrBlank(site.brand.address, samples), '');
  assert.equal(realOrBlank(site.brand.name, samples), 'Click-through Test Roofing');
  assert.equal(realOrBlank(site.brand.email, samples), 'owner@example.org');

  const page = read('app/c/[slug]/build/page.tsx');
  assert.doesNotMatch(page, /address: brand\.address \|\| ''/, 'the old pre-fill');
  assert.match(page, /address: real\(brand\.address\),/);
  assert.match(page, /businessName: real\(brand\.name\) \|\| real\(lead\.businessName\),/);
  assert.match(page, /phone: real\(brand\.phone\) \|\| real\(lead\.phone\),/);
  assert.match(page, /email: real\(brand\.email\) \|\| real\(lead\.email\),/);
});

test('an order holding any sample business field is refused, in the blank field\'s words', async () => {
  assert.equal(await sampleFieldForLead(root, 'lead_t', orderClient()), null, 'a real order passes');
  assert.equal(await sampleFieldForLead(root, 'lead_t', orderClient({ address: SAMPLE_ADDRESS })), 'address');
  assert.equal(await sampleFieldForLead(root, 'lead_t', orderClient({ address: `  ${SAMPLE_ADDRESS.toLowerCase()} ` })), 'address');
  assert.equal(await sampleFieldForLead(root, 'lead_t', orderClient({ dba: 'Your Roofing Co.' })), 'dba');
  assert.equal(await sampleFieldForLead(root, 'lead_t', orderClient({ email: 'hello@example.com' })), 'email');
  assert.equal(await sampleFieldForLead(root, 'lead_t', orderClient({ phone: '+1 555-010-0000' })), 'phone');
  // A lead no mockup holds is not checked.
  assert.equal(await sampleFieldForLead(root, 'lead_other', orderClient({ address: SAMPLE_ADDRESS })), null);
  assert.equal(saveRefusalText({ kind: 'sample', field: 'address' }), 'Business address is required.');
});

test('with no saved default, the brand values the lead didn\'t supply are the samples', async () => {
  const { site } = await readSiteFile(mockupPaths(root, MOCKUP).siteFile);
  const samples = mockupSamples(null, site);
  assert.equal(sampleField(orderClient({ address: SAMPLE_ADDRESS }), samples), 'address');
  assert.equal(sampleField(orderClient(), samples), null, 'the lead\'s own name, phone and email are not samples');
});

test('the order save, the terms and the payment link all check for samples', () => {
  const save = read('app/api/sales/orders/route.ts');
  assert.match(save, /const sample = await sampleFieldForLead\(opsRoot\(\), leadId, order\.client\);/);
  assert.match(save, /\?\? \(sample \? \{ kind: 'sample', field: sample \} : null\)/);
  const action = read('app/api/sales/orders/[id]/[action]/route.ts');
  assert.match(action, /const CLIENT_FACING = new Set\(\['accept-terms', 'agreement-link', 'payment'\]\);/);
  assert.ok(action.indexOf('sampleFieldForLead(') < action.indexOf("agencyOrders(`/${encodeURIComponent(params.id)}/${params.action}`"), 'checked before the action is sent');
});
