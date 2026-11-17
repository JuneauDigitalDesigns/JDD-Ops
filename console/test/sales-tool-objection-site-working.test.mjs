// "I already have a website, and it's working for me" (Xander, 2026-11-18): acknowledge them, then
// counters he can pick from. Facts that are hard to dismiss, each checked against its original page;
// claims about our build held to what Terms of Service v6.0 and the code include; and questions that
// get them to check for themselves, each grounded in one of the facts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  OBJECTIONS,
  SITE_WORKING_BUILD,
  SITE_WORKING_CHECKS,
  SITE_WORKING_FACTS,
  allVisibleCopy,
  searchSalesTool,
} from '../src/lib/sales-tool.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const code = (rel) => readFileSync(join(SRC, rel), 'utf8');
const obj = () => OBJECTIONS.find((o) => o.id === 'site-working');

test('it acknowledges them first, then offers three lists to pick from', () => {
  const o = obj();
  assert.ok(o, 'the objection exists');
  assert.equal(o.says, "I already have a website, and it's working for me");
  assert.equal(o.category, 'site');
  assert.match(o.answer, /^I understand, and if it's bringing you work, that's great\./);
  assert.match(o.answer, /But did you know:$/);
  assert.deepEqual(o.sections.map((x) => x.label), ['The numbers', 'What we’d add', 'Ask them to check']);
  assert.deepEqual(o.sections.map((x) => x.bullets), [SITE_WORKING_FACTS, SITE_WORKING_BUILD, SITE_WORKING_CHECKS]);
  // The existing "I already have a website" entry stays.
  assert.ok(OBJECTIONS.some((x) => x.id === 'have-a-site'));
});

test('every fact is sourced, covers the themes asked for, and none is unverified', () => {
  assert.equal(SITE_WORKING_FACTS.length, 8);
  for (const f of SITE_WORKING_FACTS) assert.match(f, /\([^()]*\b(19|20)\d\d\)\.?$/, `no source: ${f}`);
  const all = SITE_WORKING_FACTS.join('\n');
  for (const theme of [/53% of visits are abandoned.*three seconds/, /goes up 32%.*90%/, /45%.*phones.*60% worldwide/, /20% of consumers contact the business/, /80% of consumers/, /2\.7 times more likely to consider a business reputable/, /56% reached a live person/]) {
    assert.match(all, theme);
  }
  // Figures that couldn't be traced to a primary source, or that circulate in words Google's page
  // doesn't use (2026-11-18): none may appear.
  for (const unverified of ['62%', '$126,000', '85%', '27%', '88%', '41%', 'location visits', 'lead to a purchase', '35-45%', '35–45%']) {
    assert.ok(!all.includes(unverified), `unverified: ${unverified}`);
  }
  // The Google speed figures are old: their years stay on them.
  assert.match(all, /\(Google, 2016\)/);
  assert.match(all, /\(Google\/SOASTA, 2017\)/);
});

test('the build claims are what Terms v6 and the code include, with no ranking promise', () => {
  const all = SITE_WORKING_BUILD.join('\n');
  for (const want of [/built ahead of time.*load fast on a phone/, /images sized for each screen/, /Structured data/, /a page for each of your services/, /a page for each town you work in where you give us real details/, /Lead forms that bring inquiries into your own portal/, /AI receptionist that answers, 24\/7, when you can’t pick up/]) {
    assert.match(all, want);
  }
  assert.match(all, /No ranking promises/);
  // Nothing the Terms disclaim: no ranking, no guarantee, no "every" call or inquiry.
  assert.ok(!/(?<!No )rank(?!ing promises)|guarantee|first page|top of google|#1|every call|every inquiry|never miss/i.test(all), all);
});

test('the questions to check are grounded in the facts', () => {
  const [speed, calls] = SITE_WORKING_CHECKS;
  assert.match(speed, /load on a phone/);
  assert.match(speed, /more than half of visitors leave after three seconds/);
  assert.ok(SITE_WORKING_FACTS.some((f) => /53% of visits are abandoned.*three seconds/.test(f)), 'the 53% fact backs it');
  assert.match(speed, /Google’s free PageSpeed Insights/);
  assert.match(calls, /how many calls you missed last month/);
  assert.match(calls, /only 56% reached a live person/);
  assert.ok(SITE_WORKING_FACTS.some((f) => /56% reached a live person/.test(f)), 'the Invoca fact backs it');
});

test('the lists show under their labels, and search finds the entry by what is in them', () => {
  const tool = code('components/leads/SalesTool.tsx');
  assert.match(tool, /o\.sections\?\.map\(\(sec\) => \(/);
  assert.match(tool, /\{sec\.label\}/);
  assert.match(tool, /sec\.bullets\.map\(\(b\) => \(/);
  for (const q of ['already have a website', 'PageSpeed', 'Business Profile', 'missed last month']) {
    assert.ok(searchSalesTool(q).objections.some((o) => o.id === 'site-working'), q);
  }
  for (const s of [...SITE_WORKING_FACTS, ...SITE_WORKING_BUILD, ...SITE_WORKING_CHECKS]) assert.ok(allVisibleCopy().includes(s), 'visible copy');
  assert.deepEqual([obj().answer, ...SITE_WORKING_FACTS, ...SITE_WORKING_BUILD, ...SITE_WORKING_CHECKS].filter((s) => /[–—]/.test(s)), []);
});
