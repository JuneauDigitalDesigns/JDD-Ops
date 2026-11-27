// The Studio's Next button, and Onboard always open (Xander, 2026-11-27):
//   "I think there should be a button to the right of deploy that just says next. That'll allow me
//   to move on to the onboarding step. Moving on to the next step shouldn't be gated by any kind of
//   action in the studio. I should always be able to move on to the next step. That also goes for
//   the mock-up ones as well."
//
// Before: Onboard was a pill only, shut on a trade mockup at rest (`enabled: Boolean(mockupClose)`),
// shut for a client awaiting payment, and shut by the shell's gate. Now it always opens, and what
// shut it is said inside the step; the runbook and onboard.js still refuse to provision.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { ONBOARD_ALWAYS_OPEN, NEXT_LABEL, onboardNotice, buildPills } from '../src/lib/buildSteps.ts';
import { provisioningRefusal } from '../src/lib/mockups.ts';
import { leadMatches } from '../src/components/close/MockupLeadPick.tsx';

const read = (rel) => readFileSync(fileURLToPath(new URL(`../src/${rel}`, import.meta.url)), 'utf8').replace(/\r\n/g, '\n');
const WIZARD = 'app/c/[slug]/build/BuildWizard.tsx';

test('Onboard is always open: from Studio, its pill opens on a client and on a mockup alike', () => {
  assert.deepEqual(ONBOARD_ALWAYS_OPEN, { enabled: true, reason: null });
  for (const promote of [null, { enabled: false, reason: 'Opens once Onboard has saved an order.' }]) {
    const onboard = buildPills({ active: 'studio', siteStep: 'studio', onboard: ONBOARD_ALWAYS_OPEN, promote }).find((p) => p.id === 'onboard');
    assert.deepEqual(onboard, { id: 'onboard', label: 'Onboard', look: 'open', clickable: true });
  }
  const w = read(WIZARD);
  assert.match(w, /const onboardGate = ONBOARD_ALWAYS_OPEN;/);
  assert.doesNotMatch(w, /enabled: Boolean\(mockupClose\)/, 'the mockup at rest no longer shuts it');
  assert.doesNotMatch(w, /\{ enabled: false, reason: SITE_BUILD\.onboardAfterPayment \}/, 'awaiting payment no longer shuts it');
  assert.doesNotMatch(w, /: tools\.onboard;/, 'the shell\'s gate no longer shuts it');
});

test('Next sits to the right of Deploy, says Next, and is never disabled', () => {
  assert.equal(NEXT_LABEL, 'Next');
  const s = read('app/c/[slug]/build/PageStudio.tsx');
  const deploy = s.indexOf('<RocketLaunch size={15} weight="fill" /> Deploy</button>');
  const next = s.indexOf('data-build-next');
  assert.ok(deploy > 0 && next > deploy, 'after Deploy in the toolbar');
  const button = s.slice(s.lastIndexOf('<button', next), s.indexOf('</button>', next));
  assert.doesNotMatch(button, /disabled/, 'nothing in the Studio gates it');
  assert.match(button, /onClick=\{onNext\}/);
  assert.match(read(WIZARD), /onNext=\{\(\) => go\(ONBOARD_STEP\)\}/);
});

test('what used to shut a client\'s Onboard is said inside it; the runbook still refuses', () => {
  const awaiting = { _meta: { awaitingPayment: { orderId: 'o', since: 'x', mockup: '_mockup_roofing' } } };
  const shut = { enabled: false, reason: 'No readable site.ts yet. Build or import an intake first.' };
  const open = { enabled: true, reason: null };
  assert.equal(
    onboardNotice({ isMockup: false, refusal: provisioningRefusal(awaiting), tool: open }),
    'This client was promoted before payment and is awaiting payment. Onboard it once the payment clears.',
  );
  assert.equal(onboardNotice({ isMockup: false, refusal: null, tool: shut }), shut.reason);
  assert.equal(onboardNotice({ isMockup: false, refusal: null, tool: open }), null);
  assert.equal(onboardNotice({ isMockup: true, refusal: 'x', tool: shut }), null, 'a mockup\'s Onboard is the close');
  const w = read(WIZARD);
  assert.match(w, /const onboardMessage = onboardNotice\(\{ isMockup, refusal: provisioningRefusal\(seed\), tool: tools\.onboard \}\);/);
  assert.match(w, /\{onboardMessage && \(\s*<p role="status" data-onboard-notice/);
  const runbook = read('app/api/runbook/onboard/route.ts');
  assert.ok(runbook.indexOf('provisioningRefusal(') > 0 && runbook.indexOf('provisioningRefusal(') < runbook.indexOf("const args = ['run', 'onboard'"), 'refused before onboard.js is spawned');
});

test('a mockup at rest opens on the lead the close is for; nothing is listed until typed', () => {
  const w = read(WIZARD);
  assert.match(w, /\{step === 'onboard' && isMockup && !mockupClose && \(/);
  assert.match(w, /<MockupLeadPick slug=\{slug\} vertical=\{verticalOfMockupSlug\(slug\) \?\? ''\} \/>/);
  const lead = { businessName: 'Bayside Roofing Co', name: 'Dana', phone: '(727) 555-0142', mainTown: 'Clearwater' };
  assert.equal(leadMatches(lead, ''), false);
  assert.equal(leadMatches(lead, 'b'), false, 'one letter lists nobody');
  assert.equal(leadMatches(lead, 'bays'), true);
  assert.equal(leadMatches(lead, 'clearwater'), true);
  assert.equal(leadMatches(lead, '555-0142'), true);
  assert.equal(leadMatches(lead, 'oakline'), false);
  const pick = read('components/close/MockupLeadPick.tsx');
  assert.match(pick, /\{query\.trim\(\)\.length >= 2 && leads !== null && \(/, 'no list on a screen share until something is typed');
  assert.match(pick, /fetch\(`\/api\/leads\/\$\{encodeURIComponent\(lead\.id\)\}\/site-build`, \{\s*method: 'POST',/, 'the same start as a drop on the board');
  assert.match(pick, /window\.location\.assign\(onboardHref\(slug\)\);/);
});
