// Every client site publishes a customer review funnel at /review (every tier; flow approved by
// Xander, 2026-11-30). lib/site-review.js is the one writer: onboard.js runs it on every
// provisioning run and the console export on every export, so a repo made before the page existed
// gets it from whichever runs next — exactly as lib/site-privacy.js writes /privacy.
//
// Unlike the privacy page the funnel takes no per-client flags: it is the same for every tier and
// reads what it needs (logo, business name, Google review URL) from the repo's own site.ts and env
// at render. So the generated page.tsx is a constant, and the template's own copy must equal it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  REVIEW_DIR,
  REVIEW_COPIED,
  REVIEW_PAGE,
  REVIEW_ROUTE,
  removeSiteReview,
  reviewPageSource,
  writeSiteReview,
} from '../lib/site-review.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const TEMPLATE = resolve(ROOT, 'template');

test('the page source is deterministic and wires the funnel, the Google sources and noindex', () => {
  const src = reviewPageSource();
  assert.equal(src, reviewPageSource(), 'the same inputs give the same bytes');
  assert.match(src, /import ReviewFunnel from '\.\/ReviewFunnel';/);
  assert.match(src, /import \{ businessName, monogramUrl \} from '@\/lib\/brandChrome';/);
  assert.match(src, /import \{ imageAt \} from '@\/lib\/localImage';/);
  assert.match(src, /import \{ profileReviewsLink \} from '@\/lib\/reviewLinks';/);
  // The 4–5★ target, cleanest first: the operator-set env URL, else the site.ts review link.
  assert.match(src, /process\.env\.GOOGLE_REVIEW_URL\?\.trim\(\)/);
  assert.match(src, /profileReviewsLink\(\(CONTENT as \{ extensions\?: unknown \}\)\.extensions\)/);
  // That value reaches window.location.href and an <a href>, so only http(s) is accepted: a stray
  // javascript:/data: scheme (in GOOGLE_REVIEW_URL or site.ts) must be dropped to '', never navigated.
  assert.match(src, /\/\^https\?:\/i\.test\(resolvedReviewUrl\) \? resolvedReviewUrl : ''/);
  // It is a utility page shared by link/QR, never indexed.
  assert.match(src, /robots: \{ index: false, follow: false \}/);
  // The funnel is handed the three things it renders from.
  assert.match(src, /businessName=\{businessName\(CONTENT\)\}/);
  assert.match(src, /logoSrc=\{monogram \? imageAt\(monogram, 640\) : ''\}/);
  assert.match(src, /googleReviewUrl=\{googleReviewUrl\}/);
});

test('the page gates the 4–5★ target to http(s): a javascript:/data: scheme is dropped to ""', () => {
  // The resolved URL reaches window.location.href and an <a href> in the funnel, so a non-http(s)
  // scheme (pasted into GOOGLE_REVIEW_URL or sitting in site.ts) must never be navigable. Read the
  // exact gate the generator emits and evaluate it the way the page does, so this fails if the gate
  // is reverted or weakened in lib/site-review.js.
  const src = reviewPageSource();
  const m = src.match(/const googleReviewUrl = (\/\^https\?:\/i\.test\(resolvedReviewUrl\) \? resolvedReviewUrl : '');/);
  assert.ok(m, 'the page must gate googleReviewUrl with an http(s)-only test');
  const gate = (resolvedReviewUrl) => eval(m[1]); // eslint-disable-line no-eval
  for (const bad of ['javascript:alert(1)', 'JavaScript:alert(1)', 'data:text/html,x', 'vbscript:x', ' javascript:x']) {
    assert.equal(gate(bad), '', `${bad} must be dropped`);
  }
  for (const good of ['https://g.page/r/abc/review', 'http://example.com/review', 'HTTPS://g.page/r/x']) {
    assert.equal(gate(good), good, `${good} must pass through`);
  }
});

test("the template's own review page is the generator's output, so the template builds and lists it", () => {
  const expected = reviewPageSource();
  assert.equal(readFileSync(resolve(TEMPLATE, REVIEW_PAGE), 'utf8').replace(/\r\n/g, '\n'), expected);
});

