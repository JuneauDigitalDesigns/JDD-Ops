// Town pages surface in the Studio when a town qualifies (2026-11-18).
//
// _e2e_test_starter: Winter Park, Maitland and Oviedo each had 3 facts of 2 kinds (the drawer said
// "Own page"), yet no town page appeared in the Studio. The Studio's town-page sync waited for the
// list of spokes approved in Search, and /api/manage/search-console/approved refused the slug: its
// own rule (^[a-z0-9]...) wanted a letter or digit first, and the test clients start with "_". The
// list never loaded, so the sync never ran, and nothing on screen said why.
//
// Fixed twice over: the route takes the console's own slug rule (lib/export.ts isValidSlug), and the
// sync no longer waits for the list. Until it is known, the spokes the composition has are kept as
// they are (keptSpokes) and town pages follow their facts. A town that stops qualifying loses its
// page and its spokes, and the /areas index goes with the last one; the next export 308s the URL to
// the closest page that still exists (lib/redirects.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { effectiveContent } from '../src/lib/effectiveContent.ts';
import { isValidSlug } from '../src/lib/clientSlug.ts';
import { chosenAreaPages, keptSpokes, areaPageRefs } from '../src/app/c/[slug]/build/area-page-sync.ts';
import { applyVerticalTemplate, syncAreaPages, areaPageRoutes } from '../src/app/c/[slug]/build/vertical-templates.tsx';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');

// Shaped like _e2e_test_starter: a car-detailing site in Orlando (the main city, so never a town
// page), eight towns, and the facts the drawer saved as edits for three of them.
const TEST = 'https://example.com/test-data';
const review = (town, a, q) => ({ q, a, r: '', company: null, stars: 5, source: 'other', sourceUrl: TEST, town });
const imported = {
  brand: { name: 'Autobridge Car Detailing', phone: '(689) 314-5306', phoneHref: 'tel:+16893145306', address: '123 Main St, Orlando, FL 32801' },
  extensions: { serviceArea: ['Orlando', 'Winter Park', 'Maitland', 'Altamonte Springs', 'Oviedo', 'Winter Garden', 'Windermere', 'Kissimmee'] },
  services: { items: [{ n: '01', t: 'Ceramic Coating', d: '', tag: '', slug: 'ceramic-coating' }, { n: '02', t: 'Interior Detailing', d: '', tag: '', slug: 'interior-detailing' }] },
};
const edits = {
  'testimonials.items': [
    review('Winter Park', 'Priya S.', 'The oak sap on the hood came off.'),
    review('Winter Park', 'Lee', 'Came to the office lot.'),
    review('Maitland', 'Greg H.', 'Rain beads right off.'),
    review('Maitland', 'Alicia M.', 'Spotless when I came out.'),
    review('Oviedo', 'Ben C.', 'You would never know.'),
    review('Oviedo', 'Rosa V.', 'Night driving is clearer.'),
  ],
  'extensions.townNotes': ['Winter Park', 'Maitland', 'Oviedo'].map((town) => ({ town, text: `A sourced fact about ${town}.`, sourceUrl: `${TEST}/${town.toLowerCase().replace(/ /g, '-')}` })),
};
const content = (e = edits) => effectiveContent('car-detailing', imported, null, e);
const composition = () => applyVerticalTemplate('car-detailing');

/** What the Studio's effect does (BuildWizard.tsx), list unknown or loaded. */
const sync = (comp, c, approved = null) =>
  syncAreaPages(comp, chosenAreaPages(c), approved === null ? keptSpokes(comp) : approved);

