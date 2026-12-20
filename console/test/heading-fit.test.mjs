// A short word never sits alone on a heading line (lib/fitHeading.tsx, 2026-12-10).
//
// The bug that shipped: Roofing Standard's hero set _e2e_test_growth's "AC repair and installation
// in Orlando" as AC repair / and / installation / in Orlando. Its column beside the form (664px at
// 1440 wide) held "AC repair" but not "AC repair and", and its max-w-[12ch], tuned to "Expert
// Roofing, Done Right", did the same elsewhere; 45 headings across the templates had a cap like
// it. <Fit> joins every short word to a neighbour with a no-break space, widens a design cap to
// the longest joined group, and shrinks the font, after drawing, only when a group overflows.
//
// Checked in a browser too (not in this suite): every template's pages, with their own copy and
// with long copy, in the template's own font, at 375, 768, 1024 and 1440 wide. 664 headings: no
// short word alone, none overflowing, four shrunk by 3 to 10 percent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { headingFit, joinPlan, textOf, GROUP_MAX, MIN_SCALE } from '../src/lib/fitHeading.tsx';
import { presetFor, VERTICALS } from '../src/lib/verticals.ts';

globalThis.React = React;
// The Studio's EditProvider, loaded the way the catalog loads '@/lib/editable' under tsx.
const { EditProvider } = createRequire(import.meta.url)('../src/lib/editable.tsx');
const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = path.join(CONSOLE, 'src/components/catalog');
const catalogFiles = () => readdirSync(CATALOG).flatMap((d) =>
  readdirSync(path.join(CATALOG, d)).filter((f) => f.endsWith('.tsx')).map((f) => path.join(d, f)));
const src = (rel) => readFileSync(path.join(CATALOG, rel), 'utf8');
const NBSP = '\u00A0';

const E2E = 'AC repair and installation in Orlando';
/** Headlines with short words in awkward places: the real one that shipped, and more like it. */
const HARD = [
  E2E,
  'Get your AC fixed in Orlando, with the price up front',
  'Roof replacement and storm damage repair',
  'Drain cleaning, water heaters and repiping',
  'Gutters & downspouts in the Tampa Bay area',
  'Professional interior and exterior detailing',
];
const isShort = (w) => w.replace(/[^\p{L}\p{N}&]/gu, '').length <= 3;

/** The <Fit> span a rendered heading carries: its max-width (ch) and the text inside it. */
function fitOf(html) {
  const m = /<span data-fit="" style="([^"]*)">([\s\S]*?)<\/span><\/h1>/.exec(html);
  if (!m) return null;
  const ch = /max-width:([\d.]+)ch/.exec(m[1]);
  return { style: m[1], ch: ch ? Number(ch[1]) : null, text: m[2].replace(/<[^>]+>/g, '').replace(/&amp;/g, '&') };
}
/** The groups a rendered heading can't break inside: split at ordinary spaces only. */
const groupsOf = (text) => text.split(/ +/).filter(Boolean);

// ── the helper ───────────────────────────────────────────────────────────────

test('joinPlan: the E2E headline keeps "and" and "in" with a neighbour', () => {
  assert.deepEqual(joinPlan(E2E).groups, ['AC repair and', 'installation', 'in Orlando']);
});

test('joinPlan: each short word joins the shorter neighbour; long words stay free', () => {
  assert.deepEqual(joinPlan('Get your AC fixed in Orlando, with the price up front').groups,
    ['Get your', 'AC fixed', 'in Orlando,', 'with the', 'price', 'up front']);
  assert.deepEqual(joinPlan('Gutters & downspouts').groups, ['Gutters &', 'downspouts']);
  assert.deepEqual(joinPlan('Frequently Asked Questions').groups, ['Frequently', 'Asked', 'Questions']);
  assert.deepEqual(joinPlan('Expert Roofing, Done Right').groups, ['Expert', 'Roofing,', 'Done', 'Right'], 'nothing to join');
});

