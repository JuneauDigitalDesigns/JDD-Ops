// One lead's work must never come back on another lead's site build (plan §6, site builds and
// Promote). A trade mockup is reused lead after lead, and four things outlive a reset: this
// browser's copy of the Studio's work, a tab left open, the server draft, and the mockup repo's
// last export. Each is tied to the preview session the mockup holds, and refused otherwise.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { bundleFitsBuild, sessionMismatch } from '../src/lib/mockups.ts';
import { startingBundle } from '../src/lib/wizardBundle.ts';

const read = (rel) => readFileSync(fileURLToPath(new URL(`../src/${rel}`, import.meta.url)), 'utf8');

const holding = (session) => ({ brand: { name: 'X' }, _meta: { mockup: { vertical: 'roofing' }, ...(session ? { preview: { leadId: 'l', business: 'X', session } } : {}) } });
const mockup = (session) => ({ isMockup: true, previewSession: session });

test('this browser\'s copy from the previous lead does not open on the next lead\'s build', () => {
  const fromA = { previewSession: 's-a', savedAt: 9_999_999_999_999, edits: { 'brand.name': 'Bayside' } };
  const saved = bundleFitsBuild(mockup('s-b'), fromA) ? fromA : null;
  // Without the rule, startingBundle opens the newest copy, which is lead A's.
  assert.equal(startingBundle({ saved: fromA, server: null, exported: false, exportedAt: null }).bundle, fromA);
  assert.deepEqual(startingBundle({ saved, server: null, exported: false, exportedAt: null }), { from: 'fresh', bundle: null });
});

test('a copy fits only the build it was saved in; any copy fits an ordinary client', () => {
  assert.equal(bundleFitsBuild(mockup('s-b'), { previewSession: 's-b' }), true);
  assert.equal(bundleFitsBuild(mockup('s-b'), {}), false, 'a copy from the mockup at rest is the sample, not this lead');
  assert.equal(bundleFitsBuild(mockup(null), { previewSession: 's-a' }), false, 'after a clear, the old lead\'s copy is gone');
  assert.equal(bundleFitsBuild(mockup(null), {}), true);
  assert.equal(bundleFitsBuild({ isMockup: false, previewSession: null }, { previewSession: 'whatever' }), true);
  assert.equal(bundleFitsBuild(mockup('s-b'), null), false);
});

test('a save or a deploy from a tab on an earlier lead is refused (save-draft has no draft to compare after a reset)', () => {
  assert.equal(sessionMismatch(holding('s-b'), 's-a'), true);
  assert.equal(sessionMismatch(holding('s-b'), undefined), true, 'a tab that predates sessions sends none');
  assert.equal(sessionMismatch(holding(null), 's-a'), true, 'the mockup was cleared under the tab');
  assert.equal(sessionMismatch(holding('s-b'), 's-b'), false);
  assert.equal(sessionMismatch({ brand: {}, _meta: {} }, undefined), false, 'not a mockup');
});

test('the routes and the page apply the rules', () => {
  const save = read('app/api/build/save-draft/route.ts');
  assert.match(save, /sessionMismatch\(intake\?\.sites\?\.\[0\] \?\? null, \(bundle as \{ previewSession\?: unknown \}\)\.previewSession\)/);
  const exp = read('app/api/build/export/route.ts');
  assert.match(exp, /if \(sessionMismatch\(current\?\.sites\?\.\[0\] \?\? null, body\.previewSession\)\) throw/);
  // A mockup is not a client site: Search Console, the search profile and the call profile skip it.
  for (const call of ['refreshSearchProfileAfterExport', 'verifyAfterDeploy', 'refreshCallProfileAfterExport']) {
    assert.match(exp, new RegExp(`if \\(pushed && clientSite\\)[^\\n]*${call}`), call);
  }
  const page = read('app/c/[slug]/build/page.tsx');
  assert.match(page, /readExportSession\(opsRoot\(\), params\.slug\) === previewSession/);
  const wiz = read('app/c/[slug]/build/BuildWizard.tsx');
  assert.match(wiz, /const saved = fits\(savedCopy\) \? savedCopy : null;/);
  assert.match(wiz, /const draftBundle = fits\(serverDraft\) \? serverDraft : null;/);
  assert.match(wiz, /\.\.\.\(isMockup \? \{ previewSession \} : \{\}\)/);
});
