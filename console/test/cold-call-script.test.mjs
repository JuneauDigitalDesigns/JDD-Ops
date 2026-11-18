// The sales tool's Script tab: Xander's four-phase cold-call flow (2026-11-17), filled from the
// lead card.
//
// What it must do, and what each test holds:
//   - walk 1 Introduction → 2 Breaking the ice → 3 Opening the sale → 4 Booking, each step with its
//     "They say" answers; a no at the introduction ends with a call-back ask; a no to the opening
//     opens No, Too busy or Already have a website, with a way into the Objections tab;
//   - keep every point of each phase (his draft, tightened, nothing dropped);
//   - fill the business name and town from the card, and leave the post, day and time as visible
//     blanks: never a guess;
//   - put the Google stars and reviews in the voicemail only, and end the voicemail with exactly
//     "Give me a call back at 407-984-7493.";
//   - show the website line, the website and the read-only Notes only when the card has a website,
//     and the social pages as links when it has them;
//   - Voicemail from the top, Back retraces the path, Start over returns to the introduction, and
//     the tab resets per lead;
//   - never let a card save overwrite a stored rating or count with a blank.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BLANK,
  CALLBACK_NUMBER,
  GOOGLE_FIELD_LABEL,
  PHASES,
  SCRIPT_UI,
  STEPS,
  SITE_BUILD_POINTS,
  applyGoogleNumbers,
  fillScript,
  linesFor,
  parseGoogleRating,
  parseGoogleReviewCount,
  scriptText,
  scriptValues,
  step,
} from '../src/lib/cold-call-script.ts';
import { parseSalesFields } from '../src/lib/leadSalesInput.ts';
import { TABS } from '../src/lib/sales-tool.ts';
import * as ScriptTabModule from '../src/components/leads/ScriptTab.tsx';
// tsx hands a .tsx default export back wrapped when 'use client' leads the file.
const ScriptTab = ScriptTabModule.default?.default ?? ScriptTabModule.default;
const ScriptStepView = ScriptTabModule.ScriptStepView ?? ScriptTabModule.default?.ScriptStepView;

globalThis.React = React;

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const renderSource = (rel) => readFileSync(join(SRC, rel), 'utf8');

const LEAD = {
  id: 'l1', receivedAt: 1, source: 'manual', stage: 'new', name: 'Luis Rivera', businessName: 'Rivera Heating & Air',
  phone: '(407) 555-0142', planInterest: null, activity: [],
  mainTown: 'Kissimmee, FL',
  googleRating: 4.7, googleReviewCount: 1204,
  // The preview's typed reviews: never the script's numbers.
  reviews: [{ id: 'r1', q: 'Fixed our AC.', a: 'Maria G.', stars: 5, source: 'google', verbatim: true }],
};
const WITH_SITE = {
  ...LEAD,
  websiteUrl: 'https://riveraheatingair.com/',
  notes: '<h2>Site</h2><p>Slow home page, no <strong>service pages</strong>.</p>',
  socialPages: [{ platform: 'facebook', url: 'https://facebook.com/riveraheatingair' }, { platform: 'yelp', url: 'https://www.yelp.com/biz/rivera' }],
};
const BARE = { ...LEAD, mainTown: undefined, googleRating: undefined, googleReviewCount: undefined };

const noop = () => {};
const view = (lead, stepId, extra = {}) =>
  renderToStaticMarkup(React.createElement(ScriptStepView, { lead, stepId, canBack: false, onGo: noop, onBack: noop, onStartOver: noop, onObjections: noop, ...extra }));
const answers = (html) => [...html.matchAll(/data-answer="([^"]+)" data-to="([^"]+)"/g)].map((m) => [m[1], m[2]]);
const slots = (parts) => parts.filter((p) => p.kind !== 'text').map((p) => [p.slot, p.kind, p.text]);
const allText = (id, lead = WITH_SITE) => {
  const s = step(id);
  return [...linesFor(s, lead).map((l) => l.text), s.note ?? ''].join(' ');
};