test('the exact case: the approved list loads for a slug that starts with "_"', () => {
  for (const slug of ['_e2e_test_starter', '_e2e_test_growth', 'juneau-s-digital-designs', 'acme_air']) assert.equal(isValidSlug(slug), true, slug);
  for (const bad of ['', '../x', 'a/b', 'a b', 'a.b']) assert.equal(isValidSlug(bad), false, bad);
  const route = read('src/app/api/manage/search-console/approved/route.ts');
  assert.match(route, /if \(!isValidSlug\(slug\) \|\| \(site && !isValidSlug\(site\)\)\) return NextResponse\.json\(\{ error: 'Invalid slug\.' \}, \{ status: 400 \}\);/);
  assert.doesNotMatch(route, /\^\[a-z0-9\]\[a-z0-9_-\]/, 'no stricter rule of its own');
});

test('the exact case: three towns that qualify become Studio pages, with the list still unknown', () => {
  const c = content();
  assert.deepEqual(chosenAreaPages(c).map((a) => a.town), ['Winter Park', 'Maitland', 'Oviedo']);
  const before = composition();
  assert.deepEqual(areaPageRoutes(before), [], 'a fresh composition has no town pages');
  const next = sync(before, c);
  assert.deepEqual(areaPageRoutes(next), ['areas', 'areas/winter-park', 'areas/maitland', 'areas/oviedo']);
  const towns = next.pages.filter((p) => p.pageType === 'area');
  assert.deepEqual(towns.map((p) => [p.label, p.templateId, p.navVisible]), [
    ['Winter Park', 'car-detailing:area', false], ['Maitland', 'car-detailing:area', false], ['Oviedo', 'car-detailing:area', false],
  ]);
  assert.ok(towns.every((p) => p.sections.length === 3), 'the vertical\'s town header, body and final CTA');
  // What the export then writes, so the site links only to pages that exist.
  assert.deepEqual(areaPageRefs(next, c).map((r) => r.slug), ['winter-park', 'maitland', 'oviedo']);
  // Settles: a second pass changes nothing (the Studio compares routes).
  assert.deepEqual(areaPageRoutes(sync(next, c)), areaPageRoutes(next));
});

test('a town that stops qualifying loses its page; the last one takes the /areas index with it', () => {
  const c = content();
  const withPages = sync(composition(), c);
  // Oviedo loses a review: 2 facts, short of 3.
  const fewer = { ...edits, 'testimonials.items': edits['testimonials.items'].filter((r) => r.a !== 'Rosa V.') };
  const next = sync(withPages, content(fewer));
  assert.deepEqual(areaPageRoutes(next), ['areas', 'areas/winter-park', 'areas/maitland']);
  // The pages that stay are the same objects, so per-page choices made in the Studio survive.
  assert.equal(next.pages.find((p) => p.route === 'areas/maitland'), withPages.pages.find((p) => p.route === 'areas/maitland'));
  // No facts at all: no town pages and no index.
  const none = sync(withPages, content({}));
  assert.deepEqual(areaPageRoutes(none), []);
});

test('while the approved list is unknown, live spokes are kept unless their town page goes', () => {
  const c = content();
  const base = sync(composition(), c);
  const spoke = { route: 'areas/maitland/ceramic-coating', pageType: 'spoke', label: 'Ceramic Coating', templateId: 'car-detailing:spoke', navVisible: false, sections: [] };
  const withSpoke = { ...base, pages: [...base.pages, spoke] };
  assert.deepEqual(keptSpokes(withSpoke), [{ townSlug: 'maitland', service: 'ceramic-coating', label: 'Ceramic Coating' }]);
  const kept = sync(withSpoke, c);
  assert.ok(kept.pages.includes(spoke), 'not stripped on a guess');
  // Maitland stops qualifying: its spoke goes with it (a spoke needs its town page).
  const noMaitland = { ...edits, 'testimonials.items': edits['testimonials.items'].filter((r) => r.town !== 'Maitland') };
  const dropped = sync(withSpoke, content(noMaitland));
  assert.ok(!dropped.pages.some((p) => p.route.startsWith('areas/maitland')));
  // Once the list loads, it decides: an empty list removes the unapproved spoke.
  assert.ok(!sync(withSpoke, c, []).pages.includes(spoke));
});
