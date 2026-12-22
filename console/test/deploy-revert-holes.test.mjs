/**
 * Reverting one array item in the Deploy dialog never leaves holes, and the page SEO survives one.
 *
 * What shipped (_e2e_test_starter, 2026-12-22): the draft held `work.projects = []` and the live
 * site five sample jobs. The dialog listed `work.projects.4` (a job the Studio no longer had), and
 * its revert wrote `edits['work.projects.4'] = <the live job>`. setPath on an empty array makes
 * `[ , , , , job]`, a sparse array. buildPageSeo then mapped it for a town page's image
 * (`arr(obj(c.work).projects).map(obj).find(...)`): map skips holes, find does not, and the page
 * went blank on "Cannot read properties of undefined (reading 'town')".
 *
 * resolveRevert already widened a revert to its whole array when the LIVE site lacked the item
 * (services.items.N.priceFrom). It now widens the same way when the STUDIO's array lacks it.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { resolveRevert, diffContent } from '../src/lib/deploy-diff.ts';
import { applyEdits } from '@jdd/ui/merge';
import { buildPageSeo } from '../src/lib/pageSeo.ts';

const job = (i, town) => ({ t: `Job ${i}`, loc: `${town}, FL`, town, yr: '2024', scope: 'Install', image: { url: `/img/job${i}`, alt: '' } });
/** The live site: five jobs. */
const live = {
  brand: { name: 'Northgate Heating' },
  extensions: { serviceArea: ['Orlando', 'Winter Park'] },
  work: { hidden: false, projects: [job(0, 'Orlando'), job(1, 'Orlando'), job(2, 'Winter Park'), job(3, 'Orlando'), job(4, 'Winter Park')] },
};
/** The Studio: every job emptied out. */
const studio = { ...live, work: { hidden: true, projects: [] } };

const isDense = (a) => Array.isArray(a) && Array.from({ length: a.length }, (_, i) => i in a).every(Boolean);

test('the _e2e_test_starter row: work.projects.4 over an empty Studio list restores the whole list', () => {
  const rows = diffContent(live, studio).map((r) => r.path);
  assert.ok(rows.includes('work.projects.4'), `the dialog lists the item itself (${rows.join(', ')})`);

  const plan = resolveRevert(live, studio, 'work.projects.4');
  assert.deepEqual(plan, { path: 'work.projects', value: live.work.projects, widened: true });

  const after = applyEdits(studio, { [plan.path]: plan.value });
  assert.ok(isDense(after.work.projects), 'no holes');
  assert.equal(after.work.projects.length, 5);
});

test('a leaf inside an item the Studio list is too short for widens too', () => {
  const short = { ...live, work: { ...live.work, projects: live.work.projects.slice(0, 2) } };
  const plan = resolveRevert(live, short, 'work.projects.4.t');
  assert.equal(plan.path, 'work.projects');
  assert.equal(plan.widened, true);
  assert.ok(isDense(applyEdits(short, { [plan.path]: plan.value }).work.projects));
});

test('an item the Studio still has reverts on its own, as before', () => {
  const edited = structuredClone(live);
  edited.work.projects[4].t = 'Renamed';
  assert.deepEqual(resolveRevert(live, edited, 'work.projects.4.t'), { path: 'work.projects.4.t', value: 'Job 4', widened: false });
  // And the live-side widening is unchanged: the Studio added a field the live item lacks.
  const added = structuredClone(live);
  added.work.projects[1].note = 'new';
  assert.equal(resolveRevert(live, added, 'work.projects.1.note').path, 'work.projects');
});

test('the page SEO reads a list with holes without throwing', () => {
  const sparse = [];
  sparse[4] = job(4, 'Winter Park');
  const content = { ...live, seo: { canonical: 'https://northgate.example' }, work: { hidden: false, projects: sparse } };
  const pages = [{ route: 'areas/winter-park', pageType: 'area', label: 'Winter Park', sections: [] }];
  const seo = buildPageSeo(content, pages, 'hvac');
  assert.ok(seo['areas/winter-park'], 'the town page still gets its SEO');
});
