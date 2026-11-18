// The town facts drawer on the intake's Area & profiles step (2026-11-18).
//
// Today's towns list says how far each town is from a page of its own ("1 of 3 facts for its own
// page") with no way to add the facts. Clicking a town now opens a small wizard over the Town notes
// card: one step per kind of fact the schema's gate counts (a tagged job photo, a tagged review, a
// sourced town note), with the town's progress ("2 of 3 facts", "1 of 2 kinds"). Every save goes
// through the wizard's setField, at the paths the other steps write, so the draft, its site
// fingerprint and the export see one edit layer. Nothing here writes site.ts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { AREA_FACTS_MIN, AREA_KINDS_MIN, qualifiesForAreaPage } from '@jdd/schema';

import {
  townProgress, townPhotos, townReviews, tagPhoto, tagReview, addTownReview, addNoteForTown, TOWN_FACTS_TEXT,
} from '../src/lib/townFacts.ts';
import { townPageRows } from '../src/lib/intake-towns.ts';
import { EMPTY_DRAFT } from '../src/lib/review-draft.ts';
import { effectiveContent } from '../src/lib/effectiveContent.ts';
import { siteFingerprint, draftLagsSite, exportDriftRefusal } from '../src/lib/siteDrift.ts';
import { TownFactsView } from '../src/components/wizard/intake/TownFactsDrawer.tsx';
import { TownPagesList } from '../src/components/wizard/intake/AreaStep.tsx';

globalThis.React = React;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');

const img = (n) => ({ url: `/img/${n}`, alt: n });
const job = (n, town) => ({ t: `Job ${n}`, loc: '', yr: null, scope: '', size: '', caption: `Job ${n}`, image: img(n), ...(town ? { town } : {}) });
const review = (q, a, town) => ({ q, a, r: '', company: null, stars: 5, source: 'client', ...(town ? { town } : {}) });

// Winter Park is the main city (the address). Maitland has 3 facts of 2 kinds; Oviedo 2 facts of
// one kind; Casselberry nothing yet.
const base = () => ({
  brand: { address: '12 Main St, Winter Park, FL 32789' },
  extensions: {
    serviceArea: ['Winter Park', 'Maitland', 'Oviedo', 'Casselberry'],
    townNotes: [{ town: 'Maitland', text: 'Lake homes sit on raised slabs.', sourceUrl: 'https://itsmymaitland.com/floodplain' }],
  },
  work: { projects: [job('a', 'Maitland'), job('b', 'Maitland'), job('c', 'Oviedo'), job('d', 'Oviedo'), job('e'), { ...job('f'), image: null }] },
  testimonials: { items: [review('Spotless inside and out.', 'Dana'), review('Came to the office lot.', 'Lee', 'Winter Park')] },
});