test(`joinPlan never makes a group longer than ${GROUP_MAX} characters`, () => {
  for (const t of [...HARD, 'Supercalifragilistic and expialidocious', 'a b c d e f g h i j k l m n o p']) {
    for (const g of joinPlan(t).groups) assert.ok(g.length <= GROUP_MAX || !g.includes(' '), `"${g}" in "${t}"`);
  }
});

test('headingFit: a design cap widens to the longest group, and only when it must', () => {
  assert.equal(headingFit(E2E, { ch: 12 }).maxWidth, '14ch', '"AC repair and" plus a space');
  assert.equal(headingFit('Roofs done right', { ch: 12 }).maxWidth, '12ch');
  assert.equal(headingFit('Roofs done right').maxWidth, undefined, 'no cap given, none added');
  assert.equal(headingFit(E2E).textWrap, 'balance');
  assert.ok(MIN_SCALE >= 0.6 && MIN_SCALE < 1);
});

test('textOf reads a heading the way it renders: fields, joining words, and a component\'s text', () => {
  const Headline = () => null;
  const node = React.createElement(React.Fragment, null,
    React.createElement('span', null, 'AC repair'), ' ', 'in', ' ',
    React.createElement('span', { className: 'text-accent' }, 'Orlando'));
  assert.equal(textOf(node), 'AC repair in Orlando');
  assert.equal(textOf(React.createElement(Headline, { text: E2E, emphasis: 'in Orlando' })), E2E);
});

test('fitHeading is byte-identical in the template, which every export copies', () => {
  const a = readFileSync(path.join(CONSOLE, 'src/lib/fitHeading.tsx'));
  const b = readFileSync(path.join(CONSOLE, '../template/src/lib/fitHeading.tsx'));
  assert.ok(a.equals(b), 'console/src/lib/fitHeading.tsx and template/src/lib/fitHeading.tsx differ');
});

// ── the rule, across the catalog ─────────────────────────────────────────────

test('no catalog heading carries its own ch width cap (pass it to <Fit ch> instead)', () => {
  const bad = [];
  for (const f of catalogFiles()) {
    for (const m of src(f).matchAll(/<h[1-3]\b[^>]*>/g)) {
      if (/max-w-\[\d+(?:\.\d+)?ch\]/.test(m[0])) bad.push(`${f}: ${m[0].slice(0, 90)}…`);
    }
  }
  assert.deepEqual(bad, []);
});

test('every h1 in the catalog wraps its words in exactly one <Fit>', () => {
  const bad = [];
  for (const f of catalogFiles()) {
    for (const m of src(f).matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)) {
      const n = (m[1].match(/<Fit[\s>]/g) ?? []).length;
      if (n !== 1) bad.push(`${f}: ${n} <Fit>`);
    }
  }
  const town = readFileSync(path.join(CONSOLE, 'src/lib/TownPage.tsx'), 'utf8');
  assert.match(town, /<h1 className=\{look\.h1\.replace\(CH_CAP, ''\)[^>]*><Fit ch=\{headingCap\(look\.h1\)\}>/, 'the town headers\' shared h1');
  assert.deepEqual(bad, []);
});

test('every component that uses <Fit> imports it and lists it in sharedDeps', () => {
  const bad = [];
  for (const f of catalogFiles()) {
    const s = src(f);
    if (!/<Fit[\s>]/.test(s)) continue;
    if (!s.includes("import { Fit } from '@/lib/fitHeading';")) bad.push(`${f}: no import`);
    if (!/sharedDeps: \[[^\]]*'@\/lib\/fitHeading'/.test(s)) bad.push(`${f}: not in sharedDeps`);
  }
  assert.deepEqual(bad, []);
});

// ── what the templates actually render ───────────────────────────────────────

