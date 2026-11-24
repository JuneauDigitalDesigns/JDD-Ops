// The sales tool's System tab, rewritten to read aloud (Xander, 2026-11-16): each line is something
// he reads word for word to a client on a call, in "you" and "your business". The order is fixed:
// the website, then the phone, then signing up.
//
// What each test holds:
//   - the order of the sections, and the call flow sitting under the phone;
//   - every point each section makes (a section or a point going missing fails here);
//   - "live within a week", "72 hours" and "no contract" kept exactly as they were;
//   - none of the claims that aren't true today: Spanish (nothing sets it), a text for website leads
//     (the live campaign, v1, covers calls only), a ranking, "maintenance" (not in the plan summary);
//   - every "Answered by" link still lands on a point that answers it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FLOW, KEY_POINT_GROUPS, KEY_POINTS, OBJECTIONS, TEXT_LINE_V2, allVisibleCopy, keyPoint } from '../src/lib/sales-tool.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const code = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\{\/\*[\s\S]*?\*\/\}|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');

const group = (id) => KEY_POINT_GROUPS.find((g) => g.id === id);
const text = (id) => group(id).points.map((p) => `${p.title} ${p.line}`).join(' ');

test('the order is fixed: the website, then the phone, then signing up', () => {
  assert.deepEqual(KEY_POINT_GROUPS.map((g) => g.id), ['website', 'phone', 'signup']);
  assert.deepEqual(KEY_POINT_GROUPS.map((g) => g.label), ['Your website', 'Your phone', 'Signing up']);
  assert.deepEqual(group('website').points.map((p) => p.id), ['k5', 'k12', 'k9', 'k11', 'k6']);
  assert.deepEqual(group('phone').points.map((p) => p.id), ['k2', 'k1', 'k3', 'k4', 'k10']);
  assert.deepEqual(group('signup').points.map((p) => p.id), ['k7', 'k8']);
});

test('the call flow sits under the phone, not above the website', () => {
  assert.deepEqual(KEY_POINT_GROUPS.filter((g) => g.flow).map((g) => g.id), ['phone']);
  const view = /function SystemView\([\s\S]*?\n\}/.exec(code('components/leads/SalesTool.tsx'))?.[0] ?? '';
  assert.match(view, /KEY_POINT_GROUPS\.map\(\(g\) => \([\s\S]*\{g\.flow && <CallFlow \/>\}/);
  assert.ok(!/FLOW\.map/.test(view), 'the flow is drawn only by CallFlow, inside its group');
  assert.deepEqual(FLOW.map((f) => f.icon), ['caller', 'phone', 'ai', 'inbox']);
});

// Every point each section makes: Xander's direction (2026-11-16) plus everything the tab said before.
const POINTS = {
  website: [
    'custom website', 'your business', 'home page', 'a page for each service', 'About and Contact',
    'At launch', 'the towns you give us during onboarding get their own pages', 'real details from each one',
    "jobs you've done", 'reviews from customers there', 'Search Growth add-on', 'about three months of search data',
    "We don't promise rankings",
    'lead forms', 'your own custom portal', 'On Starter and Starter + AI Receptionist they go straight in',
    'On Growth and Enterprise, the AI receptionist calls them back first', 'within a minute', 'the call lands in your portal',
    'hosting', 'SSL certificate', 'daily backups', 'uptime monitoring', 'two content edits a month', 'text and colors',
    'We write it', 'You answer some questions about your business', 'Most people are done in one sitting',
  ],
  phone: [
    'It replaces your voicemail', 'it never answers before you do', 'rings you first',
    "If you don't pick up, the AI receptionist answers, 24/7", 'land in your custom portal',
    "the caller's name, their number and what they need", 'Calls and website leads, all in one place',
    "It doesn't make things up about your business", "only from what you've told us", "doesn't quote prices",
    "takes the caller's details and puts them in your portal",
    'If you opt in, you get a text summary after every call the AI receptionist handles',
  ],
};

test('every point of each section is there', () => {
  for (const [id, points] of Object.entries(POINTS)) {
    const all = text(id);
    for (const p of points) assert.ok(all.includes(p), `${id} lost "${p}"`);
  }
});

test('live within a week, the 72-hour preview and no contract are word for word as before', () => {
  assert.deepEqual(group('signup').points, [
    { id: 'k7', title: 'Live within a week', line: 'Preview within 72 hours of the onboarding form coming back.' },
    { id: 'k8', title: 'No contract', line: 'Month to month. No minimum term and no cancellation fee.' },
  ]);
});

test('the website and phone lines are said to the client: you and your', () => {
  for (const id of ['website', 'phone']) {
    for (const p of group(id).points) assert.match(p.line, /\byou(r|'ve)?\b/i, `${p.id} doesn't speak to the client`);
  }
});

test('nothing that is not true today', () => {
  const all = `${KEY_POINTS.map((p) => `${p.title} ${p.line}`).join('\n')}\n${FLOW.map((f) => f.label).join('\n')}`;
  // Nothing in provisioning sets the agent's language, and no prompt mentions Spanish.
  assert.ok(!/spanish/i.test(all), 'Spanish is not set up on any agent');
  // The live owner-text campaign (v1) covers calls the receptionist handles, and only for an owner who opted in.
  const texts = KEY_POINTS.filter((p) => /\btext\b/i.test(p.line) && !/text and colors/.test(p.line));
  assert.deepEqual(texts.map((p) => p.id), ['k10']);
  assert.match(keyPoint('k10').line, /^If you opt in, /);
  assert.ok(!/website|form|lead/i.test(keyPoint('k10').line), 'no text for website leads until the v2 campaign');
  assert.ok(!/\btext\b/i.test(FLOW.at(-1).label), 'the flow promises no text: it is opt-in');
  // The v2 line is kept for later and shown nowhere yet.
  assert.match(TEXT_LINE_V2, /from a call or your website/);
  assert.ok(!KEY_POINTS.some((p) => p.line === TEXT_LINE_V2));
  // No ranking promise, and the plan summary says backups and monitoring, not "maintenance".
  // The only mention of rankings is the town line saying we don't promise them.
  assert.ok(!/\brank/i.test(all.replace(/We don't promise rankings\./g, '')), 'no ranking promise');
  assert.ok(!/maintenance/i.test(all));
  // The old line said "a custom four-page site": the plan summary says four or more.
  assert.ok(!/four-page/i.test(all));
});

test('every "Answered by" link still lands on a point that answers it', () => {
  const link = Object.fromEntries(OBJECTIONS.filter((o) => o.answeredBy).map((o) => [o.id, o.answeredBy]));
  assert.deepEqual(link, {
    'robot-answering': 'k2', 'locked-in': 'k8', 'have-a-site': 'k5', 'no-time': 'k6',
    'cant-answer': 'k4', 'change-number': 'k1', 'someone-answering': 'k1',
  });
  assert.match(keyPoint('k2').line, /never answers before you do/);
  assert.match(keyPoint('k8').line, /No minimum term/);
  assert.match(keyPoint('k5').line, /custom website/);
  assert.match(keyPoint('k6').line, /we write the site/);
  assert.match(keyPoint('k4').line, /doesn't make things up/);
  assert.match(keyPoint('k1').line, /rings you first/);
});

test('no em-dashes or en-dashes in the new lines, the v2 line included', () => {
  assert.deepEqual([...allVisibleCopy(), TEXT_LINE_V2].filter((s) => /[–—]/.test(s)), []);
});
