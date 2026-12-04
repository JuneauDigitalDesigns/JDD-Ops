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
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(CONSOLE, p), 'utf8');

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
