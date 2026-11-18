// The lead card's Business tab (Xander, 2026-11-18): a service can be clicked and edited after it's
// been added, and the social pages can be reordered, by dragging or by keyboard.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { movedPages, SOCIAL_UI } from '../src/lib/leadSocialPages.ts';
import { CARD } from '../src/lib/lead-sales-ui-copy.ts';
// tsx compiles JSX to classic React.createElement calls (see brand-chrome.test.mjs).
globalThis.React = React;

const SRC = fileURLToPath(new URL('../src', import.meta.url));
// Line endings normalised on read: a Windows checkout has CRLF (git autocrlf), and patterns here expect \n.
const TAB = readFileSync(join(SRC, 'components/leads/BusinessTab.tsx'), 'utf8').replace(/\r\n/g, '\n');
const mod = await import('../src/components/leads/BusinessTab.tsx');
const BusinessTab = mod.default?.default ?? mod.default;

const lead = {
  id: 'l1', receivedAt: 1, source: 'manual', stage: 'new', name: 'Sam', businessName: 'Sample Roofing Co', phone: '(407) 555-0100',
  planInterest: null, activity: [], services: ['Roof Repair', 'Gutters'],
  socialPages: [{ platform: 'facebook', url: 'https://www.facebook.com/a' }, { platform: 'instagram', url: 'https://www.instagram.com/a' }],
};

test('a social page moves to any place, the others keeping their order', () => {
  const p = ['a', 'b', 'c', 'd'];
  assert.deepEqual(movedPages(p, 0, 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(movedPages(p, 3, 0), ['d', 'a', 'b', 'c']);
  assert.deepEqual(movedPages(p, 1, 1), p);
  assert.deepEqual(movedPages(p, 0, -1), p, 'nowhere above the top');
  assert.deepEqual(movedPages(p, 3, 4), p, 'nowhere below the bottom');
});

test('each saved page has a handle to drag, or to move with the up and down keys; the focus follows the page', () => {
  const html = renderToStaticMarkup(React.createElement(BusinessTab, { lead, onPatch: () => {} }));
  assert.match(html, /<button type="button" draggable="true" aria-label="Move Facebook" title="Drag to reorder, or press the up and down arrow keys"/);
  assert.match(html, /aria-label="Move Instagram"/);
  assert.equal(SOCIAL_UI.move('Facebook'), 'Move Facebook');
  assert.match(TAB, /if \(e\.key === 'ArrowUp'\) \{ e\.preventDefault\(\); movePage\(i, i - 1\); \}/);
  assert.match(TAB, /if \(e\.key === 'ArrowDown'\) \{ e\.preventDefault\(\); movePage\(i, i \+ 1\); \}/);
  assert.match(TAB, /function movePage\(from: number, to: number\) \{\s*if \(to < 0 \|\| to >= pages\.length \|\| from === to\) return;\s*focusHandle\.current = to;\s*savePages\(movedPages\(pages, from, to\)\);/);
  assert.match(TAB, /onDrop=\{\(e\) => \{ e\.preventDefault\(\); if \(dragFrom !== null\) movePage\(dragFrom, i\);/);
  // Keyed by the page, so a move doesn't remount its row.
  assert.match(TAB, /key=\{`\$\{p\.platform\}\|\$\{p\.url\}`\}/);
  // One page alone has nothing to reorder.
  const one = renderToStaticMarkup(React.createElement(BusinessTab, { lead: { ...lead, socialPages: [lead.socialPages[0]] }, onPatch: () => {} }));
  assert.ok(!/aria-label="Move /.test(one));
});

test('a service opens for editing when clicked, and saves renamed where it stands', () => {
  const html = renderToStaticMarkup(React.createElement(BusinessTab, { lead, onPatch: () => {} }));
  assert.equal((html.match(/title="Edit service"/g) ?? []).length, 2);
  assert.equal(CARD.editService, 'Edit service');
  assert.match(TAB, /if \(e\.key === 'Enter'\) \{ e\.preventDefault\(\); commit\(\); \}/);
  assert.match(TAB, /if \(e\.key === 'Escape'\) \{ e\.preventDefault\(\); setEditing\(false\); setDraft\(value\); \}/);
  // A typed service is renamed in place (the trail says "Service renamed"); a scanned one is put
  // aside and the edited name kept as typed; a name another service has is refused.
  assert.match(TAB, /if \(from === 'card'\) onPatch\(\{ services: typed\.map\(\(s\) => \(same\(s, old\) \? next : s\)\) \}\);/);
  assert.match(TAB, /else onPatch\(\{ scanDismissed: dismiss\(`service:\$\{old\}`\), services: \[\.\.\.typed, next\] \}\);/);
  assert.match(TAB, /if \(view\.services\.some\(\(s\) => same\(s\.value, next\) && !same\(s\.value, old\)\)\) return;/);
  // A blank or unchanged name saves nothing.
  assert.match(TAB, /if \(v && v !== value\) onRename\(v\);/);
});
