// Nothing SEO refuses an export (Xander, 2026-12-22: "Nothing should be blocking any kind of
// export, but we should warn heavily and allow everything to still export or deploy").
// _e2e_test_website was refused on export and on Deploy from the Studio by hard SEO findings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seoWarnings } from '../src/lib/seoWarnings.ts';

const route = readFileSync(new URL('../src/app/api/build/export/route.ts', import.meta.url), 'utf8');

test('the export route never refuses on an SEO finding or an unapproved spoke', () => {
  assert.doesNotMatch(route, /SEO problem\(s\) that block a release/);
  assert.doesNotMatch(route, /weren’t approved in Search\. Nothing was committed or pushed/);
  assert.doesNotMatch(route, /passesSeo/);
  const seo = route.indexOf('const scoreSeo = (c: SiteContent): void => {');
  const body = route.slice(seo, route.indexOf('\n        };', seo));
  assert.ok(seo > 0);
  assert.doesNotMatch(body, /return false|type: 'error'/);
  assert.match(body, /shippedSeo = \{ pages, business: businessNode\(c, vertical\) \};/, 'the scored titles always ship');
  // Every branch scores and then writes, with no early return.
  assert.equal((route.match(/scoreSeo\(shipped\);/g) ?? []).length, 3);
});

test('each serious finding is its own warning line, after a header, then one line for the rest', () => {
  const lines = seoWarnings({ hard: ['hero.headline: a dash', 'Home: no title'], soft: ['Title is short', 'No profile links'] }, ['areas/sanford']);
  assert.deepEqual(lines, [
    'SEO warning: 3 serious problem(s), shipped anyway. Fix them in the Studio and export again.',
    'SEO warning: hero.headline: a dash',
    'SEO warning: Home: no title',
    'SEO warning: /areas/sanford was not approved in Search.',
    'SEO check: 2 smaller finding(s) to look at. First: Title is short',
  ]);
});

test('a clean check says nothing', () => {
  assert.deepEqual(seoWarnings({ hard: [], soft: [] }), []);
});
