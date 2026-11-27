// A trade mockup holding a lead's site build is noindexed (PR #239's "After merge" step 2,
// Xander, 2026-11-27). While it holds a lead, its live link shows a real prospect's business
// before that business is a client, and search engines must not keep it.
//
// - Only a mockup HOLDING a lead (`_mockup_<trade>` slug, `_meta.mockup`, `_meta.preview.leadId`:
//   the marks #239's guard reads, lib/mockups.ts). A real client is never a mockup slug, so it can
//   never be noindexed, whatever its `_meta` says.
// - A mockup at rest is the sample business, which #239 deliberately keeps (its export keeps the
//   sample name, phone and address, and its titles and search data carry them): it stays indexable,
//   as it is today.
// - The export writes the decision into the repo's src/data/seo-pages.ts as NOINDEX. Every page's
//   metadata (lib/pageMetadata.ts), the privacy page and the sitemap read it by name, so a repo whose
//   seo-pages.ts predates the field still builds and stays indexable.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.resolve(CONSOLE, '..');
const read = (rel) => readFileSync(path.join(CONSOLE, rel), 'utf8');

const held = { _meta: { mockup: { vertical: 'hvac' }, preview: { leadId: 'lead_1', business: 'Acme Air', session: 's1', startedAt: '2026-11-27T00:00:00Z' } } };
const atRest = { _meta: { mockup: { vertical: 'hvac' } } };

test('only a trade mockup holding a lead is noindexed; a mockup at rest and every real client are not', async () => {
  const { noindexWhileHeld } = await import('../src/lib/mockups.ts');
  assert.equal(noindexWhileHeld('_mockup_hvac', held), true, 'a mockup holding a lead');
  assert.equal(noindexWhileHeld('_mockup_hvac', atRest), false, 'a mockup at rest is the sample business');
  assert.equal(noindexWhileHeld('acme-air', held), false, 'a real client, even carrying the marks');
  assert.equal(noindexWhileHeld('acme-air', {}), false);
  assert.equal(noindexWhileHeld('_mockup_hvac', { _meta: { preview: held._meta.preview } }), false, 'no mockup mark');
  assert.equal(noindexWhileHeld('_mockup_hvac', { _meta: { mockup: {}, preview: { leadId: '' } } }), false, 'an empty lead id');
  assert.equal(noindexWhileHeld('_mockup_hvac', null), false);
});

test("the repo's seo-pages.ts carries the decision, off unless the export says so", async () => {
  const { seoPagesSource } = await import('../src/lib/pageSeo.ts');
  assert.match(seoPagesSource({}, null, { noindex: true }), /^export const NOINDEX: boolean = true;$/m);
  assert.match(seoPagesSource({}, null, { noindex: false }), /^export const NOINDEX: boolean = false;$/m);
  assert.match(seoPagesSource({}, null), /^export const NOINDEX: boolean = false;$/m);
  for (const f of ['src/data/seo-pages.ts', '../template/src/data/seo-pages.ts']) {
    assert.match(read(f), /^export const NOINDEX: boolean = false;$/m, `${f}: the starting point is indexable`);
  }
});

test('the export decides from the console copy of the site and hands it to writePageSeo', () => {
  const route = read('src/app/api/build/export/route.ts');
  assert.match(route, /noindex = noindexWhileHeld\(slug, current\?\.sites\?\.\[0\] \?\? null\)/);
  assert.match(route, /writePageSeo\(repoRoot, slug, pages, business, noindex\)/);
  assert.match(read('src/lib/export.ts'), /seoPagesSource\(pages, business, \{ noindex \}\)/);
});

test('every page, the privacy page and the sitemap read NOINDEX by name, so an older seo-pages.ts still builds', async () => {
  const byName = /import \* as SEO_DATA from '@\/data\/seo-pages';[\s\S]*\(SEO_DATA as Record<string, unknown>\)\.NOINDEX === true/;
  const meta = read('src/lib/pageMetadata.ts');
  assert.match(meta, byName, 'pageMetadata');
  assert.match(meta, /robots: NOINDEX \? \{ index: false, follow: false \} : \{ index: true, follow: true \}/);
  const sitemap = read('../template/src/app/sitemap.ts');
  assert.match(sitemap, byName, 'sitemap');
  assert.match(sitemap, /if \(NOINDEX\) return \[\];/);
  const { privacyPageSource } = await import(pathToFileURL(path.join(ROOT, 'lib/site-privacy.js')).href);
  const page = privacyPageSource({});
  assert.match(page, byName, 'the privacy page');
  assert.match(page, /robots: NOINDEX \? \{ index: false, follow: false \} : \{ index: true, follow: true \},/);
  // In the console (and a repo exported before this), NOINDEX is absent or false: indexed as before.
  const { pageMetadata } = await import('../src/lib/pageMetadata.ts');
  assert.deepEqual(pageMetadata('').robots, { index: true, follow: true });
});