test('four phases in order, each step leading to the next by its answers', () => {
  assert.deepEqual(PHASES.map((p) => [p.n, p.label]), [[1, 'Introduction'], [2, 'Breaking the ice'], [3, 'Opening the sale'], [4, 'Booking']]);
  assert.deepEqual(step('intro').answers, [{ id: 'yes', to: 'icebreaker' }, { id: 'no', to: 'introNo' }]);
  // Breaking the ice asks for a moment first (2026-11-18): yes shows the four points, no is "not a good time".
  assert.deepEqual(step('icebreaker').answers, [{ id: 'yes', to: 'icebreakerQs' }, { id: 'no', to: 'introNo' }]);
  assert.deepEqual(step('icebreakerQs').answers, [{ id: 'next', to: 'opening' }]);
  assert.equal(step('icebreakerQs').phase, 'icebreaker');
  assert.equal(step('icebreakerQs').title, 'Breaking the ice');
  assert.deepEqual(step('opening').answers, [
    { id: 'yes', to: 'booking' }, { id: 'no', to: 'objNo' }, { id: 'tooBusy', to: 'objBusy' }, { id: 'haveSite', to: 'objHaveSite' },
  ]);
  // These end the flow: Start over is the way on.
  for (const id of ['introNo', 'objNo', 'objBusy', 'objHaveSite', 'booking', 'voicemail']) assert.deepEqual(step(id).answers, [], id);
  // Every step can be reached: from the introduction, or Voicemail from the top.
  const seen = new Set(['intro', 'voicemail']);
  for (let grew = true; grew; ) {
    grew = false;
    for (const s of STEPS) if (seen.has(s.id)) for (const a of s.answers) if (!seen.has(a.to)) { seen.add(a.to); grew = true; }
  }
  assert.deepEqual(STEPS.map((s) => s.id).filter((id) => !seen.has(id)), []);
  assert.equal(SCRIPT_UI.answer.next, 'Next: open the sale');
});

// Every point Xander's draft makes, by step (2026-11-17), plus the objections' old substance.
const POINTS = {
  intro: ["If they don’t say who they are", 'Hi, is this {business}?', "My name’s Xander", 'I own a local web design agency', 'Did I catch you at a good time?'],
  introNo: ['a better time for me to call back', 'send you an email', 'my questions and some information'],
  icebreaker: ['local service businesses', 'level up their online presence', 'Do you have a moment to talk about your business?'],
  icebreakerQs: ["based in {town}", 'How long have you been in business?', 'How many employees do you have?', 'What exactly do you do?'],
  opening: [
    'your most recent post', '{post}', 'I also took a look at your website',
    "Now that you’ve told me a bit about yourself and what you do, is it okay if I tell you a bit about what I do?",
    'Talk about your website work', "your stepfather’s industrial air compressor business", "how much a business’s online presence matters",
    'fast and easy for search engines to read', 'not ongoing SEO',
    'small businesses that have no online presence, or only some of one', "a website that isn’t ranking or performing well", 'no website at all',
    "miss calls while they’re on the job", 'win those leads back on their own',
    "Does any of that sound like something you’re dealing with and could use some help with?",
  ],
  objNo: ['Okay, no problem', 'get', 'noticed', "website’s already built", 'not being charged for anything', 'some time in the next week or so', 'Zoom call', 'show you what I have'],
  objBusy: ['No problem', 'waste your time', 'schedule a follow-up for another day?', 'Zoom call', 'get noticed and bring in more business', 'free of charge', 'no commitment', 'what you think', 'send over some information in the meantime', 'tomorrow morning or later in the week?', 'Lock in the time, then send the info', 'text you the Zoom link for {day} at {time}', 'Does that work?'],
  objHaveSite: ["That’s fine", "stay with whoever’s handling your website now", 'no hard feelings', 'a little different', 'get you noticed and bring in more business', 'more premium design', 'bring all of your content over', 'rebuild your site on our infrastructure', 'ten minutes', 'Zoom', 'free', 'no commitment', 'Tomorrow morning, or is the afternoon better?', "Don’t name whoever’s on the site", 'repeat the time and get off the phone'],
  booking: ['Sounds great', 'send you a short video by email', 'what we do', "what we’ll do for you", 'Zoom or Google Meet', 'sit down', 'talk it through', 'answer all your questions', 'How does that sound?'],
  voicemail: ['Hi {business}', "my name’s Xander", 'local web design agency', 'I just reached your voicemail', 'get noticed', 'get more business', 'stop missing customers', 'Google Maps', 'good sign', '{stars} stars with {reviews} reviews', "That’s solid", "I’d like to share some ideas with you on how we can leverage those reviews and your ranking on Google Maps to possibly get you more business.", 'interested in?'],
};

