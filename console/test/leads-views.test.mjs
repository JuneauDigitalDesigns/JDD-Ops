// Live Leads' two views and its filters bar (Xander, 2026-11-18):
//   - a Kanban / Grid switch near the board's top right; the view in the URL and remembered per viewer;
//   - one filter set for both: filtering in Kanban stays Kanban (only matching cards, in their
//     columns), Grid stays Grid, switching keeps the filters, Grid with none shows every lead;
//   - a result count, removable chips, Clear filters (the filters only, never the view);
//   - Source replaces the Board / Calls toggle, and the demo-call feed stays reachable in both views;
//   - the heading a bit bigger at the top left with Back under it; a bigger New lead with a hover
//     that respects reduced motion.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NO_FILTERS, applyFilters, filtersToQuery, parseFilters } from '../src/lib/leadFilters.ts';
import { BOARD } from '../src/lib/lead-board-copy.ts';
// tsx compiles JSX to classic React.createElement calls (see brand-chrome.test.mjs).
globalThis.React = React;

const SRC = fileURLToPath(new URL('../src', import.meta.url));
// Line endings normalised on read: a Windows checkout has CRLF (git autocrlf), and patterns here expect \n.
const code = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\r\n/g, '\n').replace(/\/\/[^\n]*|\{\/\*[\s\S]*?\*\/\}|\/\*[\s\S]*?\*\//g, '');
const def = (m) => m.default?.default ?? m.default;
const LeadFiltersBar = def(await import('../src/components/leads/LeadFiltersBar.tsx'));
const LeadGrid = def(await import('../src/components/leads/LeadGrid.tsx'));
const LeadBoard = def(await import('../src/components/leads/LeadBoard.tsx'));

const NOW = Date.now();
let n = 0;
const lead = (extra = {}) => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, receivedAt: NOW - n * 3_600_000, source: 'form', stage: 'new',
  name: 'Sam', businessName: `Lead ${n}`, phone: '(407) 555-0100', planInterest: null, activity: [], order: n, ...extra,
});
const LEADS = [
  lead({ stage: 'new', planInterest: 'growth', starred: true }),
  lead({ stage: 'new', planInterest: 'starter' }),
  lead({ stage: 'contacted', planInterest: 'growth' }),
  lead({ stage: 'scheduled', planInterest: null, source: 'call' }),
];
const bar = (props = {}) => renderToStaticMarkup(React.createElement(LeadFiltersBar, {
  filters: NO_FILTERS, onChange: () => {}, view: 'kanban', onView: () => {}, shown: 4, total: 4,
  options: { verticals: [], towns: [] }, callCount: 7, onShowCalls: () => {}, ...props,
}));

test('the bar: every filter, the count, the view switch and the demo calls; Clear only once something is filtered', () => {
  const html = bar();
  for (const id of ['added', 'plan', 'industry', 'town', 'website', 'stage', 'starred', 'source']) assert.match(html, new RegExp(`data-filter="${id}"`), id);
  assert.match(html, /data-result-count="[^"]*"[^>]*>4 leads</);
  assert.ok(!/data-clear-filters/.test(html));
  assert.ok(!/data-filter-chips/.test(html));
  assert.match(html, /role="radiogroup" aria-label="View" data-view-switch=""/);
  assert.match(html, /role="radio" aria-checked="true" data-view="kanban"/);
  assert.match(html, /role="radio" aria-checked="false" data-view="grid"/);
  assert.match(html, /data-demo-calls=""[^>]*>[\s\S]*?Demo calls[\s\S]*?>7</);

  const filtered = bar({ filters: { ...NO_FILTERS, plans: ['growth'], starred: true }, view: 'grid', shown: 1, total: 4 });
  assert.match(filtered, /data-result-count="[^"]*"[^>]*>1 of 4 leads</);
  assert.match(filtered, /data-clear-filters=""[^>]*>Clear filters</);
  assert.match(filtered, /data-chip="plan:growth"[^>]*>Plan: Growth<button type="button" aria-label="Remove filter: Plan: Growth"/);
  assert.match(filtered, /data-chip="starred"[^>]*>Starred<button/);
  assert.match(filtered, /data-filter="starred" aria-pressed="true"/);
  assert.match(filtered, /role="radio" aria-checked="true" data-view="grid"/, 'the view is untouched by the filters');
});

