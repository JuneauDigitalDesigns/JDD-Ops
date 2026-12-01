// Console UI, round two (Xander, 2026-11-27): no layout shift while loading on home and Leads; the
// roster card's readiness chips never cut a word off; the drawer's handle is a tab on the page's
// right edge and the collection is called "Mock-up sites"; the roster uses the full width; Archive
// and SMS consent sit at the top right of the roster's own header.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { readSource } from './helpers/read-source.mjs';
import { BOARD } from '../src/lib/lead-board-copy.ts';

const SRC = fileURLToPath(new URL('../src/', import.meta.url));
const read = (rel) => readSource(join(SRC, rel));
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : /\.(tsx?|ts)$/.test(n) ? [p] : [];
});

// ─── Mock-up sites ─────────────────────────────────────────────────────────────

test('the collection is called "Mock-up sites" everywhere the console names it; the hint is unchanged', () => {
  assert.equal(BOARD.siteBuilds, 'Mock-up sites');
  assert.equal(BOARD.siteBuildsHint, 'Drop a lead on a trade to build its site.');
  // No screen spells the old name as text: every label reads BOARD.siteBuilds.
  for (const file of walk(join(SRC, 'components'))) {
    const code = readSource(file);
    assert.doesNotMatch(code, />\s*Site builds\s*</, file);
    assert.doesNotMatch(code, /['"`]Site builds['"`]/, file);
  }
  // The three places that name it: the /leads strip heading, the drawer heading and its tab.
  const strip = read('components/leads/SiteBuildsStrip.tsx');
  assert.match(strip, /\{BOARD\.siteBuilds\}\n\s+<\/h2>/);
  const drawer = read('components/picker/SiteBuildsDrawer.tsx');
  assert.ok((drawer.match(/\{BOARD\.siteBuilds\}/g) ?? []).length >= 2, 'drawer heading and tab');
  // Identifiers, routes and slugs keep their names.
  assert.match(read('lib/mockups.ts'), /export const MOCKUP_PREFIX = '_mockup_';/);
});

test('the drawer opens from a tab on the right edge that stays attached to the drawer', () => {
  const drawer = read('components/picker/SiteBuildsDrawer.tsx');
  // The tab is part of the drawer, hanging just outside its left edge: hidden, the drawer slides
  // fully off the right and only the tab shows; open, the tab rides on the drawer's edge.
  const aside = drawer.slice(drawer.indexOf('<aside'), drawer.indexOf('</aside>'));
  assert.match(aside, /data-mockup-tab=""/);
  assert.match(aside, /aria-expanded=\{open\}/);
  assert.match(aside, /onClick=\{\(\) => onToggle\(!open\)\}/);
  assert.match(aside, /className="absolute right-full /);
  assert.match(aside, /transform: open \? 'translateX\(0\)' : 'translateX\(100%\)'/);
  // The panel can't hide the tab: nothing sets the whole drawer invisible any more.
  assert.doesNotMatch(drawer, /visibility:/);
  // The old header button is gone.
  const index = read('components/picker/ClientIndex.tsx');
  assert.doesNotMatch(index, /SiteBuildsToggle/);
  assert.match(index, /<SiteBuildsDrawer tiles=\{tiles\} open=\{drawerOpen\} onToggle=\{setDrawerOpen\} \/>/);
});

// ─── The roster ────────────────────────────────────────────────────────────────

test('the roster fills the width, leaves room for the tab, and reads larger', () => {
  const index = read('components/picker/ClientIndex.tsx');
  assert.doesNotMatch(index, /max-w-\[1180px\]/);
  assert.match(index, /<div data-roster="" className="w-full py-5 pl-5 pr-14 md:pl-7">/);
  assert.match(index, /size="lg"/);
  assert.match(index, /sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4/);
  assert.match(read('components/picker/ClientCard.tsx'), /font-display text-\[30px\]/);
});

test('Archive and SMS consent are at the top right of the roster header, not a bar above it', () => {
  const index = read('components/picker/ClientIndex.tsx');
  assert.doesNotMatch(index, /<NavSlot>/);
  const header = index.slice(index.indexOf('<PageHeader'), index.indexOf('/>', index.indexOf('</>', index.indexOf('<PageHeader'))));
  assert.match(header, /actions=\{/);
  assert.match(header, /href="\/archive"/);
  assert.match(header, /href="\/sms-consent"/);
});

test('the card\'s readiness lights are two by two and never truncate a label or value', () => {
  const chips = read('components/picker/ReadinessChips.tsx');
  assert.match(chips, /grid grid-cols-2/);
  assert.doesNotMatch(chips, /className="[^"]*\b(truncate|text-ellipsis|whitespace-nowrap)\b/);
  assert.match(chips, /break-words[^"]*">\{l\.label\}/);
  assert.match(chips, /break-words[^"]*">\{l\.value\}/);
  const card = read('components/picker/ClientCard.tsx');
  assert.match(card, /<ReadinessChips lights=\{readiness\.lights\} \/>/);
  assert.doesNotMatch(card, /ReadinessStrip/);
});

// ─── No layout shift while loading ─────────────────────────────────────────────

test('home draws its status line and briefing at once, as placeholders the same size', () => {
  const hub = read('components/hub/HubView.tsx');
  // The status line under "Console" is always there: a bar, then the words in the same place.
  assert.match(hub, /<Skeleton w=\{190\} h=\{10\} \/>/);
  assert.doesNotMatch(hub, /\) : undefined\n\s+\}\n\s+\/>/, 'the lede is never left out');
  assert.match(hub, /<BriefingSkeleton \/>/);
  assert.doesNotMatch(hub, /Reading clients…/);
  // The stale-sweep notice is only known once the briefing answers, so it comes after the strip:
  // above it, it pushed Needs attention and Money down 70px as it arrived.
  assert.ok(hub.indexOf('{data && isStale && (') > hub.indexOf('<BriefingSkeleton />'));
  // The skeleton and the strip share the grid and the panels' minimum heights.
  const strip = read('components/hub/BriefingStrip.tsx');
  assert.equal((strip.match(/lg:grid-cols-\[minmax\(0,1fr\)_300px\]/g) ?? []).length, 2);
  assert.equal((strip.match(/\$\{ATTENTION_MIN_H\}/g) ?? []).length, 2);
  assert.equal((strip.match(/\$\{MONEY_MIN_H\}/g) ?? []).length, 2);
  // The page's scrollbar can't appear late and shift the centred column left.
  assert.match(read('app/page.tsx'), /overflow-y-auto \[scrollbar-gutter:stable\]/);
});

test('Live Leads draws its header, filters, Mock-up sites row and columns at once', () => {
  const view = read('components/leads/LeadsView.tsx');
  assert.doesNotMatch(view, /Reading the lead queue/);
  assert.match(view, /\{!loading && error \? \(/);
  assert.match(view, /<FiltersSkeleton \/>/);
  assert.match(view, /<LeadBoard\n\s+leads=\{\[\]\}\n\s+loading\n/);
  // The tiles have a "not yet" state, so the row holds its place until they answer.
  assert.match(view, /useState<SiteBuildTileView\[\] \| null>\(null\)/);
  assert.match(view, /tilesLoading=\{tiles === null\}/);
  const strip = read('components/leads/SiteBuildsStrip.tsx');
  assert.match(strip, /placeholders && MOCKUP_VERTICALS\.map/);
  // A placeholder tile is the slim tile's height.
  assert.match(strip, /data-tile-skeleton="" className="flex h-\[30px\]/);
  assert.match(strip, /`flex h-\[30px\] min-w-0 items-center/);
  const board = read('components/leads/LeadBoard.tsx');
  assert.match(board, /\? stage !== 'client' && \[0, 1\]\.map\(\(i\) => <LeadCardSkeleton key=\{i\} \/>\)/);
});

test('the Leads chooser reserves its count line and fills its pictures in place', () => {
  const chooser = read('components/leads/LeadsChooser.tsx');
  assert.match(chooser, /leads === null \? <Skeleton w=\{64\} h=\{10\} \/>/);
  assert.match(chooser, /flex min-h-\[20px\] flex-wrap items-center gap-2 text-\[13px\] text-fg2/);
});