test('the introduction and Breaking the ice say Xander\'s words of 2026-11-18, word for word', () => {
  const say = (id) => step(id).lines.filter((l) => l.kind === 'say').map((l) => l.text);
  assert.deepEqual(say('intro'), ['Hi, is this {business}?', 'My name’s Xander, and I own a local web design agency. Did I catch you at a good time?']);
  assert.equal(step('intro').lines[0].kind, 'cue', 'the "who are they" cue stays first');
  assert.deepEqual(step('icebreaker').lines, [{
    kind: 'say',
    text: 'I’m just calling because I work with local service businesses to level up their online presence. Do you have a moment to talk about your business?',
  }]);
  // The four points, unchanged, after a yes.
  assert.deepEqual(step('icebreakerQs').lines.map((l) => [l.kind, l.text]), [
    ['say', 'I see you’re based in {town}.'], ['ask', 'How long have you been in business?'],
    ['ask', 'How many employees do you have?'], ['ask', 'What exactly do you do?'],
  ]);
  // The old line is gone everywhere.
  for (const st of STEPS) assert.ok(!allText(st.id).includes('I have a few questions about your business'), st.id);
  assert.ok(!allText('intro').includes('Do you have a moment?'));
  // "Not a good time" is unchanged.
  assert.deepEqual(step('introNo').lines.map((l) => l.text), ['Is there a better time for me to call back, or can I send you an email with my questions and some information?']);
});

test("every point of each phase is there", () => {
  assert.deepEqual(STEPS.map((s) => s.id).sort(), Object.keys(POINTS).sort());
  for (const [id, points] of Object.entries(POINTS)) {
    const all = allText(id);
    for (const p of points) assert.ok(all.includes(p), `${id} lost "${p}"`);
  }
  // Xander, 2026-11-17: the opening asks before it pitches, in place of "I'd like to share some ideas".
  assert.ok(!allText('opening').includes('share some ideas'), 'the opening asks instead of announcing ideas');
  const opening = step('opening').lines.map((l) => l.text);
  const at = (start) => opening.findIndex((t) => t.startsWith(start));
  // In order: the ask, his story, what makes a site work, who he works with, the question.
  const order = ['Now that you', 'Talk about your website work', 'What makes a website fast', 'I’m looking to work with', 'Does any of that sound like'].map(at);
  assert.ok(order.every((i) => i >= 0) && order.every((i, k) => k === 0 || i > order[k - 1]), `opening order: ${order}`);
  // Xander, 2026-11-17: the "I work with local small businesses, building out their online presence" line is cut.
  assert.ok(!allText('opening').includes('building out their online presence'), 'the old pitch line is gone');
});

test('the Google stars and reviews are in the voicemail only', () => {
  for (const s of STEPS) {
    const all = [...s.lines.flatMap((l) => [l.text, ...(l.bullets ?? [])]), s.note ?? ''].join(' ');
    // The business's own stars and reviews ({stars}, {reviews}, Google Maps). A sourced fact in a bullet
    // that mentions a star rating in general is not the business's stars.
    const has = /\{stars\}|\{reviews\}|Google Maps/.test(all) || /\bstars\b/.test([...s.lines.map((l) => l.text), s.note ?? ''].join(' '));
    assert.equal(has, s.id === 'voicemail', `${s.id}: stars ${has ? 'present' : 'missing'}`);
  }
  // As rendered: the numbers show on voicemail and nowhere else.
  for (const s of STEPS) {
    const html = view(LEAD, s.id);
    assert.equal(/data-slot="stars"/.test(html), s.id === 'voicemail', s.id);
  }
});

