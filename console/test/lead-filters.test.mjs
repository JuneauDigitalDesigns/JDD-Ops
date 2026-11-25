// Live Leads' filters (Xander, 2026-11-18): one filter set for both views, every filter stackable,
// the state in the URL query. lib/leadFilters.ts is pure; this holds each filter, the stacking, the
// query round trip and the chips.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  FILTER_UI, NO_FILTERS, RELATIVE_PRESETS, addedLabel, addedToParam, applyFilters, filterChips, filterOptions,
  filtersToQuery, hasEmail, hasWebsite, initialView, isFiltered, leadTowns, leadVerticals, matchesFilters, parseAdded,
  parseFilters, SOURCE_FILTERS, sourceLabel, toggled, withoutChip,
} from '../src/lib/leadFilters.ts';
import { chipsFor } from '../src/lib/lead-preview.ts';
import { LEAD_SOURCE_LABEL } from '../src/lib/lead-meta.ts';
import { readFileSync } from 'node:fs';

const NOW = new Date(2026, 10, 18, 12, 0).getTime();
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
let n = 0;
const lead = (extra = {}) => ({
  id: `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`, receivedAt: NOW - HOUR, source: 'form', stage: 'new',
  name: 'Sam', businessName: `Lead ${n}`, phone: '(407) 555-0100', planInterest: null, activity: [], ...extra,
});
const f = (extra) => ({ ...NO_FILTERS, ...extra });
const ids = (list) => list.map((l) => l.businessName);

test('no filters: every lead, the same list', () => {
  const leads = [lead(), lead({ stage: 'lost' }), lead({ stage: 'client' })];
  assert.equal(isFiltered(NO_FILTERS), false);
  assert.equal(applyFilters(leads, NO_FILTERS, NOW), leads);
});

test('Added, relative: each preset and a custom span, by when the lead was created', () => {
  assert.deepEqual(RELATIVE_PRESETS.map((p) => p.label), ['10 minutes', '1 hour', '6 hours', '12 hours', '24 hours', '7 days', '30 days']);
  const at = (ago) => lead({ receivedAt: NOW - ago });
  const five = at(5 * MIN);
  const two = at(2 * HOUR);
  const tenDays = at(10 * DAY);
  const leads = [five, two, tenDays];
  const within = (amount, unit) => ids(applyFilters(leads, f({ added: { kind: 'within', amount, unit } }), NOW));
  assert.deepEqual(within(10, 'm'), [five.businessName]);
  assert.deepEqual(within(1, 'h'), [five.businessName]);
  assert.deepEqual(within(6, 'h'), [five.businessName, two.businessName]);
  assert.deepEqual(within(7, 'd'), [five.businessName, two.businessName]);
  assert.deepEqual(within(30, 'd'), ids(leads));
  assert.deepEqual(within(90, 'm'), [five.businessName], 'custom: 90 minutes');
  // A lead with no creation time matches no Added filter (it still shows when none is set).
  const undated = lead({ receivedAt: undefined });
  assert.equal(matchesFilters(undated, f({ added: { kind: 'within', amount: 30, unit: 'd' } }), NOW), false);
  assert.equal(matchesFilters(undated, NO_FILTERS, NOW), true);
});

test('Added, by date: one day, a range, and a range with times, in local time, inclusive', () => {
  const on = (y, m, d, h = 9, mi = 0) => lead({ receivedAt: new Date(y, m - 1, d, h, mi).getTime() });
  const nov4late = on(2026, 11, 4, 23, 59);
  const nov5early = on(2026, 11, 5, 0, 0);
  const nov5noon = on(2026, 11, 5, 12, 0);
  const nov7 = on(2026, 11, 7, 18, 0);
  const nov7last = lead({ receivedAt: new Date(2026, 10, 7, 23, 59, 30).getTime() });
  const nov8 = on(2026, 11, 8, 0, 1);
  const leads = [nov4late, nov5early, nov5noon, nov7, nov7last, nov8];
  const pick = (added) => ids(applyFilters(leads, f({ added }), NOW));
  assert.deepEqual(pick({ kind: 'between', fromDay: '2026-11-05', toDay: '2026-11-05' }), ids([nov5early, nov5noon]));
  assert.deepEqual(pick({ kind: 'between', fromDay: '2026-11-05', toDay: '2026-11-07' }), ids([nov5early, nov5noon, nov7, nov7last]), 'the last day runs to its last second');
  assert.deepEqual(pick({ kind: 'between', fromDay: '2026-11-05', fromTime: '09:00', toDay: '2026-11-07', toTime: '17:00' }), ids([nov5noon]));
  assert.deepEqual(pick({ kind: 'between', fromDay: '2026-11-07', toDay: '2026-11-05' }), ids([nov5early, nov5noon, nov7, nov7last]), 'picked backwards: the same range');
});