test('the funnel component is self-contained and posts to the pinned route', () => {
  // Copied verbatim into every client repo, so it may import nothing but React (no @jdd deps).
  const funnel = readFileSync(resolve(TEMPLATE, REVIEW_COPIED[0]), 'utf8');
  assert.match(funnel, /^'use client';/);
  for (const bad of ["from '@jdd", "from '@/lib", "from '@/components", "from '@/data"]) {
    assert.ok(!funnel.includes(bad), `the funnel must not import ${bad} (it is copied into repos verbatim)`);
  }
  // The 1–3★ submit hits the same-origin route named in the pinned contract, with the honeypot.
  assert.match(funnel, /fetch\('\/api\/review-feedback'/);
  assert.match(funnel, /jdd_hp/);
});

test('writeSiteReview copies the funnel component and writes the page, every run', () => {
  const repo = mkdtempSync(join(tmpdir(), 'review-repo-'));
  try {
    const { written } = writeSiteReview(repo, TEMPLATE);
    assert.deepEqual(written.sort(), [...REVIEW_COPIED, REVIEW_PAGE].sort());
    for (const rel of REVIEW_COPIED) {
      assert.equal(readFileSync(join(repo, rel), 'utf8'), readFileSync(join(TEMPLATE, rel), 'utf8'), `${rel} is the template's copy`);
    }
    assert.equal(readFileSync(join(repo, REVIEW_PAGE), 'utf8'), reviewPageSource(), 'the page is the generator output');

    // A stale copy (an older component) is replaced, not kept.
    writeFileSync(join(repo, REVIEW_COPIED[0]), '// old funnel\n', 'utf8');
    writeSiteReview(repo, TEMPLATE);
    assert.equal(readFileSync(join(repo, REVIEW_COPIED[0]), 'utf8'), readFileSync(join(TEMPLATE, REVIEW_COPIED[0]), 'utf8'));

    // Preview mode writes nothing.
    rmSync(join(repo, REVIEW_DIR), { recursive: true, force: true });
    assert.deepEqual(writeSiteReview(repo, TEMPLATE, { write: false }).written.sort(), [...REVIEW_COPIED, REVIEW_PAGE].sort());
    assert.ok(!existsSync(join(repo, REVIEW_PAGE)));
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('onboard.js writes the review page into every repo in the per-site loop, after the schema exists', () => {
  // onboard.js is a script, not a module, so this reads the source (as site-privacy.test does). The
  // page needs the repo's src/data/site.ts, so it must run after installClientSchema and before the
  // build, in the same loop slice as the privacy page.
  const src = readFileSync(resolve(ROOT, 'onboard.js'), 'utf8');
  const loop = src.slice(src.indexOf('installClientSchema(repoDir, site);'), src.indexOf('buildClientRepo(repoDir);'));
  assert.ok(loop.includes('writeReviewPage(repoDir)'), 'onboard.js never writes the review page in the per-site loop');
  assert.ok(
    loop.indexOf('installClientSchema(repoDir, site);') < loop.indexOf('writeReviewPage(repoDir)'),
    'the review page must be written after the schema the page reads',
  );
});

test('the review-feedback route is registered as an onboard-owned route', () => {
  const src = readFileSync(resolve(ROOT, 'onboard.js'), 'utf8');
  assert.match(src, /review-feedback\.route\.ts',\s*dest: 'src\/app\/api\/review-feedback\/route\.ts'/);
  // The route asset exists, so writeApiRoutes won't fail the run.
  assert.ok(existsSync(resolve(ROOT, 'lib/site-routes/review-feedback.route.ts')));
});

/**
 * The review funnel is Pro and above (2026-12-03): a website-only client (the `website` plan, or
 * the legacy starter + declined shape) must get neither the page nor its API route — the same
 * `webOnly` gate the voice routes already use. onboard.js is a script, not a module, so this reads
 * the source the way the two tests above do.
 */
test('writeApiRoutes drops review-feedback.route.ts for a web-only client, alongside the voice routes', () => {
  const src = readFileSync(resolve(ROOT, 'onboard.js'), 'utf8');
  const fn = src.slice(src.indexOf('function writeApiRoutes('), src.indexOf('function writeApiRoutes(') + 600);
  assert.match(fn, /asset !== 'voice\.route\.ts'/);
  assert.match(fn, /asset !== 'no-answer\.route\.ts'/);
  assert.match(fn, /asset !== 'review-feedback\.route\.ts'/, 'the web-only filter must also exclude the review funnel route');
});

test('onboard.js writes the review page only for a client that has a receptionist', () => {
  const src = readFileSync(resolve(ROOT, 'onboard.js'), 'utf8');
  assert.match(
    src,
    /if \(!webOnly\) writeReviewPage\(repoDir\);/,
    'a website-only client (or the legacy starter + declined shape) must not get the review funnel',
  );
});

// _e2e_test_website (2026-12-04): the gate only skipped the write, so a repo exported before it
// kept /review and /api/review-feedback, and every re-export and deploy left them live.
test('removeSiteReview takes the page, the component and the route out of a web-only repo, and nothing else', () => {
  const repo = mkdtempSync(join(tmpdir(), 'review-remove-'));
  try {
    writeSiteReview(repo, TEMPLATE);
    mkdirSync(join(repo, 'src/app/api/review-feedback'), { recursive: true });
    writeFileSync(join(repo, REVIEW_ROUTE), '// route');
    mkdirSync(join(repo, 'src/app/api/contact'), { recursive: true });
    writeFileSync(join(repo, 'src/app/api/contact/route.ts'), '// keep');

    const { removed } = removeSiteReview(repo);
    assert.deepEqual(removed.sort(), [...REVIEW_COPIED, REVIEW_PAGE, REVIEW_ROUTE].sort());
    assert.ok(!existsSync(join(repo, REVIEW_DIR)), 'the emptied /review folder goes too');
    assert.ok(!existsSync(join(repo, 'src/app/api/review-feedback')));
    assert.ok(existsSync(join(repo, 'src/app/api/contact/route.ts')), 'other routes are untouched');
    assert.deepEqual(removeSiteReview(repo).removed, [], 'a clean repo is a no-op');
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('onboard.js removes a leftover review funnel from a web-only repo', () => {
  const src = readFileSync(resolve(ROOT, 'onboard.js'), 'utf8');
  assert.match(src, /if \(!webOnly\) writeReviewPage\(repoDir\);\s*else removeReviewPage\(repoDir\);/);
  assert.match(src, /function removeReviewPage\(repoDir\) \{[\s\S]*?removeSiteReview\(repoDir\)/);
});

test("a 1–3★ customer is shown the Google link with the form, not after it (Xander, 2026-12-22)", () => {
  const src = readFileSync(resolve(TEMPLATE, REVIEW_COPIED[0]), 'utf8').replace(/\r\n/g, '\n');
  const at = src.indexOf("stage === 'feedback'");
  assert.ok(at > 0, 'the feedback stage is found');
  const beforeForm = src.slice(at, src.indexOf('<form', at));
  assert.match(beforeForm, /\{googleReviewUrl && \(/, 'only when the site has a Google link');
  assert.match(beforeForm, /className="gbtn" href=\{googleReviewUrl\}/, 'the same button 4–5★ gets, above the form');
});
