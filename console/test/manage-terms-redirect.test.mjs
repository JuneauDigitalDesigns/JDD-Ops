// The /manage "Agreement" section became "Terms" (Terms of Service v6.0, 2026-11-16) and its
// segment moved from `agreement` to `terms`. Bookmarks and old links to /manage/agreement must
// still land on the section, on the same enterprise site. Before the redirect, the old segment
// was no longer a known section and 404ed.
//
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MANAGE_SECTIONS, renamedSectionHref } from '../src/lib/manageSections.ts';

test('the section is terms, and agreement is no longer a section id', () => {
  const ids = MANAGE_SECTIONS.map((s) => s.id);
  assert.ok(ids.includes('terms'));
  assert.ok(!ids.includes('agreement'));
  assert.equal(MANAGE_SECTIONS.find((s) => s.id === 'terms').label, 'Terms');
});

test('/c/x/manage/agreement redirects to /c/x/manage/terms, keeping ?site=', () => {
  assert.equal(renamedSectionHref('x', 'agreement'), '/c/x/manage/terms');
  assert.equal(renamedSectionHref('x', 'agreement', 'site-2'), '/c/x/manage/terms?site=site-2');
  assert.equal(renamedSectionHref('x', 'agreement', ['site-3', 'site-1']), '/c/x/manage/terms?site=site-3');
});

test('sections that were never renamed are left alone', () => {
  for (const s of ['terms', 'overview', 'portal', 'toString', 'constructor', 'nope']) {
    assert.equal(renamedSectionHref('x', s, 'site-2'), null, s);
  }
});

test('the section page applies the redirect before anything else, and switches on terms', () => {
  const page = readFileSync(new URL('../src/app/c/[slug]/manage/[section]/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /renamedSectionHref\(params\.slug, params\.section, searchParams\?\.site\)/);
  assert.ok(page.indexOf('renamedSectionHref(') < page.indexOf('getManageClient('));
  assert.match(page, /case 'terms':\s*return <AgreementSection \/>/);
  const rail = readFileSync(new URL('../src/components/manage/ManageRail.tsx', import.meta.url), 'utf8');
  assert.match(rail, /terms: FileText/);
});
