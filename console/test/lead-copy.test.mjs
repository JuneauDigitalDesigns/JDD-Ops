// One-click copies on the lead card (Xander, 2026-11-18): the business name, email, Google rating
// and review count on Overview; each town chip and each trade that's on, on the Business tab.
//   - each copies exactly what it should: a town without its comma and state, the rating and the
//     count as bare numbers, a trade as shown;
//   - the same affordance as the phone's copy, with "Copied" for a moment;
//   - editing, toggling and removing still work: the copy is always a button of its own;
//   - copies are not in the lead's activity, like the phone (lead-activity-coverage names them).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { COPY_UI, ratingCopy, reviewCountCopy, townCopy, tradeCopy } from '../src/lib/leadCopy.ts';
import { CARD } from '../src/lib/lead-sales-ui-copy.ts';
// tsx compiles JSX to classic React.createElement calls (see brand-chrome.test.mjs).
globalThis.React = React;

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const code = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\r\n/g, '\n').replace(/\/\/[^\n]*|\{\/\*[\s\S]*?\*\/\}|\/\*[\s\S]*?\*\//g, '');
const def = (m) => m.default?.default ?? m.default;
const BusinessTab = def(await import('../src/components/leads/BusinessTab.tsx'));
const GoogleRatingField = def(await import('../src/components/leads/GoogleRatingField.tsx'));

test('a town copies without its comma and two-letter state', () => {
  assert.equal(townCopy('Kissimmee, FL'), 'Kissimmee');
  assert.equal(townCopy('Winter Garden, FL'), 'Winter Garden', 'a town of two words');
  assert.equal(townCopy('St. Cloud, FL'), 'St. Cloud');
  assert.equal(townCopy('Orlando'), 'Orlando', 'no state: as it is');
  assert.equal(townCopy('  Kissimmee ,  fl '), 'Kissimmee', 'spacing and case aside');
  // Only a comma and two letters is a state: anything else stays as typed.
  assert.equal(townCopy('Orlando, Florida'), 'Orlando, Florida');
  assert.equal(townCopy('Kissimmee FL'), 'Kissimmee FL');
});

test('the rating and the review count copy as bare numbers; a trade as shown', () => {
  assert.equal(ratingCopy(4.8), '4.8');
  assert.equal(ratingCopy(5), '5', 'as its box shows a whole rating');
  assert.equal(ratingCopy(undefined), null);
  assert.equal(reviewCountCopy(127), '127');
  assert.equal(reviewCountCopy(1204), '1204', 'no separators');
  assert.equal(reviewCountCopy(0), '0');
  assert.equal(reviewCountCopy(undefined), null);
  assert.equal(reviewCountCopy(-1), null);
  assert.equal(tradeCopy('Roofing'), 'Roofing');
  assert.equal(tradeCopy(' Gutter Cleaning '), 'Gutter Cleaning');
});

test('the words', () => {
  assert.deepEqual([COPY_UI.business, COPY_UI.email, COPY_UI.rating, COPY_UI.reviews], ['Copy business name', 'Copy email', 'Copy rating', 'Copy review count']);
  assert.equal(COPY_UI.value('Kissimmee'), 'Copy Kissimmee');
  assert.equal(CARD.copied, 'Copied', 'the phone\'s own word for the moment after');
  for (const s of [...Object.values(COPY_UI).filter((v) => typeof v === 'string'), COPY_UI.value('X')]) assert.ok(!/[–—]/.test(s), s);
});

test('the same affordance as the phone: its look, "Copied" for the same moment, and its click kept to itself', () => {
  const btn = code('components/leads/CopyButton.tsx');
  const modal = code('components/leads/LeadModal.tsx');
  const phoneClass = /onClick=\{copyPhone\}[\s\S]*?className="([^"]+)"/.exec(modal)[1];
  assert.match(btn, new RegExp(`className="flex shrink-0 ${phoneClass.replace(/^flex /, '').replace(/[[\]().]/g, '\\$&')}"`), 'the phone\'s classes');
  assert.match(btn, /\{copied \? CARD\.copied : <Copy size=\{11\} \/>\}/);
  assert.match(btn, /setTimeout\(\(\) => setCopied\(false\), 1600\);/);
  assert.match(modal, /setTimeout\(\(\) => setPhoneCopied\(false\), 1600\);/, 'the phone\'s moment is the same');
  assert.match(btn, /async function copy\(e: React\.MouseEvent\) \{\n\s+e\.stopPropagation\(\);/);
  assert.match(btn, /onPointerDown=\{\(e\) => e\.stopPropagation\(\)\}/);
  assert.match(btn, /await navigator\.clipboard\.writeText\(text\);/);
});

