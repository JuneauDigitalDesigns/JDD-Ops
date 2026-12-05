// The review funnel's /review page and its /api/review-feedback route are Pro and above
// (2026-12-03): a website-only client (the `website` plan, or the legacy starter + declined
// shape) must get neither, the same gate onboard.js applies to the voice routes. See
// lib/site-review.test.mjs for the onboard.js half of this gate.
//
// Imports nothing from export.ts or route.ts: export.ts pulls in @jdd/schema, whose package.json
// declares no "exports" main, so the tsx loader cannot resolve it (ERR_PACKAGE_PATH_NOT_EXPORTED)
// even though Next's bundler can — the same reason export-guard.test.mjs reads libExports.ts
// instead. This reads the source, as shared-lib-upgrade.test.mjs does for the same file.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { CONTENT as HVAC } from '../src/data/verticals/hvac.ts';
import { hasReviewFunnel } from '../src/lib/leadMode.ts';

// tsx compiles JSX to classic React.createElement calls (see lead-form-prefill.test.mjs).
globalThis.React = React;

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(CONSOLE, p), 'utf8');

// _e2e_test_website (2026-12-04): the export only skipped the write, so a repo exported before the
// gate kept /review live; every footer still linked to it, and the Studio still showed it.

test('hasReviewFunnel: every plan but website', () => {
  assert.equal(hasReviewFunnel('website'), false);
  for (const plan of ['starter', 'growth', 'enterprise', undefined]) assert.equal(hasReviewFunnel(plan), true, String(plan));
});

test('a web-only export removes a funnel an earlier export left in the repo', () => {
  const src = read('src/app/api/build/export/route.ts');
  const guardAt = src.indexOf('if (reviewFlags.receptionist) {');
  const elseAt = src.indexOf('} else {', guardAt);
  const removeAt = src.indexOf('review.removeSiteReview(', elseAt);
  assert.ok(elseAt > guardAt && removeAt > elseAt, 'the web-only branch must call removeSiteReview');
  assert.ok(removeAt < src.indexOf("['add', '-A']"), 'before git add -A, so the removal is committed');
});

const FOOTERS = readdirSync(path.join(CONSOLE, 'src/components/catalog/footer')).filter((f) => f.endsWith('.tsx'));
const onPlan = (selectedPlan) => ({ ...structuredClone(HVAC), _meta: { ...HVAC._meta, selectedPlan } });

for (const f of FOOTERS) {
  test(`${f}: "Leave a review" links /review on Pro and above, never on the website plan`, async () => {
    const mod = await import(`../src/components/catalog/footer/${f}`);
    const render = (plan) => renderToStaticMarkup(React.createElement(mod.default, { content: onPlan(plan) }));
    assert.doesNotMatch(render('website'), /href="\/review"/);
    assert.match(render('starter'), /href="\/review"/);
  });
}

test('the Studio shows the /review card only when the site publishes it', () => {
  const src = read('src/app/c/[slug]/build/PageStudio.tsx');
  assert.match(src, /const reviewFunnel = hasReviewFunnel\(previewContent\._meta\?\.selectedPlan\);/);
  const cardAt = src.indexOf('{reviewFunnel && (');
  assert.ok(cardAt > -1 && src.indexOf('<ReviewFunnel', cardAt) > cardAt, 'the funnel card sits behind reviewFunnel');
});

test('writeOnboardRoutes takes an includeReview flag and drops review-feedback.route.ts when it is false', () => {
  const src = read('src/lib/export.ts');
  assert.match(
    src,
    /export function writeOnboardRoutes\(repoRoot: string, slug: string, includeReview = true\): string\[\]/,
  );
  const fn = src.slice(src.indexOf('export function writeOnboardRoutes('), src.indexOf('export function writeOnboardRoutes(') + 800);
  assert.match(
    fn,
    /includeReview \? ONBOARD_OWNED : ONBOARD_OWNED\.filter\(\(\{ asset \}\) => asset !== 'review-feedback\.route\.ts'\)/,
  );
});

test('the export computes a receptionist flag before writing routes, and passes it through', () => {
  const src = read('src/app/api/build/export/route.ts');
  const reviewFlagsAt = src.indexOf('const reviewFlags = privacyFlagsForExport(');
  const writeRoutesAt = src.indexOf('writeOnboardRoutes(repoRoot, slug, reviewFlags.receptionist)');
  assert.ok(reviewFlagsAt > -1, 'reviewFlags must be computed');
  assert.ok(writeRoutesAt > reviewFlagsAt, 'writeOnboardRoutes must receive it, and only after it is computed');
});

test('the export only writes the /review page when reviewFlags.receptionist is true', () => {
  const src = read('src/app/api/build/export/route.ts');
  const reviewFlagsAt = src.indexOf('const reviewFlags = privacyFlagsForExport(');
  const guardAt = src.indexOf('if (reviewFlags.receptionist) {', reviewFlagsAt);
  const writeAt = src.indexOf('review.writeSiteReview(', guardAt);
  assert.ok(guardAt > reviewFlagsAt, 'the /review write must be gated on reviewFlags.receptionist');
  assert.ok(writeAt > guardAt, 'writeSiteReview must be inside that guard');
});