// ── A tiny element walker: expands hook-free components and finds buttons to press ──
function expand(node) {
  if (Array.isArray(node)) return node.flatMap(expand);
  if (!node || typeof node !== 'object' || !('type' in node)) return [];
  if (typeof node.type === 'function') return expand(node.type(node.props));
  const kids = [].concat(node.props?.children ?? []);
  return [node, ...kids.flatMap(expand)];
}
const textOf = (node) => {
  if (node == null || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (typeof node.type === 'function') return textOf(node.type(node.props));
  return textOf(node.props?.children);
};
const find = (tree, pred) => expand(tree).filter((n) => n.type === 'button' && pred(n.props));

function view(content, over = {}) {
  const calls = [];
  const state = { step: 'job', review: { ...EMPTY_DRAFT, town: 'Oviedo' }, note: { text: '', sourceUrl: '' }, closed: 0 };
  const props = {
    content, town: 'Oviedo',
    setField: (p, v) => calls.push([p, v]),
    onClose: () => { state.closed += 1; },
    step: state.step, onStep: (s) => { state.step = s; },
    review: state.review, onReview: (d) => { state.review = d; },
    note: state.note, onNote: (n) => { state.note = n; },
    ...over,
  };
  return { tree: TownFactsView(props), calls, state, props };
}

// ── Progress count ──

test('progress: each town\'s count and kinds, as "2 of 3 facts" and "1 of 2 kinds"', () => {
  const c = base();
  assert.equal(AREA_FACTS_MIN, 3);
  assert.equal(AREA_KINDS_MIN, 2);
  const oviedo = townProgress(c, ' oviedo ');
  assert.equal(oviedo.town, 'Oviedo', 'the client\'s own spelling');
  assert.deepEqual([oviedo.facts, oviedo.jobs, oviedo.reviews, oviedo.notes], [2, 2, 0, 0]);
  assert.equal(oviedo.factsText, '2 of 3 facts');
  assert.equal(oviedo.kindsText, '1 of 2 kinds');
  assert.equal(townProgress(c, 'Casselberry').factsText, '0 of 3 facts');
  assert.equal(townProgress(c, 'Maitland').factsText, '3 of 3 facts');
  assert.equal(townProgress(c, 'Maitland').kindsText, '2 of 2 kinds');
  assert.equal(townProgress(c, 'Atlantis'), null, 'a town the client does not cover has no drawer');

  // The drawer's header shows them, with the Town pages row's own approved label.
  const html = renderToStaticMarkup(React.createElement(TownFactsView, view(c).props));
  assert.match(html, /data-town-progress-facts="true">2 of 3 facts</);
  assert.match(html, /data-town-progress-kinds="true">1 of 2 kinds</);
  // Short of facts, the count says it; the row's words show when they add to it.
  assert.doesNotMatch(html, /data-town-status=/);
  const maitland = renderToStaticMarkup(React.createElement(TownFactsView, { ...view(c).props, town: 'Maitland' }));
  assert.match(maitland, /data-town-progress-facts="true">3 of 3 facts</);
  assert.match(maitland, /data-town-status="own">Own page</);
  const oneKind = { ...c, work: { projects: [job(1, 'Oviedo'), job(2, 'Oviedo'), job(3, 'Oviedo')] } };
  assert.match(renderToStaticMarkup(React.createElement(TownFactsView, view(oneKind).props)), /data-town-status="kind">Needs a second kind of fact</);
  // Each step names its kind and how many this town has.
  assert.match(html, /data-town-step="job"[^>]*aria-current="step"/);
  const steps = find(view(c).tree, (p) => p['data-town-step']).map((b) => [b.props['data-town-step'], textOf(b.props.children)]);
  assert.deepEqual(steps, [['job', '1Job photos2'], ['review', '2Reviews0'], ['note', '3Town notes0']]);
});

// ── Qualifying threshold ──

test('qualifying: 3 facts of 2 kinds, never the main city, exactly the schema\'s gate', () => {
  const at = (projects, items, notes) => {
    const c = base();
    c.work.projects = projects;
    c.testimonials.items = items;
    c.extensions.townNotes = notes;
    return c;
  };
  const note = (town) => ({ town, text: 'A sourced fact.', sourceUrl: 'https://example.gov/x' });
  const cases = [
    { name: '3 jobs, one kind', c: at([job(1, 'Oviedo'), job(2, 'Oviedo'), job(3, 'Oviedo')], [], []), town: 'Oviedo', ok: false, status: 'kind' },
    { name: '2 facts of 2 kinds', c: at([job(1, 'Oviedo')], [review('Great.', 'Ann', 'Oviedo')], []), town: 'Oviedo', ok: false, status: 'short' },
    { name: '3 facts of 2 kinds', c: at([job(1, 'Oviedo'), job(2, 'Oviedo')], [review('Great.', 'Ann', 'Oviedo')], []), town: 'Oviedo', ok: true, status: 'own' },
    { name: '3 facts of 3 kinds', c: at([job(1, 'Oviedo')], [review('Great.', 'Ann', 'Oviedo')], [note('Oviedo')]), town: 'Oviedo', ok: true, status: 'own' },
    { name: 'a note without a source does not count', c: at([job(1, 'Oviedo'), job(2, 'Oviedo')], [], [{ ...note('Oviedo'), sourceUrl: '' }]), town: 'Oviedo', ok: false, status: 'short' },
    { name: 'a photo without an image does not count', c: at([job(1, 'Oviedo'), { ...job(2, 'Oviedo'), image: null }], [review('Great.', 'Ann', 'Oviedo')], []), town: 'Oviedo', ok: false, status: 'short' },
    { name: 'the main city never', c: at([job(1, 'Winter Park'), job(2, 'Winter Park')], [review('Great.', 'Ann', 'Winter Park')], [note('Winter Park')]), town: 'Winter Park', ok: false, status: 'main' },
  ];
  for (const k of cases) {
    const p = townProgress(k.c, k.town);
    assert.equal(p.qualifies, k.ok, k.name);
    assert.equal(p.qualifies, qualifiesForAreaPage(k.c, k.town), `${k.name}: the schema's own answer`);
    assert.equal(p.status, k.status, k.name);
  }
});

test('qualifying: the drawer\'s own save crosses the threshold, and the row says Own page', () => {
  // Oviedo: 2 jobs. Tagging Dana's review to it makes 3 facts of 2 kinds.
  const c = base();
  const { tree, calls } = view(c, { step: 'review' });
  const [dana] = find(tree, (p) => p['aria-pressed'] === false && textOf(p.children) === 'In Oviedo');
  dana.props.onClick();
  assert.deepEqual(calls.map(([p]) => p), ['testimonials.items']);
  const after = { ...c, testimonials: { ...c.testimonials, items: calls[0][1] } };
  assert.equal(townProgress(after, 'Oviedo').qualifies, true);
  assert.equal(townPageRows(after).find((r) => r.town === 'Oviedo').label, 'Own page');
});

// ── Open ──

test('open: every town but the main city opens its drawer; the drawer is that town\'s', () => {
  const c = base();
  const opened = [];
  const list = TownPagesList({ rows: townPageRows(c), open: 'Maitland', onOpen: (t) => opened.push(t) });
  const rows = find(list, (p) => p['data-town-row']);
  assert.deepEqual(rows.map((b) => b.props['data-town-row']), ['Maitland', 'Oviedo', 'Casselberry'], 'the main city has no drawer: its page is the home page');
  assert.deepEqual(rows.map((b) => b.props['aria-expanded']), [true, false, false]);
  rows[1].props.onClick();
  assert.deepEqual(opened, ['Oviedo']);
  assert.match(textOf(list), /Winter ParkMain city: the home page/);

  const html = renderToStaticMarkup(React.createElement(TownFactsView, view(c).props));
  assert.match(html, /^<aside data-town-facts="Oviedo" aria-label="Town facts: Oviedo"/);
  assert.match(html, /absolute inset-0 z-20/, 'it covers the panel it opens over');

  // Next walks the steps; the last is Done, which closes, as does the close button.
  const v = view(c);
  find(v.tree, (p) => p['data-town-next'])[0].props.onClick();
  assert.equal(v.state.step, 'review');
  const last = view(c, { step: 'note' });
  assert.equal(find(last.tree, (p) => p['data-town-next']).length, 0);
  find(last.tree, (p) => p['data-town-done'])[0].props.onClick();
  find(last.tree, (p) => p['data-town-facts-close'])[0].props.onClick();
  assert.equal(last.state.closed, 2);
});

test('open: the Area step opens the drawer from the list, over the Town notes card', () => {
  const s = read('src/components/wizard/intake/AreaStep.tsx');
  assert.match(s, /<TownPagesList rows=\{rows\} open=\{drawerTown\} onOpen=\{\(t\) => setOpenTown\(/);
  // The drawer sits in the Town notes card's own column, after the card, so it lies over it.
  const col = s.slice(s.indexOf('data-town-notes-column'));
  assert.ok(col.indexOf('title="Town notes"') < col.indexOf('<TownFactsDrawer'), 'after the card');
  // ...and before the column closes: the Town notes card's </Card>, the drawer, the column's </div>,
  // then the Profiles card. Outside the column it would be a grid cell of its own.
  assert.match(col, /<\/Card>\s*\{drawerTown && \(\s*<TownFactsDrawer [^\n]*\/>\s*\)\}\s*<\/div>\s*<Card\s+title="Profiles"/);
  assert.match(s, /<div className=\{`relative flex min-h-0 flex-col [^`]*`\} data-town-notes-column>\s*<Card\s+title="Town notes"/);
  assert.match(s, /<TownFactsDrawer key=\{drawerTown\} content=\{content\} town=\{drawerTown\} setField=\{setField\}/);
  // A town removed from the service area, or the main city, closes it.
  assert.match(s, /rows\.some\(\(r\) => r\.town === openTown && r\.status !== 'main'\)/);
});

// ── Save ──

test('save: tagging a photo writes the whole work.projects list once, in the client\'s spelling', () => {
  const c = base();
  // Untagged first among the rest; tagged-here first overall; the imageless photo is not listed.
  assert.deepEqual(townPhotos(c, 'Oviedo').map((x) => [x.index, x.here, x.tagged]), [
    [2, true, 'Oviedo'], [3, true, 'Oviedo'], [0, false, 'Maitland'], [1, false, 'Maitland'], [4, false, ''],
  ]);
  const { tree, calls } = view(c);
  const toggles = find(tree, (p) => 'aria-pressed' in p && textOf(p.children) === 'In Oviedo');
  assert.deepEqual(toggles.map((b) => b.props['aria-pressed']), [true, true, false, false, false]);
  toggles[4].props.onClick(); // the untagged photo
  toggles[0].props.onClick(); // untag one of Oviedo's own
  assert.deepEqual(calls.map(([p]) => p), ['work.projects', 'work.projects']);
  assert.equal(calls[0][1][4].town, 'Oviedo');
  assert.equal(calls[0][1][4].loc, 'Oviedo', 'the display line follows the town, as the Services step sets it');
  assert.equal(calls[0][1].length, 6, 'the whole list, nothing dropped');
  assert.ok(!('town' in calls[1][1][2]), 'untagged');
  // A photo tagged elsewhere moves: one town per photo.
  assert.equal(tagPhoto(c, 0, 'Oviedo', true)[0].town, 'Oviedo');
  assert.equal(tagPhoto(c, 2, 'Oviedo', true), null, 'already there: nothing to write');
  assert.equal(tagPhoto(c, 5, 'Oviedo', true), null, 'no image: never a fact');
});

test('save: tagging and adding reviews writes testimonials.items; an incomplete review writes nothing', () => {
  const c = base();
  assert.deepEqual(townReviews(c, 'Oviedo').map((x) => [x.index, x.tagged]), [[0, ''], [1, 'Winter Park']]);
  assert.equal(tagReview(c, 1, 'Oviedo', true)[1].town, 'Oviedo');
  assert.ok(!('town' in tagReview(c, 1, 'Winter Park', false)[1]));

  // Incomplete: no write, and the button is disabled.
  const half = { ...EMPTY_DRAFT, source: 'client', q: 'Spotless.', a: '' };
  assert.equal(addTownReview(c, half, 'Oviedo'), null);
  const v1 = view(c, { step: 'review', review: half });
  const add1 = find(v1.tree, (p) => p['data-town-add-review'])[0];
  assert.equal(add1.props.disabled, true);
  assert.match(textOf(v1.tree), /To save, it needs: name, the word-for-word tick\./);

  // Complete (text, name, source, the word-for-word tick): one write, tagged to this town.
  const full = { ...EMPTY_DRAFT, source: 'client', q: 'Spotless, and on time.', a: 'Sam R.', stars: 5, verbatim: true, town: 'Casselberry' };
  const v2 = view(c, { step: 'review', review: full });
  find(v2.tree, (p) => p['data-town-add-review'])[0].props.onClick();
  assert.equal(v2.calls.length, 1);
  const [p, items] = v2.calls[0];
  assert.equal(p, 'testimonials.items');
  assert.equal(items.length, 3);
  assert.deepEqual(items[2], { q: 'Spotless, and on time.', a: 'Sam R.', r: '', company: null, stars: 5, source: 'client', town: 'Oviedo' });
  assert.equal(v2.state.review.q, '', 'the form clears for the next one');
  // A Google review needs its link, as on the Reviews step.
  assert.equal(addTownReview(c, { ...full, source: 'google' }, 'Oviedo'), null);
});

test('save: a town note needs words and an http(s) source; it writes extensions.townNotes', () => {
  const c = base();
  assert.equal(addNoteForTown(c, 'Oviedo', 'Seminole County permits.', 'seminolecountyfl.gov'), null);
  const v1 = view(c, { step: 'note', note: { text: 'Seminole County permits.', sourceUrl: 'seminolecountyfl.gov' } });
  assert.equal(find(v1.tree, (p) => p['data-town-add-note'])[0].props.disabled, true);

  const v2 = view(c, { step: 'note', note: { text: ' Seminole County permits. ', sourceUrl: 'https://seminolecountyfl.gov/permits' } });
  find(v2.tree, (p) => p['data-town-add-note'])[0].props.onClick();
  assert.deepEqual(v2.calls, [['extensions.townNotes', [
    { town: 'Maitland', text: 'Lake homes sit on raised slabs.', sourceUrl: 'https://itsmymaitland.com/floodplain' },
    { town: 'Oviedo', text: 'Seminole County permits.', sourceUrl: 'https://seminolecountyfl.gov/permits' },
  ]]]);
  assert.deepEqual(v2.state.note, { text: '', sourceUrl: '' });

  // The drawer lists only this town's notes, and removing one writes the rest (null when none).
  const m = view(c, { town: 'Maitland', step: 'note' });
  const remove = find(m.tree, (p) => p['aria-label'] === 'Remove note');
  assert.equal(remove.length, 1);
  remove[0].props.onClick();
  assert.deepEqual(m.calls, [['extensions.townNotes', null]]);
});

test('save: the edit layer carries the facts to the export, and the draft stays in step with site.ts', () => {
  // site.ts as imported; the drawer's writes become edits, exactly as setField stores them.
  const seed = base();
  const edits = {};
  const setField = (p, v) => { edits[p] = v; };
  let content = effectiveContent('car-detailing', seed, null, edits);
  const press = (step, pred) => {
    const v = view(content, { step, setField });
    find(v.tree, pred)[0].props.onClick();
    content = effectiveContent('car-detailing', seed, null, edits);
  };
  press('review', (p) => p['aria-pressed'] === false && textOf(p.children) === 'In Oviedo');
  assert.equal(townProgress(content, 'Oviedo').qualifies, true, 'the merge the preview and the export use sees it');
  assert.deepEqual(Object.keys(edits), ['testimonials.items']);
  // The draft's site fingerprint is the seed's: an edit is not a site.ts change, so no drift
  // banner, and the export is not refused.
  const bundle = { imported: seed, edits, siteFingerprint: siteFingerprint(seed) };
  assert.equal(draftLagsSite(bundle, seed), false);
  assert.equal(exportDriftRefusal(bundle.siteFingerprint, seed, 'x'), null);
});

test('save: the drawer writes only through setField, at the three fact paths, never site.ts', () => {
  const drawer = read('src/components/wizard/intake/TownFactsDrawer.tsx');
  const lib = read('src/lib/townFacts.ts');
  const paths = [...drawer.matchAll(/setField\('([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(paths)].sort(), ['extensions.townNotes', 'testimonials.items', 'work.projects']);
  for (const [name, s] of [['drawer', drawer], ['lib', lib]]) {
    assert.doesNotMatch(s, /\bfetch\(|node:fs|from 'fs'|writeFile|save-draft|api\/build/, `${name}: no route or file write of its own`);
  }
});

test('the kinds are the schema\'s three, and the strings are the ones listed in the PR', () => {
  assert.deepEqual(Object.keys(TOWN_FACTS_TEXT.steps), ['job', 'review', 'note']);
  assert.deepEqual(Object.values(TOWN_FACTS_TEXT.steps), ['Job photos', 'Reviews', 'Town notes']);
  assert.equal(TOWN_FACTS_TEXT.rule, 'A town page needs 3 facts of at least 2 kinds, all tagged to the town.');
  assert.equal(TOWN_FACTS_TEXT.tagHere('Oviedo'), 'In Oviedo');
  assert.equal(TOWN_FACTS_TEXT.taggedElsewhere('Maitland'), 'Tagged to Maitland');
});
