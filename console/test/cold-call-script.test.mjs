// The sales tool's Script tab (2026-11-16): Xander's cold-call script, filled from the lead card.
//
// What it must do, and what each test holds:
//   - put the lead's business name, Google rating and Google review count in their own blanks;
//   - leave any value the card lacks as a visible blank ("[X]", "[Business]"), never a guess, and
//     always leave "[your number]", "[day]" and "[time]" blank (no source exists for the first; the
//     other two are filled live on the call);
//   - keep the card's Google numbers apart from the preview's typed reviews;
//   - never let a card save overwrite a stored rating or count with a blank;
//   - walk it as a wizard: one opener picked from the card (website = A, else B) with A / B / C
//     always there, four answers under A and B opening their scripts, voicemail ending at step 1;
//   - keep the "If they say no" script's points (Xander's draft, 2026-11-16);
//   - keep every point of Xander's source script (his instruction: tighten, drop no substance).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BLANK,
  SCRIPT_SECTIONS,
  SCRIPT_UI,
  GOOGLE_FIELD_LABEL,
  applyGoogleNumbers,
  fillScript,
  OPENERS,
  RESPONSES,
  WIZARD_UI,
  defaultOpener,
  hasResponses,
  responseSection,
  parseGoogleRating,
  parseGoogleReviewCount,
  scriptText,
  scriptValues,
} from '../src/lib/cold-call-script.ts';
import { parseSalesFields } from '../src/lib/leadSalesInput.ts';
import { TABS } from '../src/lib/sales-tool.ts';
import * as ScriptTabModule from '../src/components/leads/ScriptTab.tsx';
// tsx hands a .tsx default export back wrapped when 'use client' leads the file.
const ScriptTab = ScriptTabModule.default?.default ?? ScriptTabModule.default;
const ScriptStep = ScriptTabModule.ScriptStep ?? ScriptTabModule.default?.ScriptStep;
const noop = () => {};
const step = (lead, opener, response = null) =>
  renderToStaticMarkup(React.createElement(ScriptStep, { lead, opener, response, onOpener: noop, onResponse: noop, onBack: noop, onStartOver: noop }));
const shown = (html) => [...html.matchAll(/data-section="([^"]+)"/g)].map((m) => m[1]);

globalThis.React = React;

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const renderSource = (rel) => readFileSync(join(SRC, rel), 'utf8');

const LEAD = {
  id: 'l1', receivedAt: 1, source: 'manual', stage: 'new', name: 'Luis Rivera', businessName: 'Rivera Heating & Air',
  phone: '(407) 555-0142', planInterest: null, activity: [],
  googleRating: 4.7, googleReviewCount: 1204,
  // The preview's typed reviews: never the script's numbers.
  reviews: [{ id: 'r1', q: 'Fixed our AC.', a: 'Maria G.', stars: 5, source: 'google', verbatim: true }],
};
const BARE = { ...LEAD, googleRating: undefined, googleReviewCount: undefined };

const section = (id) => SCRIPT_SECTIONS.find((s) => s.id === id);
const slots = (parts) => parts.filter((p) => p.kind !== 'text').map((p) => [p.slot, p.kind, p.text]);

test('the business name, rating and review count land in their own blanks', () => {
  const parts = fillScript(section('openerA').say, scriptValues(LEAD));
  assert.deepEqual(slots(parts), [
    ['business', 'filled', 'Rivera Heating & Air'],
    ['stars', 'filled', '4.7'],
    ['reviews', 'filled', '1,204'],
  ]);
  const text = scriptText(parts);
  assert.ok(text.startsWith('Hi, is this Rivera Heating & Air? '), text);
  assert.ok(text.includes('got 4.7 stars with 1,204 reviews. That’s solid.'), text);
  // Every opener reads the same three values the same way.
  for (const id of ['openerB', 'openerC']) {
    assert.ok(scriptText(fillScript(section(id).say, scriptValues(LEAD))).includes('4.7 stars with 1,204 reviews'), id);
  }
  // A whole-number rating is read as "5", not "5.0".
  assert.equal(scriptValues({ ...LEAD, googleRating: 5 }).stars, '5');
});