test('the voicemail is word for word as Xander approved it (2026-11-18)', () => {
  assert.equal(
    step('voicemail').lines.map((l) => l.text).join(' '),
    'Hi {business}, my name’s Xander. I own a local web design agency. I just reached your voicemail. ' +
      'I work with local businesses like yours so they get noticed, get more business and stop missing customers. ' +
      'You came up on Google Maps, which is a good sign: you’ve got {stars} stars with {reviews} reviews. That’s solid. ' +
      'I’d like to share some ideas with you on how we can leverage those reviews and your ranking on Google Maps to possibly get you more business. ' +
      'Is that something you’d be interested in? Give me a call back at 407-984-7493.',
  );
  // The missed-customer sentence is gone for good: "I just reached your voicemail." runs straight into "I work with".
  const vm = allText('voicemail');
  for (const gone of ['a customer calling about a job', 'missed customer', 'the kind of thing I help with']) assert.ok(!vm.includes(gone), `"${gone}" is back`);
  assert.match(vm, /I just reached your voicemail\. I work with local businesses like yours/);
  // The bare "I'd like to share some ideas with you." is replaced, not kept beside the new line.
  assert.ok(!/share some ideas with you\. /.test(vm));
});

test('the voicemail ends with exactly the call-back number', () => {
  assert.equal(CALLBACK_NUMBER, '407-984-7493');
  const vm = step('voicemail').lines.at(-1).text;
  assert.ok(vm.endsWith('Give me a call back at 407-984-7493.'), vm);
  assert.ok(!('yourNumber' in BLANK), 'the [your number] blank is gone');
  assert.ok(!/\[your number\]/.test(view(LEAD, 'voicemail')));
  assert.match(view(LEAD, 'voicemail'), /Give me a call back at 407-984-7493\./);
});

test('the business name and town fill from the card; the post, day and time stay blanks', () => {
  const values = scriptValues(LEAD);
  assert.deepEqual(slots(fillScript(step('intro').lines[1].text, values)), [['business', 'filled', 'Rivera Heating & Air']]);
  // The town is said without its state.
  assert.equal(scriptText(fillScript(step('icebreakerQs').lines[0].text, values)), "I see you’re based in Kissimmee.");
  assert.deepEqual(slots(fillScript(step('opening').lines[0].text, values)), [['post', 'blank', '[their latest post]']]);
  assert.deepEqual(slots(fillScript(step('objBusy').note, values)), [['day', 'blank', '[day]'], ['time', 'blank', '[time]']]);
  // A card without them: visible blanks, never a guess.
  const bare = scriptValues({ ...BARE, businessName: 'New lead' });
  assert.deepEqual(slots(fillScript(step('icebreakerQs').lines[0].text, bare)), [['town', 'blank', '[town]']]);
  assert.deepEqual(slots(fillScript(step('voicemail').lines[0].text, bare)), [['business', 'blank', '[Business]'], ['stars', 'blank', '[X]'], ['reviews', 'blank', '[X]']]);
  // A scanned town counts; a dismissed one doesn't.
  const scanned = { ...BARE, scan: { at: 1, url: 'https://x.com/', pages: ['https://x.com/'], facts: { mainTown: { value: 'St. Cloud, FL', sourceUrl: 'https://x.com/' } }, serviceTowns: [], services: [], photosChecked: 0 } };
  assert.equal(scriptValues(scanned).town, 'St. Cloud');
  assert.equal(scriptValues({ ...scanned, scanDismissed: ['fact:mainTown'] }).town, null);
  // As rendered.
  assert.match(view(LEAD, 'intro'), /data-slot="business" data-filled="true"[^>]*>Rivera Heating &amp; Air</);
  assert.match(view(BARE, 'icebreakerQs'), /data-slot="town" data-filled="false"[^>]*>\[town\]</);
});

