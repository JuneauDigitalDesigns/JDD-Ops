// The /clients roster's tabs (Xander, 2026-11-27): one per plan, labelled from PLAN_LABELS, plus Test
// clients; trade mockups are in the Site builds drawer, in no tab; the legacy web-only shape (starter
// + declined) is under Starter (the website plan) through isWebOnly; and a search finds a client on
// any tab, whichever tab is open.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PLAN_LABELS } from '@jdd/schema';

import {
  CLIENT_TABS, countByTab, hitsByTab, searchAcrossTabs, tabFor, tabLabel, visibleTabs,
} from '../src/lib/clientTabs.ts';

const read = (rel) => readFileSync(fileURLToPath(new URL(`../src/${rel}`, import.meta.url)), 'utf8');

const c = (slug, plan, name = slug, receptionistMode) => ({ slug, plan, name, receptionistMode });

test('each plan goes on its own tab', () => {
  assert.equal(tabFor(c('bayside-roofing', 'website')), 'website');
  assert.equal(tabFor(c('gulf-wash', 'starter', 'Gulf Wash', 'forwarded')), 'starter');
  assert.equal(tabFor(c('cool-air', 'growth', 'Cool Air', 'published')), 'growth');
  assert.equal(tabFor(c('multi-site', 'enterprise', 'Multi', 'forwarded')), 'enterprise');
});

test('a starter client with no receptionist mode stays on Starter + AI (never inferred as web-only)', () => {
  assert.equal(tabFor(c('old-starter', 'starter')), 'starter');
});

test('the legacy web-only shape, starter + declined, is under Starter (the website plan)', () => {
  assert.equal(tabFor(c('legacy-site', 'starter', 'Legacy', 'declined')), 'website');
  // Declined on a plan that has a receptionist by right is still that plan's client.
  assert.equal(tabFor(c('growth-declined', 'growth', 'G', 'declined')), 'growth');
});

test('the e2e test clients are on Test clients, and trade mockups are in no tab', () => {
  assert.equal(tabFor(c('_e2e_test_growth', 'growth', 'Your HVAC Co.', 'published')), 'test');
  assert.equal(tabFor(c('_e2e_test_starter', 'starter', 'Test Starter', 'forwarded')), 'test');
  assert.equal(tabFor(c('_e2e_test_website', 'website')), 'test');
  assert.equal(tabFor(c('_mockup_roofing', 'growth')), null);
  assert.equal(tabFor(c('_mockup_lawn_care', 'website')), null);
});

test('an unknown plan defaults to no plan tab: it goes to Other, shown only when used', () => {
  assert.equal(tabFor(c('mystery', 'platinum')), 'other');
  const quiet = countByTab([c('a', 'growth')]);
  assert.deepEqual(visibleTabs(quiet), ['website', 'starter', 'growth', 'enterprise', 'test']);
  const used = countByTab([c('a', 'growth'), c('b', 'platinum')]);
  assert.deepEqual(visibleTabs(used), [...CLIENT_TABS]);
});

test('tab names come from PLAN_LABELS, never the id', () => {
  assert.equal(tabLabel('website'), PLAN_LABELS.website.name);
  assert.equal(tabLabel('website'), 'Starter');
  assert.equal(tabLabel('starter'), 'Starter + AI Receptionist');
  assert.equal(tabLabel('growth'), 'Growth');
  assert.equal(tabLabel('enterprise'), 'Enterprise');
  assert.equal(tabLabel('test'), 'Test clients');
});

test('counts cover every tab and leave mockups out', () => {
  const counts = countByTab([
    c('a', 'website'), c('b', 'starter', 'B', 'declined'), c('d', 'growth'),
    c('_e2e_test_growth', 'growth'), c('_mockup_hvac', 'growth'),
  ]);
  assert.deepEqual(counts, { website: 2, starter: 0, growth: 1, enterprise: 0, test: 1, other: 0 });
});

const roster = [
  c('summit-roofing', 'growth', 'Summit Roofing', 'published'),
  c('bayside-roofing', 'website', 'Bayside Roofing Co'),
  c('roof-doctor', 'starter', 'The Roof Doctor', 'declined'),
  c('_e2e_test_growth', 'growth', 'Your HVAC Co.', 'published'),
  c('_mockup_roofing', 'growth', 'Roofing mockup'),
  c('cool-air', 'enterprise', 'Cool Air', 'forwarded'),
];

test('a search finds matches on every tab and says which tab each is on', () => {
  const hits = searchAcrossTabs(roster, 'roof');
  assert.deepEqual(
    Object.fromEntries(hits.map((h) => [h.entry.slug, h.tab])),
    { 'roof-doctor': 'website', 'bayside-roofing': 'website', 'summit-roofing': 'growth' },
  );
  // The mockup matches "roof" but lives in the drawer, so the search never returns it.
  assert.ok(!hits.some((h) => h.entry.slug === '_mockup_roofing'));
});

test('starts-with ranks above contains, then name', () => {
  const hits = searchAcrossTabs(roster, 'roof');
  assert.equal(hits[0].entry.slug, 'roof-doctor');
  assert.deepEqual(hits.slice(1).map((h) => h.entry.name), ['Bayside Roofing Co', 'Summit Roofing']);
});

test('a search reaches test clients and is case-insensitive', () => {
  const hits = searchAcrossTabs(roster, 'HVAC');
  assert.deepEqual(hits.map((h) => [h.entry.slug, h.tab]), [['_e2e_test_growth', 'test']]);
});

test('an empty query is no search: the page shows the open tab instead', () => {
  assert.deepEqual(searchAcrossTabs(roster, '   '), []);
});

test('hits per tab feed the tab strip while searching', () => {
  const counts = hitsByTab(searchAcrossTabs(roster, 'roof'));
  assert.equal(counts.website, 2);
  assert.equal(counts.growth, 1);
  assert.equal(counts.test, 0);
});

test('the roster uses the tabs and the drawer, not a plan filter or an inline strip', () => {
  const src = read('components/picker/ClientIndex.tsx');
  assert.match(src, /searchAcrossTabs\(/);
  assert.match(src, /tabFor\(/);
  assert.match(src, /<SiteBuildsDrawer/);
  assert.doesNotMatch(src, /<SiteBuildsStrip/);
});