test('a value the card lacks stays a visible blank, never a guess', () => {
  const parts = fillScript(section('openerA').say, scriptValues({ ...BARE, businessName: 'New lead' }));
  assert.deepEqual(slots(parts), [
    ['business', 'blank', '[Business]'],
    ['stars', 'blank', '[X]'],
    ['reviews', 'blank', '[X]'],
  ]);
  // The preview's typed reviews are not the business's Google numbers: no rating or count from them.
  assert.equal(scriptValues(BARE).stars, null);
  assert.equal(scriptValues(BARE).reviews, null);
  // No operator number exists, and day and time are filled live on the call: always blank.
  assert.deepEqual(slots(fillScript(section('openerC').say, scriptValues(LEAD))).at(-1), ['yourNumber', 'blank', '[your number]']);
  assert.deepEqual(
    slots(fillScript(section('tooBusy').note, scriptValues(LEAD))),
    [['day', 'blank', '[day]'], ['time', 'blank', '[time]']],
  );
  assert.deepEqual(BLANK, { business: '[Business]', stars: '[X]', reviews: '[X]', yourNumber: '[your number]', day: '[day]', time: '[time]' });
});

test('the tab marks filled values and blanks apart, as rendered', () => {
  const html = renderToStaticMarkup(React.createElement(ScriptTab, { lead: LEAD }));
  assert.match(html, /data-slot="business" data-filled="true"[^>]*>Rivera Heating &amp; Air</);
  assert.match(html, /data-slot="stars" data-filled="true"[^>]*>4\.7</);
  assert.match(html, /data-slot="reviews" data-filled="true"[^>]*>1,204</);
  assert.match(step(LEAD, 'openerC'), /data-slot="yourNumber" data-filled="false"[^>]*>\[your number\]</);
  const bare = renderToStaticMarkup(React.createElement(ScriptTab, { lead: BARE }));
  assert.match(bare, /data-slot="stars" data-filled="false"[^>]*>\[X\]</);
  assert.ok(!/data-slot="stars" data-filled="true"/.test(bare), 'no rating is shown that the card does not hold');
  // Blanks fill the same way on step 2.
  assert.match(step(LEAD, 'openerA', 'tooBusy'), /data-slot="day" data-filled="false"[^>]*>\[day\]</);
});

test('step 1 shows one opener, picked from the card: a website is A, anything else B', () => {
  const withSite = { ...LEAD, websiteUrl: 'https://riveraheatingair.com/' };
  assert.equal(defaultOpener(withSite), 'openerA');
  assert.equal(defaultOpener(LEAD), 'openerB');
  assert.equal(defaultOpener({ ...LEAD, websiteUrl: '  ' }), 'openerB');
  // The tab opens on the card's pick, and only that opener shows.
  assert.deepEqual(shown(renderToStaticMarkup(React.createElement(ScriptTab, { lead: withSite }))), ['openerA']);
  assert.deepEqual(shown(renderToStaticMarkup(React.createElement(ScriptTab, { lead: LEAD }))), ['openerB']);
  assert.match(step(withSite, 'openerA'), new RegExp(WIZARD_UI.pickedA.replace(/[.:]/g, '.')));
  assert.match(step(LEAD, 'openerB'), new RegExp(WIZARD_UI.pickedB.replace(/[.:]/g, '.')));
});

test('the A / B / C switcher is always there, on both steps, with the one on screen pressed', () => {
  for (const [opener, response] of [['openerA', null], ['openerB', null], ['openerC', null], ['openerA', 'yes'], ['openerB', 'no']]) {
    const html = step(LEAD, opener, response);
    for (const o of OPENERS) assert.match(html, new RegExp(`aria-pressed="${o === opener}" data-opener="${o}"`), `${opener}/${response}: ${o}`);
  }
  assert.deepEqual(OPENERS.map((o) => WIZARD_UI.openerLabel[o]), ['A: Website', 'B: No website', 'C: Voicemail']);
});

