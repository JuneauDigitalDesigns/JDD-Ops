/**
 * When the lead form's "Text me back" tab is turned on (`textBackDecision`, used by the A2P chain's
 * `syncPortalStatus`). Xander, 2026-12-03: "I don't want unverified users getting access to my
 * client's business text/messaging system", and a client's customers must never be texted from
 * JDD's own service. So the tab, and the portal's `messagingServiceSid`, wait for all of: a plan
 * that calls back, a verified campaign, and the client's own service.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textBackDecision, TEXT_BACK_FLAG } from '../src/lib/textBackFlag.ts';

const CLIENT = `MG${'c'.repeat(32)}`;
const MASTER = `MG${'a'.repeat(32)}`;
const decide = (over = {}) =>
  textBackDecision({ status: 'verified', plan: 'growth', registration: { messagingServiceSid: CLIENT }, masterServiceSid: MASTER, ...over });

test('Growth and Enterprise with a verified campaign on their own service: on, with that service', () => {
  for (const plan of ['growth', 'enterprise']) assert.deepEqual(decide({ plan }), { on: true, messagingServiceSid: CLIENT, reason: null });
  assert.equal(TEXT_BACK_FLAG, 'NEXT_PUBLIC_LEAD_TEXTBACK', 'the name @jdd/ui and the route read');
});

test('every status short of verified: off', () => {
  for (const status of ['none', 'profile-pending', 'brand-approved', 'campaign-pending', 'failed', 'not-applicable']) {
    assert.equal(decide({ status }).on, false, status);
  }
});

test('Pro and website never get the tab', () => {
  for (const plan of ['starter', 'website']) assert.equal(decide({ plan }).on, false, plan);
});

test("JDD's master service, or none recorded, is never the client's: off", () => {
  assert.equal(decide({ registration: { messagingServiceSid: MASTER } }).on, false);
  assert.equal(decide({ registration: { messagingServiceSid: '' } }).on, false);
  assert.equal(decide({ registration: null }).on, false);
  assert.equal(decide({ registration: { messagingServiceSid: 'not-a-sid' } }).on, false);
});
