/**
 * A free trial started on the website, in the console (2026-12-23). It has no sales order, so the
 * holds that read one let it through: a number would have been bought for a client Stripe wasn't
 * going to charge. Real trialHold.ts and portalSignals.ts; the agency, KV and Stripe are doubles.
 */
import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

register('./helpers/stub-libs.mjs', import.meta.url, {
  data: {
    salesOrders: ['agencyOrders', 'agencyOps'],
    opsSecrets: ['loadStripeKey'],
    cancelKv: ['cancelKvConfigured', 'getCancelRequestRecord', 'getFeaturedRequestRecord'],
  },
});

const NOT_STARTED = "Free trial billing hasn't started yet. It retries every hour. Provision once it has started.";
const view = (over = {}) => ({ days: 14, onboardingSubmittedAt: 1, startedAt: null, endsAt: null, subscriptionId: null, needsStart: true, ...over });
let orders;
let site;
let cancel;
globalThis.__stubs = {
  salesOrders: {
    agencyOrders: async () => orders(),
    agencyOps: async (path) => (assert.equal(path, '/trials?slug=cedar%20key'), site()),
  },
  opsSecrets: { loadStripeKey: () => ({ key: null }) },
  cancelKv: { cancelKvConfigured: () => true, getCancelRequestRecord: async () => cancel, getFeaturedRequestRecord: async () => null },
};
const { siteTrial, trialFilingHold, trialProvisioningHold } = await import('../src/lib/trialHold.ts');
const { portalSignalFindings } = await import('../src/lib/portalSignals.ts');
const { callsPdfOverdue } = await import('../src/lib/leaverNote.ts');

const SLUG = 'cedar key';
beforeEach(() => {
  orders = () => ({ status: 200, body: { orders: [] } });
  site = () => ({ status: 200, body: { ok: true, trial: view(), paid: false } });
});

test("a website trial isn't provisioned until its billing has started", async () => {
  assert.equal(await trialProvisioningHold(SLUG), NOT_STARTED);
  site = () => ({ status: 200, body: { trial: view({ subscriptionId: 'sub_1' }), paid: false } });
  assert.equal(await trialProvisioningHold(SLUG), null);
});

test('its paid filings wait for the first payment too', async () => {
  assert.equal(await trialFilingHold(SLUG, 'campaign.create'), 'Free trial: this filing waits for the first payment.');
  assert.equal(await trialFilingHold(SLUG, 'profile.submit'), null);
});

test('nobody else is held: a paying client, an unknown site, an older or unreachable agency', async () => {
  for (const answer of [
    { status: 200, body: { trial: null, paid: false } },
    { status: 404, body: { error: 'No site with that slug.' } },
    { status: 502, body: { error: 'unreachable' } },
  ]) {
    site = () => answer;
    assert.equal(await trialProvisioningHold(SLUG), null, String(answer.status));
    assert.equal(await trialFilingHold(SLUG, 'brand.register'), null, String(answer.status));
  }
  assert.equal(await siteTrial(SLUG), null);
});

test('a cancellation says how they leave; an ordinary or older one says nothing new', async () => {
  const detail = async (exit) => {
    cancel = { slug: SLUG, siteName: 'Cedar Key', plan: 'starter', accountEmail: 'd@c.test', requestedAt: 1, effectiveAt: 2, stripeSubscriptionId: 's', ...(exit ? { exit } : {}) };
    const found = await portalSignalFindings({ slug: SLUG, site: { slug: SLUG, env: {} }, account: null, portalSite: null, isWebOnly: true });
    return found.find((f) => f.id === 'portal.cancelRequested').detail;
  };
  assert.match(await detail('trial'), /^No website or number: cancelled during the free trial\. d@c\.test cancelled/);
  assert.match(await detail('refund'), /^No website or number: 30-day refund\. /);
  for (const exit of ['period-end', undefined]) assert.match(await detail(exit), /^d@c\.test cancelled/);
});

test('the saved PDF is flagged once it is older than the 60 days the terms allow', () => {
  const now = Date.parse('2027-03-01T00:00:00Z');
  assert.equal(callsPdfOverdue('2027-01-01T00:00:00Z', now), false);
  assert.equal(callsPdfOverdue('2026-12-30T00:00:00Z', now), true);
});

test('the approved sentences, word for word', () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8').replace(/&rsquo;/g, "'").replace(/\s+/g, ' ');
  assert.ok(read('../src/components/manage/DomainSection.tsx').includes("Free trial: don't buy a domain until the first payment. One the client already owns can be connected."));
  assert.ok(read('../src/lib/sales-tool.ts').includes("if you cancel in your first 30 days, we refund your first month and your onboarding fee, and you don't keep the website."));
  assert.ok(read('../../lib/agency-agent/agent-prompt.txt').includes("If they cancel in their first thirty days, the first month's fee and the onboarding fee are refunded, and they don't keep the website."));
  const pdf = read('../src/components/manage/CallsPdf.tsx');
  for (const label of ['Download calls PDF', 'Delete calls PDF']) assert.ok(pdf.includes(label), label);
});