test('A and B offer four answers; voicemail has none and ends at step 1', () => {
  const answers = (html) => [...html.matchAll(/data-response="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(answers(step(LEAD, 'openerA')), ['yes', 'no', 'tooBusy', 'haveSite']);
  assert.deepEqual(answers(step(LEAD, 'openerB')), ['yes', 'no', 'tooBusy', 'haveSite']);
  assert.deepEqual(answers(step(LEAD, 'openerC')), []);
  assert.equal(hasResponses('openerC'), false);
  // Even with an answer somehow set, voicemail stays on its own script.
  assert.deepEqual(shown(step(LEAD, 'openerC', 'yes')), ['openerC']);
  assert.deepEqual(RESPONSES.map((r) => WIZARD_UI.response[r]), ['Yes', 'No', 'Too busy', 'Already have a website']);
});

test('each answer opens its own script, with Back and Start over', () => {
  const cases = [
    ['openerA', 'yes', 'yesA'], ['openerB', 'yes', 'yesB'],
    ['openerA', 'no', 'no'], ['openerB', 'no', 'no'],
    ['openerA', 'tooBusy', 'tooBusy'], ['openerB', 'tooBusy', 'tooBusy'],
    ['openerA', 'haveSite', 'haveSite'], ['openerB', 'haveSite', 'haveSite'],
  ];
  for (const [opener, response, want] of cases) {
    assert.equal(responseSection(opener, response), want, `${opener}/${response}`);
    const html = step(LEAD, opener, response);
    assert.deepEqual(shown(html), [want], `${opener}/${response} shows only ${want}`);
    assert.ok(html.includes(`>${WIZARD_UI.back}</button>`) || html.includes(` ${WIZARD_UI.back}</button>`), 'Back');
    assert.ok(html.includes(` ${WIZARD_UI.startOver}</button>`), 'Start over');
  }
  // Step 1 has neither.
  assert.ok(!step(LEAD, 'openerA').includes(WIZARD_UI.startOver));
  // Every script the source has is reachable from the wizard.
  const reachable = new Set([...OPENERS, ...cases.map((c) => c[2])]);
  assert.deepEqual(SCRIPT_SECTIONS.map((s) => s.id).filter((id) => !reachable.has(id)), []);
});

test('the tab resets per lead, and Start over returns to the pick from the card', () => {
  const tool = renderSource('components/leads/SalesTool.tsx');
  assert.match(tool, /<ScriptTab key=\{lead\.id\} lead=\{lead\} \/>/);
  const tab = renderSource('components/leads/ScriptTab.tsx');
  assert.match(tab, /onStartOver=\{\(\) => \{\s*setOverride\(null\);\s*setResponse\(null\);/);
  assert.match(tab, /onBack=\{\(\) => setResponse\(null\)\}/);
  assert.match(tab, /const opener = override \?\? defaultOpener\(lead\);/);
});

test('a card save never overwrites a stored rating or count with a blank', () => {
  // What the server would write for each save the card can send.
  const stored = () => ({ googleRating: 4.7, googleReviewCount: 132 });
  for (const body of [
    { websiteUrl: 'https://riveraheatingair.com/' }, // any other card save
    { googleRating: null, googleReviewCount: null },
    { googleRating: '', googleReviewCount: '' },
    { googleRating: '   ', googleReviewCount: '  ' },
  ]) {
    const out = parseSalesFields(body, { ...LEAD, ...stored() });
    assert.equal(out.ok, true, JSON.stringify(body));
    assert.ok(!('googleRating' in out.patch) && !('googleReviewCount' in out.patch), JSON.stringify(out.patch));
    const next = stored();
    applyGoogleNumbers(next, out.patch);
    assert.deepEqual(next, stored(), JSON.stringify(body));
  }
  // patchLead's write, given a patch that somehow carries a blank or junk: the stored values stay.
  for (const patch of [{ googleRating: undefined }, { googleRating: null }, { googleRating: NaN, googleReviewCount: -1 }, { googleReviewCount: '' }]) {
    const next = stored();
    applyGoogleNumbers(next, patch);
    assert.deepEqual(next, stored());
  }
  // A real value is written, as a number.
  const out = parseSalesFields({ googleRating: '4.8', googleReviewCount: '1,204' }, LEAD);
  assert.deepEqual(out.patch, { googleRating: 4.8, googleReviewCount: 1204 });
  const next = stored();
  applyGoogleNumbers(next, out.patch);
  assert.deepEqual(next, { googleRating: 4.8, googleReviewCount: 1204 });
  // A wrong value is refused, not stored.
  assert.equal(parseSalesFields({ googleRating: '6' }, LEAD).ok, false);
  assert.equal(parseSalesFields({ googleReviewCount: '12.5' }, LEAD).ok, false);
});

test('the card fields accept a Google rating and count, nothing else', () => {
  for (const [v, want] of [['4.7', 4.7], [4.7, 4.7], ['5', 5], [' 3.0 ', 3], ['0.9', null], ['5.1', null], ['4.75', null], ['', null], ['abc', null]]) {
    assert.equal(parseGoogleRating(v), want, String(v));
  }
  for (const [v, want] of [['132', 132], ['1,204', 1204], [0, 0], ['1204', 1204], ['12.5', null], ['-3', null], ['1,20', null], ['', null]]) {
    assert.equal(parseGoogleReviewCount(v), want, String(v));
  }
  assert.equal(GOOGLE_FIELD_LABEL.googleRating, 'Google rating');
  assert.equal(GOOGLE_FIELD_LABEL.googleReviewCount, 'Google reviews');
});

test('the lead card saves the Google fields only when they hold a value', () => {
  // Source check, like the other card tests: both fields guard their onSave and use the shared parser.
  const modal = renderSource('components/leads/LeadModal.tsx');
  assert.match(modal, /onSave=\{\(v\) => \{ const r = parseGoogleRating\(v\); if \(r !== null\) run\(\{ googleRating: r \}\); \}\}/);
  assert.match(modal, /onSave=\{\(v\) => \{ const n = parseGoogleReviewCount\(v\); if \(n !== null\) run\(\{ googleReviewCount: n \}\); \}\}/);
});

test('the Script tab is in the sales tool, after the four it already had', () => {
  assert.deepEqual(TABS.map((t) => t.id), ['preview', 'system', 'plans', 'objections', 'script']);
  assert.equal(TABS.at(-1).label, 'Script');
});

test('no em-dashes or en-dashes in the script (house rule)', () => {
  const wizard = [WIZARD_UI.switcher, WIZARD_UI.pickedA, WIZARD_UI.pickedB, WIZARD_UI.theyAnswer, WIZARD_UI.back, WIZARD_UI.startOver, ...Object.values(WIZARD_UI.openerLabel), ...Object.values(WIZARD_UI.response)];
  const all = [...SCRIPT_SECTIONS.flatMap((s) => [s.title, s.say, s.note ?? '']), ...Object.values(SCRIPT_UI), ...Object.values(GOOGLE_FIELD_LABEL), ...wizard];
  assert.deepEqual(all.filter((s) => /[–—]/.test(s)), []);
});

// Xander: "drop no substance from any section". Each point his source script makes, by section.
const POINTS = {
  openerA: ['is this {business}?', 'Xander', 'I own a local web design agency', 'local service businesses like yours', 'Google Maps', 'good sign', '{stars} stars', '{reviews} reviews', 'That’s solid', 'a little further down the list', 'smart websites', 'replace your voicemail with an AI receptionist', 'leads from your website and your phone calls in one custom portal', 'low monthly price', 'one-time fee for the website license', 'interested in?'],
  openerB: ['is this {business}?', 'Xander', 'I own a local web design agency', 'local service businesses like yours', 'Google Maps', 'good sign', '{stars} stars', '{reviews} reviews', 'That’s solid', 'noticed you don’t have a website. Is that true?', 'already built you a smart website', 'replace your voicemail with an AI receptionist', 'leads from your website and your phone calls in one custom portal', 'low monthly price', 'one-time fee for the website license', 'interested in?'],
  openerC: ['Hi {business}', 'Xander', 'I own a local web design agency', 'I just reached your voicemail', 'a customer calling about a job', 'missed lead', 'the problem we solve', 'local service businesses like yours', 'Google Maps', 'good sign', '{stars} stars', '{reviews} reviews', 'That’s solid', 'smart websites', 'replace your voicemail with an AI receptionist', 'leads from your website and your phone calls in one custom portal', 'low monthly price', 'one-time fee for the website license', 'interested in?', 'call back at {yourNumber}'],
  yesA: ['already built you a website', 'take a look', 'quick Zoom', 'Later today, or tomorrow morning?', 'already heard the price. Don’t say it again.'],
  yesB: ['Sounds good', 'Zoom call', 'whenever you’re next free', 'answer the rest of your questions', 'In the meantime', 'send over some information about our services?', 'already heard that the site is built', 'already heard the price', 'a day before you hang up'],
  no: ['Okay, no problem', 'the website’s already built', 'not being charged for anything', 'some time in the next week or so', 'Zoom call', 'show you what I have'],
  tooBusy: ['No problem', 'waste your time', 'schedule a follow-up for another day?', 'Zoom call', 'show you what I have', 'free of charge', 'no commitment', 'what you think', 'send over some information in the meantime', 'tomorrow morning or later in the week?', 'Lock in the time, then send the info', 'text you the Zoom link for {day} at {time}', 'send the information over with it', 'Does that work?'],
  haveSite: ['That’s fine', 'stay with whoever’s handling your website now', 'no hard feelings', 'something a little different', 'more premium website design', 'bring all of your content over', 'rebuild your site on our infrastructure', 'ten minutes', 'Zoom', 'free', 'no commitment', 'Tomorrow morning, or is the afternoon better?', 'Don’t name whoever’s on the site', 'repeat the time and get off the phone'],
};

test('every point of the source script is still there, section by section', () => {
  assert.deepEqual(SCRIPT_SECTIONS.map((s) => s.id), Object.keys(POINTS));
  for (const s of SCRIPT_SECTIONS) {
    const all = `${s.say} ${s.note ?? ''}`;
    for (const p of POINTS[s.id]) assert.ok(all.includes(p), `${s.id} lost "${p}"`);
  }
});