test('with a website on the card: the website line, the site and the Notes, read-only; without: none of it', () => {
  const withSite = view(WITH_SITE, 'opening');
  assert.match(withSite, /I also took a look at your website\./);
  assert.match(withSite, /data-ref="website"[\s\S]*href="https:\/\/riveraheatingair\.com\/"/);
  // The Notes show as text: the formatting markup never reaches the page as markup.
  assert.match(withSite, /data-ref="notes"[^>]*>Site\nSlow home page, no service pages\.</);
  assert.ok(!/<strong>service pages/.test(withSite));
  const without = view(LEAD, 'opening');
  assert.ok(!/took a look at your website/.test(without), 'no website line without a website');
  assert.ok(!/data-ref="website"|data-ref="notes"/.test(without));
  assert.equal(linesFor(step('opening'), LEAD).length, step('opening').lines.length - 1);
});

test('social pages show as links for reference when the card has them', () => {
  const html = view(WITH_SITE, 'opening');
  assert.match(html, /data-ref="social"/);
  assert.match(html, /href="https:\/\/facebook\.com\/riveraheatingair"[^>]*>.*Facebook/);
  assert.match(html, /href="https:\/\/www\.yelp\.com\/biz\/rivera"[^>]*>.*Yelp/);
  assert.ok(!/data-ref="social"/.test(view(LEAD, 'opening')));
  // Only the opening shows them.
  assert.ok(!/data-ref="social"/.test(view(WITH_SITE, 'icebreaker')));
});

test('the answers on screen lead where the steps say, with a way into the Objections tab', () => {
  assert.deepEqual(answers(view(LEAD, 'intro')), [['yes', 'icebreaker'], ['no', 'introNo']]);
  assert.deepEqual(answers(view(LEAD, 'icebreaker')), [['yes', 'icebreakerQs'], ['no', 'introNo']]);
  assert.deepEqual(answers(view(LEAD, 'icebreakerQs')), [['next', 'opening']]);
  // The question first, the four points only after a yes.
  assert.ok(!/How long have you been in business/.test(view(LEAD, 'icebreaker')));
  assert.match(view(LEAD, 'icebreakerQs'), /How long have you been in business/);
  assert.deepEqual(answers(view(LEAD, 'opening')), [['yes', 'booking'], ['no', 'objNo'], ['tooBusy', 'objBusy'], ['haveSite', 'objHaveSite']]);
  assert.match(view(LEAD, 'opening'), /data-go="objections"/);
  assert.ok(!/data-go="objections"/.test(view(LEAD, 'intro')));
  for (const id of ['introNo', 'objNo', 'booking', 'voicemail']) assert.match(view(LEAD, id), /data-ends="true"/, id);
  // Voicemail is at the top of every step.
  for (const s of STEPS) assert.match(view(LEAD, s.id), /data-go="voicemail"/, s.id);
  // The phase on screen is marked.
  assert.match(view(LEAD, 'objBusy'), /data-phase="opening" aria-current="step"/);
});

test('Back retraces the path, Start over returns to the introduction, and the tab resets per lead', () => {
  assert.match(view(LEAD, 'opening', { canBack: true }), new RegExp(` ${SCRIPT_UI.back}</button>`));
  assert.ok(!new RegExp(` ${SCRIPT_UI.back}</button>`).test(view(LEAD, 'intro')));
  assert.match(view(LEAD, 'booking', { canBack: true }), new RegExp(` ${SCRIPT_UI.startOver}</button>`));
  const tab = renderSource('components/leads/ScriptTab.tsx');
  assert.match(tab, /useState<StepId\[\]>\(\['intro'\]\)/);
  assert.match(tab, /onStartOver=\{\(\) => setPath\(\['intro'\]\)\}/);
  assert.match(tab, /onBack=\{\(\) => setPath\(\(p\) => \(p\.length > 1 \? p\.slice\(0, -1\) : p\)\)\}/);
  assert.match(renderSource('components/leads/SalesTool.tsx'), /<ScriptTab\s+key=\{lead\.id\}/);
  // The tab opens on the introduction.
  assert.match(renderToStaticMarkup(React.createElement(ScriptTab, { lead: LEAD })), /data-step="intro"/);
});

