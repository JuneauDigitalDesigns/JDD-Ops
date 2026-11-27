// A funnel client shows that it is waiting for its own onboarding form until the form arrives
// (Xander, 2026-11-28).
//
// Before: nothing said so. A client made by Promote skipped the onboarding gate outright
// (`promotedFromMockup` → OPEN), and the gate's own test for "onboarded" counted a portal site
// whose status is "live", which onboard.js writes when it provisions. The pending-onboarding card
// on /clients is hidden as soon as a folder with the same slug exists, which a promoted client
// always has. So a promoted client looked ready while its form had never been sent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { onboardingFormState, PENDING_ONBOARDING_LABEL, WAITING_ON_FORM } from '../src/lib/onboardingFormState.ts';

const read = (rel) => readFileSync(fileURLToPath(new URL(`../src/${rel}`, import.meta.url)), 'utf8').replace(/\r\n/g, '\n');
const slugs = ['bayside-roofing'];
const site = (over = {}) => ({ slug: 'bayside-roofing', status: 'pending-onboarding', onboardingCompletedAt: null, ...over });

test('only the submitted form counts: nothing from the sale, Promote or provisioning', () => {
  // Promoted before payment: no account yet.
  assert.equal(onboardingFormState({ slugs, promoted: true, account: null }), 'waiting');
  // Paid: the account and its site exist from the sale, the form not yet sent.
  assert.equal(onboardingFormState({ slugs, promoted: true, account: { sites: [site()] } }), 'waiting');
  // onboard.js provisioned it: status "live" proves nothing about the form.
  assert.equal(onboardingFormState({ slugs, promoted: true, account: { sites: [site({ status: 'live' })] } }), 'waiting');
  // Another site of the same account sent its form: not this one.
  assert.equal(onboardingFormState({ slugs, promoted: true, account: { sites: [site(), site({ slug: 'other-site', onboardingCompletedAt: 1 })] } }), 'waiting');
  // The agency's submit route stamped this site: received, and the flag clears.
  assert.equal(onboardingFormState({ slugs, promoted: true, account: { sites: [site({ status: 'building', onboardingCompletedAt: 1795800000000 })] } }), 'received');
});

test('promoted clients and converted leads alike; every other client reports nothing', () => {
  assert.equal(onboardingFormState({ slugs, promoted: false, leadId: 'lead_1', account: null }), 'waiting', 'a converted lead');
  assert.equal(onboardingFormState({ slugs, promoted: false, leadId: null, account: null }), null, 'an imported intake or an older client');
  // Enterprise: any of the client's site slugs.
  assert.equal(onboardingFormState({ slugs: ['acme', 'acme-1', 'acme-2'], promoted: false, leadId: 'l', account: { sites: [site({ slug: 'acme-1', onboardingCompletedAt: 5 })] } }), 'received');
});

test('the flag uses the words the console already has for this state', () => {
  assert.equal(PENDING_ONBOARDING_LABEL, 'Pending Onboarding');
  assert.equal(WAITING_ON_FORM, 'Waiting on the client’s onboarding wizard.');
  assert.ok(read('app/c/[slug]/layout.tsx').includes("reason: 'Waiting on the client’s onboarding wizard.'"), 'the shell\'s existing reason');
  assert.match(read('components/picker/PendingOnboardCard.tsx'), /\{PENDING_ONBOARDING_LABEL\}/, 'the pending card\'s chip, now from the same constant');
});

test('it is on the client board\'s card and on every page of the client, Build included', () => {
  assert.match(read('lib/clients.ts'), /promotedFromMockup: Boolean\(promotedFromOf\(intake\.sites\[0\]\)\),/);
  assert.match(read('app/api/clients/onboarding-forms/route.ts'), /onboardingFormsFor\(await listClientContexts\(\)\)/);
  const index = read('components/picker/ClientIndex.tsx');
  assert.match(index, /fetch\('\/api\/clients\/onboarding-forms'/);
  assert.match(index, /formWaiting=\{forms\[c\.slug\] === 'waiting'\}/);
  const card = read('components/picker/ClientCard.tsx');
  assert.match(card, /\{formWaiting && \(\s*<span\s+data-onboarding-form-chip=""\s+title=\{WAITING_ON_FORM\}/);
  assert.match(read('app/c/[slug]/layout.tsx'), /if \(!pending\) ctx = \{ \.\.\.ctx, onboardingForm: await onboardingFormFor\(ctx\) \};/);
  assert.match(read('components/shell/ClientReadout.tsx'), /\{ctx\.onboardingForm === 'waiting' && \(/);
});

test('it informs and blocks nothing: the gate, Onboard and Next are untouched', () => {
  for (const f of ['lib/onboardingGate.ts', 'lib/buildSteps.ts', 'app/c/[slug]/build/BuildWizard.tsx', 'app/c/[slug]/build/PageStudio.tsx']) {
    assert.doesNotMatch(read(f), /onboardingForm/, `${f} doesn't read it`);
  }
});