test('Plan, Industry, Town, Website, Stage, Starred, Source: each on its own', () => {
  const growth = lead({ planInterest: 'growth' });
  const none = lead({ planInterest: null });
  assert.deepEqual(ids(applyFilters([growth, none], f({ plans: ['growth'] }), NOW)), ids([growth]));
  assert.deepEqual(ids(applyFilters([growth, none], f({ plans: ['none'] }), NOW)), ids([none]));

  const roof = lead({ trades: [{ kind: 'vertical', id: 'roofing' }, { kind: 'custom', label: 'Gutters' }] });
  const legacy = lead({ trade: 'HVAC' });
  const typed = lead({ trades: [{ kind: 'custom', label: 'Fencing' }] });
  assert.deepEqual(ids(applyFilters([roof, legacy, typed], f({ verticals: ['roofing'] }), NOW)), ids([roof]));
  assert.deepEqual(ids(applyFilters([roof, legacy, typed], f({ verticals: ['hvac'] }), NOW)), ids([legacy]), 'the older single trade counts');
  // The filter reads a lead's verticals the way its card and preview do (lib/lead-preview.ts chipsFor).
  for (const l of [roof, legacy, typed, lead()]) {
    assert.deepEqual(leadVerticals(l), chipsFor(l).filter((t) => t.kind === 'vertical').map((t) => t.id));
  }

  const stCloud = lead({ mainTown: 'St. Cloud, FL', serviceTowns: ['Kissimmee, FL'] });
  const orlando = lead({ mainTown: 'Orlando, FL' });
  assert.deepEqual(leadTowns(stCloud), ['St. Cloud, FL', 'Kissimmee, FL']);
  assert.deepEqual(ids(applyFilters([stCloud, orlando], f({ towns: ['kissimmee, fl'] }), NOW)), ids([stCloud]), 'a service area counts; case aside');
  assert.deepEqual(ids(applyFilters([stCloud, orlando], f({ towns: ['St. Cloud, FL'] }), NOW)), ids([stCloud]), 'the main town counts');

  const site = lead({ websiteUrl: 'https://a.example' });
  const blank = lead({ websiteUrl: '  ' });
  const noField = lead();
  assert.deepEqual(ids(applyFilters([site, blank, noField], f({ website: 'yes' }), NOW)), ids([site]));
  assert.deepEqual(ids(applyFilters([site, blank, noField], f({ website: 'no' }), NOW)), ids([blank, noField]));
  for (const l of [site, blank, noField]) assert.equal(matchesFilters(l, f({ website: 'yes' }), NOW), hasWebsite(l), 'the card line\'s rule');

  const withEmail = lead({ email: 'sam@example.com' });
  const blankEmail = lead({ email: '  ' });
  const nullEmail = lead({ email: null });
  const noEmailField = lead();
  assert.deepEqual(ids(applyFilters([withEmail, blankEmail, nullEmail, noEmailField], f({ email: 'yes' }), NOW)), ids([withEmail]));
  assert.deepEqual(ids(applyFilters([withEmail, blankEmail, nullEmail, noEmailField], f({ email: 'no' }), NOW)), ids([blankEmail, nullEmail, noEmailField]), 'empty, null or whitespace-only is no email');
  for (const l of [withEmail, blankEmail, nullEmail, noEmailField]) assert.equal(matchesFilters(l, f({ email: 'yes' }), NOW), hasEmail(l), 'the email-presence rule');

  const stages = ['new', 'contacted', 'scheduled', 'client', 'lost'].map((stage) => lead({ stage }));
  assert.deepEqual(applyFilters(stages, f({ stages: ['new'] }), NOW).map((l) => l.stage), ['new']);
  assert.deepEqual(applyFilters(stages, f({ stages: ['contacted', 'scheduled'] }), NOW).map((l) => l.stage), ['contacted', 'scheduled']);

  const star = lead({ starred: true });
  assert.deepEqual(ids(applyFilters([star, lead({ starred: false }), lead()], f({ starred: true }), NOW)), ids([star]));

  const call = lead({ source: 'call' });
  const form = lead({ source: 'form' });
  const manual = lead({ source: 'manual' });
  assert.deepEqual(ids(applyFilters([call, form, manual], f({ sources: ['call'] }), NOW)), ids([call]));
  assert.deepEqual(ids(applyFilters([call, form, manual], f({ sources: ['website'] }), NOW)), ids([form]), 'Website is the site\'s interest form');
  assert.deepEqual(ids(applyFilters([call, form, manual], f({ sources: ['call', 'website'] }), NOW)), ids([call, form]), 'Call and Website leave out a hand-added lead');
});