test('Clear filters clears the filters and never the view; switching the view keeps the filters', () => {
  const bar = code('components/leads/LeadFiltersBar.tsx');
  assert.match(bar, /data-clear-filters="" onClick=\{\(\) => onChange\(NO_FILTERS\)\}/);
  assert.ok(!('view' in NO_FILTERS), 'the view is not a filter');
  const view = code('components/leads/LeadsView.tsx');
  assert.match(view, /const setFilters = \(f: LeadFilters\) => writeQuery\(view, f\);/);
  assert.match(view, /const setView = \(v: BoardView\) => \{\n\s+setViewState\(v\);\n\s+storeView\(v\);\n\s+writeQuery\(v, filters\);/);
  // Through the URL: Grid with filters, cleared, is Grid with none; switched, the filters stay.
  const filters = { ...NO_FILTERS, plans: ['growth'], stages: ['new'], starred: true };
  assert.equal(parseFilters(filtersToQuery('grid', NO_FILTERS)).view, 'grid');
  const switched = parseFilters(filtersToQuery('kanban', parseFilters(filtersToQuery('grid', filters)).filters));
  assert.equal(switched.view, null, 'Kanban is the default');
  assert.deepEqual(switched.filters, filters);
});

test('filtering in Kanban stays Kanban: every column, only the matching cards in theirs', () => {
  const shown = applyFilters(LEADS, { ...NO_FILTERS, plans: ['growth'] }, NOW);
  const html = renderToStaticMarkup(React.createElement(LeadBoard, {
    leads: shown, onOpen: () => {}, onPlace: () => {}, onAskClose: () => {}, extrasFor: () => ({}), lastSeenAt: null,
  }));
  for (const s of ['new', 'contacted', 'scheduled', 'client']) assert.match(html, new RegExp(`data-board-column="${s}"`), s);
  const inColumn = (stage) => {
    const start = html.indexOf(`data-board-column="${stage}"`);
    const next = html.indexOf('data-board-column=', start + 1);
    return [...html.slice(start, next < 0 ? undefined : next).matchAll(/role="button" tabindex="0"[^>]*aria-label="([^"]+)"/g)].map((m) => m[1]);
  };
  assert.deepEqual(inColumn('new'), [LEADS[0].businessName]);
  assert.deepEqual(inColumn('contacted'), [LEADS[2].businessName]);
  assert.deepEqual(inColumn('scheduled'), []);
  // Which view shows depends on the view alone, never on the filters.
  const view = code('components/leads/LeadsView.tsx');
  assert.match(view, /\) : view === 'grid' \? \(/);
  assert.match(view, /<LeadGrid leads=\{shown\}/);
  assert.match(view, /<LeadBoard\n\s+leads=\{shown\}/);
  assert.match(view, /<PhoneBoard leads=\{shown\}/);
  assert.match(view, /const shown = applyFilters\(live, filters, Date\.now\(\)\);/);
});

test('Grid: the same small cards, newest first, evenly spaced; every lead with no filters; a click opens the lead', () => {
  assert.equal(applyFilters(LEADS, NO_FILTERS, NOW), LEADS, 'no filters: every lead');
  const opened = [];
  const html = renderToStaticMarkup(React.createElement(LeadGrid, { leads: LEADS, onOpen: (id) => opened.push(id), extrasFor: () => ({}) }));
  assert.match(html, /data-lead-grid="" class="grid grid-cols-\[repeat\(auto-fill,minmax\(250px,1fr\)\)\] gap-5/);
  const order = [...html.matchAll(/data-grid-card="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(order, [...LEADS].sort((a, b) => b.receivedAt - a.receivedAt).map((l) => l.id));
  assert.match(html, /data-website-line/, 'the board\'s own card face');
  // LeadGrid holds no state: its cards' own handlers, called as the browser would.
  const el = LeadGrid({ leads: LEADS, onOpen: (id) => opened.push(id), extrasFor: () => ({}) });
  const cards = React.Children.toArray(el.props.children);
  cards[0].props.onClick();
  const enter = { key: 'Enter', preventDefault() {} };
  cards[1].props.onKeyDown(enter);
  assert.deepEqual(opened, [order[0], order[1]]);
  // The star inside a card still toggles without opening it (test/board-card-star-website.test.mjs).
});

test('Source replaces the Board / Calls toggle; the demo-call feed is one click away in both views', () => {
  const view = code('components/leads/LeadsView.tsx');
  assert.ok(!/tabButton|type Tab\b|setTab\(/.test(view), 'no Board / Calls toggle');
  assert.match(view, /callCount=\{calls\.length\}\n\s+onShowCalls=\{\(\) => setCallsOpen\(true\)\}/);
  assert.match(view, /\{callsOpen && \([\s\S]*?<CallsTab calls=\{calls\} onOpenLead=\{\(id\) => \{ setCallsOpen\(false\); showLead\(id\); \}\} \/>/);
  // The bar, with its Demo calls button, shows above either view.
  assert.ok(view.indexOf('<LeadFiltersBar') < view.indexOf(") : view === 'grid' ? ("));
  // A call that made a lead still opens with its call on the card.
  assert.match(view, /call=\{openCall\}/);
});

test('the deep link (?open=) leaves the view and filters in the address', () => {
  const view = code('components/leads/LeadsView.tsx');
  assert.match(view, /const rest = new URLSearchParams\(searchParams\.toString\(\)\);\n\s+rest\.delete\('open'\);\n\s+rest\.delete\('fresh'\);/);
  assert.match(view, /router\.replace\(rest\.toString\(\) \? `\$\{pathname\}\?\$\{rest\}` : pathname\);/);
  assert.ok(!/router\.replace\('\/leads\/live'\);/.test(view));
});

test('the heading: one line, Back then the heading and count; New lead at the right, bigger than btn-sm, with a hover that respects reduced motion', () => {
  // 2026-11-27 (Live Leads controls mockup A): the two-line heading block became one line so the
  // controls above the columns take about half the height. Before, the 34px heading had Back under it.
  const view = code('components/leads/LeadsView.tsx');
  assert.equal(BOARD.backButton, 'Back');
  assert.match(view, /<header data-live-header="" className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">\n\s+<Link href="\/leads" data-back="" className="btn btn-sm gap-1\.5">/);
  assert.match(view, /<h1 className="font-display text-\[26px\] font-semibold leading-none tracking-tightish text-fg">\{BOARD\.live\}<\/h1>\n\s+<span className="text-xs text-fg3">\{loading \? <Skeleton w=\{150\} h=\{10\} \/> : lede\}<\/span>/);
  // The Site preview button left the board on 2026-11-27 (Leads Board v5). Since 2026-11-28 a plain
  // Cold emails link sits before New lead, which stays last and the only coral button.
  assert.match(view, /<div className="ml-auto flex shrink-0 items-center gap-2">\n\s+<Link href="\/leads\/emails" data-cold-emails-link="" className="btn btn-sm">Cold emails<\/Link>\n\s+\{newLeadButton\}\n\s+<\/div>\n\s+<\/header>/);
  const button = view.slice(view.indexOf('const newLeadButton'), view.indexOf('const removeLead'));
  assert.match(button, /h-9 /, 'bigger than btn-sm');
  assert.match(button, /hover:-translate-y-0\.5/);
  assert.match(button, /motion-reduce:transition-none motion-reduce:hover:translate-y-0/);
  assert.match(button, /motion-reduce:hidden/, 'no sheen under reduced motion');
  assert.match(button, /linear-gradient\(135deg, var\(--accent-2\)/, 'the brand coral');
});
