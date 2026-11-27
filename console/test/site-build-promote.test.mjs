// A trade mockup's Onboard and Promote steps, and the close around them (Site Build and Promote,
// approved word for word on 2026-11-27, https://claude.ai/artifact/DnNAb6KeV9NqFfJorQL2C8).
//
// The routes and the conversion are server-only, so their rules are read from source, as
// close-flow.test.mjs does; the store they call is run for real in site-builds.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { SITE_BUILD, promotedFieldWords } from '../src/lib/site-build-copy.ts';
import { BUILD_STEPS, buildPills, asksForPromote, promoteHref } from '../src/lib/buildSteps.ts';

const read = (rel) => readFileSync(fileURLToPath(new URL(`../src/${rel}`, import.meta.url)), 'utf8');

test('P1 to P25 are the approved words', () => {
  assert.equal(SITE_BUILD.promote, 'Promote');
  assert.equal(SITE_BUILD.chip('Bayside Roofing Co'), 'Site build · Bayside Roofing Co');
  assert.equal(SITE_BUILD.copyLink, 'Copy link');
  assert.equal(SITE_BUILD.clearMockup, 'Clear mockup');
  assert.equal(SITE_BUILD.promoteShut, 'Opens once Onboard has saved an order.');
  assert.equal(SITE_BUILD.linkSent('dana@x.example', 'Nov 27'), 'Payment link sent to dana@x.example on Nov 27.');
  assert.equal(SITE_BUILD.withoutWaiting, 'Without waiting');
  assert.equal(
    SITE_BUILD.withoutWaitingBody('Roofing'),
    'Promote unpaid creates the client now from this mockup, flagged Awaiting payment, and puts the Roofing mockup back to its sample site. The rest of the close finishes on its own when the payment clears.',
  );
  assert.equal(SITE_BUILD.promoteUnpaid, 'Promote unpaid');
  assert.equal(SITE_BUILD.doneOnboardingPromoted, 'Tell us about your brand and services and add your photos. We use them to finish your site.');
  assert.equal(
    SITE_BUILD.promotedToast('Roofing', 'business name, phone'),
    'Promoted from the Roofing mockup. Updated from the order: business name, phone. The Roofing mockup is back to its sample site.',
  );
  assert.equal(SITE_BUILD.confirmUnpaidTitle('Bayside Roofing Co'), 'Promote Bayside Roofing Co before payment?');
  assert.equal(
    SITE_BUILD.confirmUnpaidBody('Roofing', 'mockuproofing.vercel.app'),
    'The client is created now and flagged Awaiting payment. Nothing is provisioned until the payment clears. The Roofing mockup goes back to its sample site, and mockuproofing.vercel.app shows the sample again.',
  );
  assert.equal(SITE_BUILD.clearTitle('Roofing'), 'Clear the Roofing mockup?');
  assert.equal(
    SITE_BUILD.clearBody('Bayside Roofing Co', 'mockuproofing.vercel.app'),
    'The site and draft built for Bayside Roofing Co are removed, and the sample site goes back on mockuproofing.vercel.app.',
  );
  assert.equal(SITE_BUILD.ok, 'OK');
  assert.equal(SITE_BUILD.awaitingPayment, 'Awaiting payment');
  assert.equal(SITE_BUILD.awaitingPaymentFilter(2), 'Awaiting payment · 2');
  assert.equal(SITE_BUILD.promotedFromLine('Pressure Washing', 'Nov 27', 'Nov 27'), 'Promoted from the Pressure Washing mockup Nov 27 · payment link sent Nov 27');
  assert.equal(SITE_BUILD.paymentCancelled, 'Payment cancelled');
  assert.equal(SITE_BUILD.cancelledLine('Nov 26'), 'The order was cancelled Nov 26 before payment.');
  assert.equal(SITE_BUILD.remove, 'Remove');
  assert.equal(SITE_BUILD.onboardAfterPayment, 'Opens once the payment clears.');
  assert.equal(SITE_BUILD.removeTitle('Sunline Lawn & Garden'), 'Remove Sunline Lawn & Garden?');
  assert.equal(
    SITE_BUILD.removeBody,
    "Its order was cancelled before payment. The client folder, site and draft are deleted, and can't be brought back. The lead stays on the board.",
  );
  assert.deepEqual([SITE_BUILD.liveLink, SITE_BUILD.lead, SITE_BUILD.openLead, SITE_BUILD.started('Nov 26')], ['Live link', 'Lead', 'Open lead', 'Started Nov 26']);
  assert.equal(promotedFieldWords(['brand.name', 'brand.short', 'brand.address']), 'business name, address');
});