test('Overview: business name and email keep their click-to-edit, with the copy beside it', () => {
  const modal = code('components/leads/LeadModal.tsx');
  assert.match(modal, /onSave=\{\(v\) => \{ if \(v\) run\(\{ businessName: v \}\); \}\}\n\s+copy=\{\{ text: lead\.businessName, label: COPY_UI\.business \}\}/);
  assert.match(modal, /<EditField label="Email" value=\{lead\.email\}[^\n]*copy=\{\{ text: lead\.email, label: COPY_UI\.email \}\} \/>/);
  // The value is still the edit button; the copy is a separate button after it.
  assert.match(modal, /<button\n\s+type="button"\n\s+onClick=\{\(\) => \{ setDraft\(shown\); setEditing\(true\); \}\}[\s\S]{0,200}\{shown\}\n\s+<\/button>\n\s+\{copy\?\.text && <CopyButton text=\{copy\.text\} label=\{copy\.label\} \/>\}/);
  // Phone and Name: no new copy (the phone keeps its own).
  assert.ok(!/<EditField label="Name"[^\n]*copy=/.test(modal));
});

test('Overview: the rating and the count each have a copy button, only when there is a number', () => {
  const both = renderToStaticMarkup(React.createElement(GoogleRatingField, { rating: 4.8, count: 1204, onRating: () => {}, onCount: () => {} }));
  assert.match(both, /aria-label="Copy rating"/);
  assert.match(both, /aria-label="Copy review count"/);
  const none = renderToStaticMarkup(React.createElement(GoogleRatingField, { rating: undefined, count: undefined, onRating: () => {}, onCount: () => {} }));
  assert.ok(!/data-copy/.test(none), 'nothing to copy, no button');
  const field = code('components/leads/GoogleRatingField.tsx');
  assert.match(field, /\{ratingCopy\(rating\) && <CopyButton text=\{ratingCopy\(rating\)!\} label=\{COPY_UI\.rating\} \/>\}/);
  assert.match(field, /\{reviewCountCopy\(count\) && <CopyButton text=\{reviewCountCopy\(count\)!\} label=\{COPY_UI\.reviews\} \/>\}/);
});

test('Business tab: each town and each trade that\'s on has a copy; toggling and removing stay their own buttons', () => {
  const lead = {
    id: 'l1', receivedAt: 1, source: 'manual', stage: 'new', name: 'Sam', businessName: 'Sample Roofing Co', phone: '(407) 555-0100',
    planInterest: null, activity: [], trades: [{ kind: 'vertical', id: 'roofing' }, { kind: 'custom', label: 'Gutter Cleaning' }],
    mainTown: 'Kissimmee, FL', serviceTowns: ['Winter Garden, FL', 'Orlando'],
  };
  const html = renderToStaticMarkup(React.createElement(BusinessTab, { lead, onPatch: () => {} }));
  const labels = [...html.matchAll(/data-copy="" title="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(labels, ['Copy Roofing', 'Copy Gutter Cleaning', 'Copy Kissimmee', 'Copy Winter Garden', 'Copy Orlando']);
  assert.ok(!labels.includes('Copy HVAC'), 'a trade that is off has no copy');
  // The trade chip is still the toggle, a whole button; the copy comes after it, never inside it.
  assert.match(html, /<span data-copy-chip="" class="inline-flex items-center gap-1"><button type="button" aria-pressed="true"[^>]*>Roofing<\/button><button type="button" data-copy=""/);
  assert.match(html, /<button type="button" aria-pressed="false"[^>]*>HVAC<\/button>/, 'off chips unchanged');
  // A typed-in trade: its chip is still the remove; the copy is beside it.
  assert.match(html, /<span data-copy-chip=""[^>]*><button type="button" aria-pressed="true"[^>]*>Gutter Cleaning <svg[\s\S]*?<\/button><button type="button" data-copy=""/);
  // Towns: the copy sits before the remove ×, which still removes.
  assert.match(html, />Winter Garden, FL<button type="button" data-copy=""[^>]*title="Copy Winter Garden"[\s\S]*?<\/button><button type="button" aria-label="Towns: Winter Garden, FL"/);
  assert.match(html, /title="Copy Kissimmee"[\s\S]*?<\/button><button type="button" aria-label="Towns: Kissimmee, FL"/);
  const tab = code('components/leads/BusinessTab.tsx');
  assert.match(tab, /<CopyButton text=\{townCopy\(t\.value\)\} label=\{COPY_UI\.value\(townCopy\(t\.value\)\)\} \/>/);
  assert.match(tab, /<CopyButton text=\{tradeCopy\(label\)\} label=\{COPY_UI\.value\(tradeCopy\(label\)\)\} \/>/);
});