test('Source: Added by hand is a third choice, for leads made in the console (Xander, 2026-11-18)', () => {
  // Every real lead was hand-added, so Call or Website alone hid them all.
  assert.deepEqual(SOURCE_FILTERS, ['call', 'website', 'manual']);
  assert.equal(sourceLabel('manual'), 'Added by hand');
  assert.equal(sourceLabel('manual'), LEAD_SOURCE_LABEL.manual, 'the card\'s own words, not new ones');
  const call = lead({ source: 'call' });
  const form = lead({ source: 'form' });
  const manual = lead({ source: 'manual', planInterest: 'growth' });
  const manualStarter = lead({ source: 'manual', planInterest: 'starter' });
  const all = [call, form, manual, manualStarter];
  const run = (x) => ids(applyFilters(all, f(x), NOW));
  assert.deepEqual(run({ sources: ['manual'] }), ids([manual, manualStarter]));
  assert.deepEqual(run({ sources: ['call', 'manual'] }), ids([call, manual, manualStarter]), 'any of the chosen sources');
  assert.deepEqual(run({ sources: ['call', 'website', 'manual'] }), ids(all), 'all three: every lead');
  // It stacks like the others.
  assert.deepEqual(run({ sources: ['manual'], plans: ['growth'] }), ids([manual]));
  // A chip of its own, and the URL.
  const filters = f({ sources: ['manual'] });
  assert.deepEqual(filterChips(filters, () => ''), [{ id: 'source:manual', label: 'Source: Added by hand' }]);
  assert.deepEqual(withoutChip(filters, 'source:manual').sources, []);
  const q = filtersToQuery('grid', f({ sources: ['call', 'manual'] }));
  assert.deepEqual(q.getAll('source'), ['call', 'manual']);
  assert.deepEqual(parseFilters(q).filters.sources, ['call', 'manual']);
  // The bar's Source menu lists every choice there is.
  assert.match(readFileSync(new URL('../src/components/leads/LeadFiltersBar.tsx', import.meta.url), 'utf8'), /\{SOURCE_FILTERS\.map\(\(s\) => <Choice key=\{s\}/);
});

test('Email: a three-state filter (All / Has email / No email), like Website', () => {
  const withEmail = lead({ email: 'sam@example.com' });
  const noEmail = lead({ email: '' });
  const all = [withEmail, noEmail];
  assert.deepEqual(ids(applyFilters(all, f({ email: 'yes' }), NOW)), ids([withEmail]));
  assert.deepEqual(ids(applyFilters(all, f({ email: 'no' }), NOW)), ids([noEmail]));
  // All: no choice ticked = the whole list, unchanged.
  assert.equal(isFiltered(f({ email: null })), false);
  assert.equal(applyFilters(all, f({ email: null }), NOW), all);
  // It stacks like the others (AND across kinds).
  const growthWithEmail = lead({ email: 'a@b.com', planInterest: 'growth' });
  const growthNoEmail = lead({ planInterest: 'growth' });
  assert.deepEqual(ids(applyFilters([growthWithEmail, growthNoEmail, withEmail], f({ email: 'yes', plans: ['growth'] }), NOW)), ids([growthWithEmail]));
  // A chip of its own, removable; the chip reads the choice, not "Email: yes".
  assert.deepEqual(filterChips(f({ email: 'yes' }), () => ''), [{ id: 'email', label: 'Has email' }]);
  assert.deepEqual(filterChips(f({ email: 'no' }), () => ''), [{ id: 'email', label: 'No email' }]);
  assert.equal(withoutChip(f({ email: 'yes' }), 'email').email, null);
  // The URL round trip, and a bad value is dropped not guessed.
  const q = filtersToQuery('grid', f({ email: 'no' }));
  assert.equal(q.get('email'), 'no');
  assert.equal(parseFilters(q).filters.email, 'no');
  assert.equal(parseFilters(new URLSearchParams('email=maybe')).filters.email, null);
  // The bar has an Email menu with both choices.
  const bar = readFileSync(new URL('../src/components/leads/LeadFiltersBar.tsx', import.meta.url), 'utf8');
  assert.match(bar, /<Menu id="email" label=\{FILTER_UI\.email\}/);
  assert.match(bar, /FILTER_UI\.hasEmail/);
  assert.match(bar, /FILTER_UI\.noEmail/);
});

test('the filters stack: every kind must match, any value within one kind', () => {
  const a = lead({ planInterest: 'growth', starred: true, source: 'call', stage: 'new', receivedAt: NOW - 2 * HOUR, websiteUrl: 'https://a.example' });
  const b = lead({ planInterest: 'growth', starred: false, source: 'call', stage: 'new', receivedAt: NOW - 2 * HOUR });
  const c = lead({ planInterest: 'starter', starred: true, source: 'form', stage: 'contacted', receivedAt: NOW - 3 * DAY });
  const d = lead({ planInterest: 'enterprise', starred: true, source: 'call', stage: 'scheduled', receivedAt: NOW - 2 * HOUR });
  const all = [a, b, c, d];
  const run = (x) => ids(applyFilters(all, f(x), NOW));
  assert.deepEqual(run({ plans: ['growth'] }), ids([a, b]));
  assert.deepEqual(run({ plans: ['growth'], starred: true }), ids([a]));
  assert.deepEqual(run({ plans: ['growth', 'enterprise'], starred: true }), ids([a, d]));
  assert.deepEqual(run({ plans: ['growth', 'enterprise'], starred: true, stages: ['scheduled'] }), ids([d]));
  assert.deepEqual(run({ starred: true, added: { kind: 'within', amount: 24, unit: 'h' } }), ids([a, d]));
  assert.deepEqual(run({ starred: true, added: { kind: 'within', amount: 24, unit: 'h' }, website: 'no' }), ids([d]));
  assert.deepEqual(run({ sources: ['website'], plans: ['growth'] }), []);
});

test('the URL holds the view and every filter, and reads back the same', () => {
  const filters = f({
    added: { kind: 'between', fromDay: '2026-11-01', fromTime: '08:30', toDay: '2026-11-18' },
    plans: ['growth', 'none'], verticals: ['roofing'], towns: ['St. Cloud, FL', 'Kissimmee, FL'], website: 'no', email: 'yes',
    stages: ['new', 'scheduled'], starred: true, sources: ['call'],
  });
  const q = filtersToQuery('grid', filters, new URLSearchParams('open=abc'));
  assert.equal(q.get('open'), 'abc', 'other parameters kept');
  assert.equal(q.get('view'), 'grid');
  assert.equal(q.get('added'), '2026-11-01T08:30..2026-11-18');
  assert.deepEqual(q.getAll('town'), ['St. Cloud, FL', 'Kissimmee, FL'], 'a town with a comma stays one value');
  const back = parseFilters(new URLSearchParams(q.toString()));
  assert.equal(back.view, 'grid');
  assert.deepEqual(back.filters, filters);
  // Kanban is the default: not written. No filters: no parameters.
  assert.equal(filtersToQuery('kanban', NO_FILTERS).toString(), '');
  // Unknown or malformed values are dropped, never guessed.
  const junk = parseFilters(new URLSearchParams('view=list&plan=gold&industry=dentist&stage=client&source=email&website=maybe&email=maybe&added=yesterday&starred=yes'));
  assert.deepEqual(junk, { view: null, filters: NO_FILTERS });
  for (const bad of ['0h', '5y', '2026-13-01', '2026-11-01T25:00', '2026-11-01..2026-11-02..2026-11-03']) assert.equal(parseAdded(bad), null, bad);
  assert.deepEqual(parseAdded('7d'), { kind: 'within', amount: 7, unit: 'd' });
  assert.deepEqual(parseAdded('2026-11-05'), { kind: 'between', fromDay: '2026-11-05', toDay: '2026-11-05' });
  assert.equal(addedToParam({ kind: 'between', fromDay: '2026-11-05', toDay: '2026-11-05' }), '2026-11-05');
});

test('the view: the URL\'s, then this viewer\'s last one, then Kanban', () => {
  assert.equal(initialView('grid', 'kanban'), 'grid');
  assert.equal(initialView(null, 'grid'), 'grid');
  assert.equal(initialView(null, null), 'kanban');
  assert.equal(initialView(null, 'cards'), 'kanban');
});

test('one removable chip per choice; removing one keeps the rest; Clear keeps nothing', () => {
  const filters = f({ added: { kind: 'within', amount: 24, unit: 'h' }, plans: ['growth', 'none'], towns: ['St. Cloud, FL'], website: 'yes', email: 'no', stages: ['new'], starred: true, sources: ['call'], verticals: ['hvac'] });
  const stageLabel = (s) => ({ new: 'New', contacted: 'Contacted', scheduled: 'Scheduled' })[s];
  const chips = filterChips(filters, stageLabel);
  assert.deepEqual(chips.map((c) => c.label), [
    'Added: Last 24 hours', 'Plan: Growth', 'Plan: No plan', 'Industry: HVAC', 'Town or area: St. Cloud, FL',
    'Website', 'No email', 'Stage: New', 'Starred', 'Source: Call',
  ]);
  assert.deepEqual(withoutChip(filters, 'plan:growth').plans, ['none']);
  assert.deepEqual(withoutChip(filters, 'town:St. Cloud, FL').towns, []);
  assert.equal(withoutChip(filters, 'added').added, null);
  assert.equal(withoutChip(filters, 'starred').starred, false);
  for (const c of chips) assert.equal(filterChips(withoutChip(filters, c.id), stageLabel).length, chips.length - 1, c.id);
  assert.deepEqual(toggled(['a'], 'b'), ['a', 'b']);
  assert.deepEqual(toggled(['a', 'b'], 'a'), ['b']);
  assert.equal(addedLabel({ kind: 'within', amount: 90, unit: 'm' }), 'Last 90 minutes');
  assert.equal(addedLabel({ kind: 'within', amount: 1, unit: 'd' }), 'Last 1 day');
  assert.equal(addedLabel({ kind: 'between', fromDay: '2026-11-05', toDay: '2026-11-05' }), 'On Nov 5, 2026');
  assert.equal(addedLabel({ kind: 'between', fromDay: '2026-11-05', toDay: '2026-11-07', toTime: '17:00' }), 'Nov 5, 2026 to Nov 7, 2026, 17:00');
});

test('the menus offer the industries and towns the board has, plus any already chosen', () => {
  const leads = [
    lead({ trades: [{ kind: 'vertical', id: 'roofing' }], mainTown: 'St. Cloud, FL', serviceTowns: ['Kissimmee, FL'] }),
    lead({ trade: 'hvac', mainTown: 'kissimmee, fl' }),
  ];
  const o = filterOptions(leads, f({ towns: ['Orlando, FL'] }));
  assert.deepEqual(o.verticals, ['hvac', 'roofing'], 'in the template order');
  assert.deepEqual(o.towns, ['Kissimmee, FL', 'Orlando, FL', 'St. Cloud, FL'], 'one per town, case aside');
});

test('the words are as listed, with no dashes', () => {
  const words = Object.values(FILTER_UI).flatMap((v) => (typeof v === 'function' ? [v('X', 'Y')] : typeof v === 'string' ? [v] : Object.values(v)));
  assert.deepEqual(words.filter((s) => /[–—]/.test(String(s))), []);
  assert.equal(FILTER_UI.count(12, 40), '12 of 40 leads');
  assert.equal(FILTER_UI.count(40, 40), '40 leads');
  assert.equal(FILTER_UI.count(1, 1), '1 lead');
  assert.equal(FILTER_UI.clear, 'Clear filters');
});