const HEROES = [
  ['HvacHero', 'hvac'], ['HvacFrameHero', 'hvac'],
  ['RoofingHero', 'roofing'], ['RoofingHorizonHero', 'roofing'],
  ['LawnHero', 'lawn-care'], ['LawnPlanBarHero', 'lawn-care'],
  ['PlumbingHero', 'plumbing'], ['PlumbingDeskHero', 'plumbing'],
  ['DetailHero', 'car-detailing'], ['DetailLanesHero', 'car-detailing'],
  ['WashHero', 'pressure-washing'],
];

async function renderHero(name, content, { editing = false } = {}) {
  const mod = await import(`../src/components/catalog/hero/${name}.tsx`);
  const C = mod.default?.default ?? mod.default;
  const el = React.createElement(C, { content });
  return renderToStaticMarkup(editing ? React.createElement(EditProvider, { setField: () => {} }, el) : el);
}
const withHeadline = (vertical, headline, headlineEmphasis = null) => {
  const c = structuredClone(presetFor(vertical));
  c.hero = { ...c.hero, headline, headlineEmphasis };
  return c;
};

test('Roofing Standard with the E2E headline: "and" stays with "AC repair", no width cap, one colour', async () => {
  const html = await renderHero('RoofingHero', withHeadline('roofing', E2E, 'in Orlando'));
  const fit = fitOf(html);
  assert.ok(fit, 'the h1 renders through <Fit>');
  // Since 2026-12-15 (taken from the _e2e_test_growth repo) the font is sized to the column beside
  // the form, so the heading has no ch cap of its own.
  assert.equal(fit.ch, null);
  assert.deepEqual(groupsOf(fit.text), [`AC${NBSP}repair${NBSP}and`, 'installation', `in${NBSP}Orlando`]);
  // Estimate's headline is one colour since the own-proof restyle (Xander approved the mockup, 2026-12-20).
  assert.doesNotMatch(html, /var\(--accent-2\)/, 'no accent phrase in the headline');
});

// The Studio preview is an EditProvider. Until 2026-12-15 <Fit> skipped the joining there, so the
// Studio still showed AC repair / and / installation after the fix had shipped.
test('in the Studio editor the heading is joined exactly as on the site', async () => {
  const site = fitOf(await renderHero('RoofingHero', withHeadline('roofing', E2E)));
  const studio = fitOf(await renderHero('RoofingHero', withHeadline('roofing', E2E), { editing: true }));
  assert.deepEqual(groupsOf(studio.text), [`AC${NBSP}repair${NBSP}and`, 'installation', `in${NBSP}Orlando`]);
  assert.deepEqual(studio, site);
});

test('an edited field is saved with plain spaces, never the no-break spaces <Fit> adds', () => {
  const s = readFileSync(path.join(CONSOLE, 'src/lib/editable.tsx'), 'utf8');
  const blur = /onBlur=\{\(e\) => ctx\.setField\(p, ([^\r\n]*)\)\}/.exec(s);
  assert.ok(blur, 'E saves on blur');
  assert.ok(blur[1].includes(".replace(/\\u00A0/g, ' ')"), 'the no-break spaces must become plain spaces before setField');
});

for (const [name, vertical] of HEROES) {
  test(`${name}: no short word in any preset or hard headline can end up alone on a line`, async () => {
    const headlines = [...new Set([...VERTICALS.map((v) => presetFor(v.id).hero.headline), ...HARD])];
    for (const headline of headlines) {
      const fit = fitOf(await renderHero(name, withHeadline(vertical, headline)));
      assert.ok(fit, `${name} renders "${headline}" through <Fit>`);
      assert.equal(fit.text.replace(new RegExp(NBSP, 'g'), ' '), headline, 'the words themselves are unchanged');
      const groups = groupsOf(fit.text);
      for (const g of groups) {
        const words = g.split(NBSP);
        if (words.length === 1 && isShort(g) && groups.length > 1) assert.fail(`${name}: "${g}" can sit alone in "${headline}"`);
      }
      if (fit.ch != null) assert.ok(fit.ch >= Math.max(...groups.map((g) => g.length)) + 1, `${name}: ${fit.ch}ch is narrower than a group of "${headline}"`);
    }
  });
}