test('Promote is a mockup\'s fourth step, in the URL, shut until Onboard saved an order', () => {
  assert.equal(BUILD_STEPS.at(-1).id, 'promote');
  assert.equal(promoteHref('_mockup_roofing'), '/c/_mockup_roofing/build?step=promote');
  assert.equal(asksForPromote(new URLSearchParams('step=promote')), true);
  const shut = buildPills({ active: 'studio', siteStep: 'studio', onboard: { enabled: true, reason: null }, promote: { enabled: false, reason: SITE_BUILD.promoteShut } });
  assert.deepEqual(shut.at(-1), { id: 'promote', label: 'Promote', look: 'todo', clickable: false, title: 'Opens once Onboard has saved an order.' });
});

test('Onboard is Order, Terms and Payment; a paid order carries on in Promote', () => {
  const w = read('components/close/CloseWizard.tsx');
  assert.match(w, /if \(mockup\?\.half === 'onboard'\) return all\.filter\(\(s\) => s === 'order' \|\| s === 'terms' \|\| s === 'payment'\);/);
  assert.match(w, /if \(mockup\?\.half === 'promote'\) return all\.filter\(\(s\) => s === 'setup' \|\| s === 'sms' \|\| s === 'done'\);/);
  assert.match(w, /if \(mockup\?\.half === 'onboard'\) window\.location\.assign\(`\/c\/\$\{mockup\.slug\}\/build\?step=promote`\);/);
  // The trade on the order is the mockup's.
  assert.match(w, /value=\{lockedVertical \?\? vertical\} disabled=\{Boolean\(lockedVertical\)\}/);
  // Promote creates the client from the mockup, never the preset conversion.
  assert.match(w, /if \(mockup\) \{[\s\S]{0,300}post<[^>]+>\('\/api\/build\/promote', \{\s*slug: mockup\.slug,\s*session: mockup\.session,/);
  // The Done screen's fourth line for a promoted client is P9; every other close keeps its own.
  assert.match(w, /body: promoted \? SITE_BUILD\.doneOnboardingPromoted : 'Tell us about your brand and services and add your photos\. Once it’s in, we start building your site\.'/);
});

test('the sweep leaves a mockup\'s order for Promote, and a payment completes an unpaid client', () => {
  const c = read('lib/closeConvert.ts');
  const guard = c.indexOf('if (!opts.fromPromote)');
  assert.ok(guard > 0 && guard < c.indexOf('seedClientFolder({'), 'checked before any preset folder is seeded');
  assert.match(c, /const held = await findMockupHolding\(resolveRepoRoot\(\), order\.leadId\)/);
  assert.match(c, /if \(code === 'EXISTS'\) \{[\s\S]{0,400}await clearAwaitingPayment\(slug, order\.id\);/);
  assert.match(c, /if \(!read \|\| !flag \|\| flag\.orderId !== orderId\) return;/, 'only this order\'s flag comes off');
  const p = read('lib/siteBuilds.ts');
  assert.match(p, /steps = \(await convertPaidOrder\(order, \{ fromPromote: true \}\)\)\.steps;/);
  assert.match(p, /input\.unpaid \? order\.status !== 'awaiting-payment' : !isOrderPaid\(order\.status\)/);
});

test('a lead held by a mockup closes there; a promoted client stays buildable; neither reaches onboard.js early', () => {
  assert.match(read('app/leads/[id]/close/page.tsx'), /if \(held\) redirect\(`\/c\/\$\{held\.slug\}\/build\?step=onboard`\);/);
  assert.match(read('lib/onboardingGate.ts'), /if \(await promotedFromMockup\(ctx\.slug\)\) return OPEN;/);
  const runbook = read('app/api/runbook/onboard/route.ts');
  assert.ok(runbook.indexOf('provisioningRefusal(') < runbook.indexOf("const args = ['run', 'onboard'"), 'refused before the spawn');
  // Onboard opens for it (2026-11-27), saying in the step what the runbook refuses until it is paid.
  assert.match(read('app/c/[slug]/build/BuildWizard.tsx'), /onboardNotice\(\{ isMockup, refusal: provisioningRefusal\(seed\), tool: tools\.onboard \}\)/);
});

test('the top bar\'s Site build chip and the client board\'s unpaid states', () => {
  const chip = read('components/shell/SiteBuildChip.tsx');
  assert.match(chip, /if \(!tile\?\.holder\) return null;/, 'nothing at rest or on a client');
  assert.match(chip, /fetch\(`\/api\/mockups\/\$\{encodeURIComponent\(tile\.slug\)\}\/clear`, \{ method: 'POST' \}\)/);
  assert.match(chip, /waiting \? BOARD\.mockupWaitingOnPayment : SITE_BUILD\.clearBody/, 'D3: no clear while waiting on payment');
  assert.match(read('components/shell/ClientReadout.tsx'), /<SiteBuildChip \/>/);
  const card = read('components/picker/ClientCard.tsx');
  assert.match(card, /\{cancelled \? SITE_BUILD\.paymentCancelled : SITE_BUILD\.awaitingPayment\}/);
  assert.match(card, /\{unpaid && cancelled && <RemoveUnpaid /, 'Remove only once the order was cancelled or expired');
  const remove = read('app/api/clients/[slug]/remove-unpaid/route.ts');
  assert.match(remove, /if \(!flag\) return/, 'only a client promoted before payment');
  assert.match(remove, /parsed\.data\.status !== 'cancelled' && parsed\.data\.status !== 'expired'/, 'the agency must say the order is over');
  assert.match(remove, /existsSync\(resolve\(dir, 'repo'\)\) \|\| existsSync\(resolve\(dir, '\.env\.local'\)\)/, 'never a provisioned client');
  assert.match(read('components/picker/ClientIndex.tsx'), /\(!unpaidOnly \|\| Boolean\(c\.awaitingPayment\)\)/);
});

test('the site-build marks never reach a client repo (the repo\'s ContentMeta type has no such keys)', async () => {
  const { withoutSiteBuildMarks } = await import('../src/lib/mockups.ts');
  const meta = { selectedPlan: 'website', industry: 'hvac', mockup: { vertical: 'hvac' }, preview: { leadId: 'l' }, promotedFrom: {}, awaitingPayment: {}, lead_facts: ['brand.name'] };
  assert.deepEqual(withoutSiteBuildMarks(meta), { selectedPlan: 'website', industry: 'hvac' });
  // lead_facts too: every client converted from a lead carries it (found 2026-11-28).
  // Why they must go: the repo's ContentMeta (@jdd/schema SITE_TYPES_SOURCE) declares none of them,
  // so any one written into src/data/site.ts fails the client's strict build.
  const { SITE_TYPES_SOURCE } = await import('@jdd/schema');
  const { SITE_BUILD_MARKS } = await import('../src/lib/mockups.ts');
  const contentMeta = /export interface ContentMeta \{[\s\S]*?\n\}/.exec(SITE_TYPES_SOURCE)[0];
  for (const k of SITE_BUILD_MARKS) assert.ok(!new RegExp(`\\b${k}\\??:`).test(contentMeta), `${k} is not a ContentMeta field`);
  assert.match(read('lib/export.ts'), /_meta: withoutSiteBuildMarks\(restMeta\)/);
});

test('a mockup at rest keeps its sample business on export; holding a lead, leftovers are stripped', () => {
  const exp = read('app/api/build/export/route.ts');
  const fn = exp.slice(exp.indexOf('const withoutPresetIdentity'), exp.indexOf('const withoutPresetIdentity') + 600);
  assert.match(fn, /if \(mockupSession === null\) return c;/);
  assert.ok(exp.indexOf('mockupSession = isMockupSlug(slug)') < exp.indexOf('const withoutPresetIdentity'), 'known before the content is shipped');
});