test('the website points are what every build has, and none of it is ongoing SEO', () => {
  const talk = step('opening').lines.find((l) => l.text.startsWith('What makes a website fast'));
  assert.equal(talk.kind, 'talk');
  assert.deepEqual(talk.bullets, SITE_BUILD_POINTS);
  // Each one is a line of the Terms' search-ready build or plan summary, or the image pipeline.
  for (const want of ['load fast', 'sized for each screen', 'modern formats', 'text descriptions', 'main photo loads first', 'Fonts are served with the site', 'works on phones', 'title, description and main address', 'sitemap', 'robots file', 'Structured data', 'Link previews', 'AI search tools', 'HTTPS']) {
    assert.ok(SITE_BUILD_POINTS.some((b) => b.includes(want)), `missing "${want}"`);
  }
  // Nothing the Terms exclude or forbid promising.
  const all = SITE_BUILD_POINTS.join(' ');
  assert.ok(!/rank|guarantee|keyword|ongoing|link building|first page|#1|top of google/i.test(all), all);
});

test('why an online presence matters is not in the Script: it backs the "I don\'t need a website" objection', () => {
  const opening = step('opening').lines;
  assert.ok(!opening.some((l) => /Why an online presence matters/.test(l.text)), 'the facts moved to the Objections tab');
  assert.ok(!opening.some((l) => /BrightLocal|Cornell|Invoca/.test((l.bullets ?? []).join(' '))));
  // Xander, 2026-11-17: the old interest question is replaced by his.
  assert.ok(!opening.some((l) => l.text === 'Does that sound like something you’d be interested in?'));
  assert.equal(opening.at(-1).text, 'Does any of that sound like something you’re dealing with and could use some help with?');
});

test('talking points and their bullets show as rendered, not as read-out lines', () => {
  const html = view(LEAD, 'opening');
  assert.equal((html.match(/data-line="talk"/g) ?? []).length, 2);
  assert.equal((html.match(/data-bullet="true"/g) ?? []).length, SITE_BUILD_POINTS.length);
  assert.match(html, new RegExp(SCRIPT_UI.talk));
});

test('the old openers are gone', () => {
  const all = [...STEPS.flatMap((s) => [s.title, ...s.lines.map((l) => l.text), s.note ?? '']), ...Object.values(SCRIPT_UI).flatMap((v) => (typeof v === 'string' ? [v] : Object.values(v)))].join('\n');
  for (const gone of ['Opener A', 'Opener B', 'Opener C', 'If they say yes:', 'A: Website', 'B: No website', 'Picked from the lead card', 'AI receptionist', 'low monthly price', 'website license', 'custom portal']) {
    assert.ok(!all.includes(gone), `"${gone}" is still in the script`);
  }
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

test('the lead card saves the Google fields through the star field, only with a value', () => {
  // The star field (test/google-rating-field.test.mjs) sends only valid, changed values; the card passes them on.
  const modal = renderSource('components/leads/LeadModal.tsx');
  assert.match(modal, /<GoogleRatingField\s+rating=\{lead\.googleRating\}\s+count=\{lead\.googleReviewCount\}\s+onRating=\{\(r\) => run\(\{ googleRating: r \}\)\}\s+onCount=\{\(n\) => run\(\{ googleReviewCount: n \}\)\}/);
});

test('the sales tool runs Script, Objections, System, Plans (Xander, 2026-11-18)', () => {
  // The Site preview tab left for the Live Leads board (components/leads/BoardSitePreview.tsx).
  assert.deepEqual(TABS.map((t) => t.label), ['Script', 'Objections', 'System', 'Plans']);
  assert.ok(!TABS.some((t) => t.id === 'preview'));
});

test('no em-dashes or en-dashes in the script (house rule)', () => {
  const ui = Object.values(SCRIPT_UI).flatMap((v) => (typeof v === 'string' ? [v] : Object.values(v)));
  const all = [...STEPS.flatMap((s) => [s.title, ...s.lines.map((l) => l.text), s.note ?? '']), ...ui, ...Object.values(GOOGLE_FIELD_LABEL), ...PHASES.map((p) => p.label)];
  assert.deepEqual(all.filter((s) => /[\u2013\u2014]/.test(s)), []);
});
