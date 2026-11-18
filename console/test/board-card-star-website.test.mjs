// The small board card's top right (Xander, 2026-11-18):
//   - under the plan name, a line saying exactly "Website" when the card's website field has a
//     value and "No website" when it's empty, following an edit;
//   - a star just right of the plan marking a top contender: outline when off, filled when on, a
//     button of its own (aria-pressed, "Top contender") that toggles the star and never opens the
//     card, saved on the lead and recorded in its activity.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BOARD } from '../src/lib/lead-board-copy.ts';
import { parseSalesFields } from '../src/lib/leadSalesInput.ts';
import { ACTIVITY_TEXT } from '../src/lib/leadActivity.ts';
// tsx compiles JSX to classic React.createElement calls (see brand-chrome.test.mjs).
globalThis.React = React;

const SRC = fileURLToPath(new URL('../src', import.meta.url));
// Line endings normalised on read: a Windows checkout has CRLF (git autocrlf), and patterns here expect \n.
const read = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
const { LeadFace, StarToggle, hasWebsite } = await import('../src/components/leads/LeadCard.tsx');

const lead = (extra = {}) => ({
  id: '11111111-1111-4111-8111-111111111111', receivedAt: 1, source: 'manual', stage: 'new', name: 'Sam',
  businessName: 'Sample Roofing Co', phone: '(407) 555-0100', planInterest: 'growth', activity: [], ...extra,
});
const face = (l, extras = {}) => renderToStaticMarkup(React.createElement(LeadFace, { lead: l, extras }));
const line = (html) => /<span data-website-line="[^"]*"[^>]*>([^<]*)<\/span>/.exec(html)?.[1];

test('the words are exactly "Website", "No website" and "Top contender"', () => {
  assert.equal(BOARD.website, 'Website');
  assert.equal(BOARD.noWebsite, 'No website');
  assert.equal(BOARD.topContender, 'Top contender');
});

test('the Website line follows the card\'s website field, both states, and an edit', () => {
  assert.equal(line(face(lead({ websiteUrl: 'https://rivera.example.com/' }))), 'Website');
  assert.equal(line(face(lead({ websiteUrl: null }))), 'No website');
  assert.equal(line(face(lead({}))), 'No website');
  assert.equal(line(face(lead({ websiteUrl: '   ' }))), 'No website', 'blank is empty');
  // An edit is a new lead object on the board (LeadsView's patch merges it at once): the line
  // reads the field, nothing cached.
  const before = lead({ websiteUrl: null });
  const after = { ...before, websiteUrl: 'https://rivera.example.com/' };
  assert.equal(line(face(before)), 'No website');
  assert.equal(line(face(after)), 'Website');
  assert.equal(hasWebsite({ websiteUrl: 'x' }), true);
  // The face as reorganised on 2026-11-18 (mockup approved): the star right after the business name;
  // bottom right, the Website line directly over the plan.
  const html = face(lead({ websiteUrl: 'https://a.example' }), { onToggleStar: () => {} });
  const name = html.indexOf('>Sample Roofing Co</span>');
  assert.ok(name > 0 && html.indexOf('data-star') > name && html.indexOf('data-star') < html.indexOf('</h3>'), 'the star right after the name');
  const plan = html.slice(html.indexOf('data-card-plan'));
  assert.ok(plan.indexOf('data-website-line') >= 0 && plan.indexOf('data-website-line') < plan.indexOf('Growth'), 'Website over the plan');
  assert.ok(html.indexOf('data-card-plan') > html.indexOf('data-card-corner'), 'at the bottom, after the top row');
});

test('the star: an outline when off, filled when on, a pressed toggle named "Top contender"', () => {
  const off = face(lead({ starred: false }), { onToggleStar: () => {} });
  const on = face(lead({ starred: true }), { onToggleStar: () => {} });
  assert.match(off, /<button type="button" data-star="" aria-pressed="false" aria-label="Top contender"/);
  assert.match(on, /<button type="button" data-star="" aria-pressed="true" aria-label="Top contender"/);
  // Phosphor draws a filled star and an outline star as different paths.
  const svg = (h) => /data-star=""[\s\S]*?(<svg[\s\S]*?<\/svg>)/.exec(h)[1];
  assert.notEqual(svg(off).replace(/style="[^"]*"/, ''), svg(on).replace(/style="[^"]*"/, ''));
  // Where nothing can toggle it (Client Lead Cards, the drag overlay), a starred lead still shows
  // its star, not as a button; an unstarred one shows nothing.
  assert.ok(!/data-star/.test(face(lead({ starred: false }))));
  assert.match(face(lead({ starred: true })), /<span data-star="" aria-label="Top contender"/);
});

test('toggling the star never opens the card or starts a drag, by mouse or by keyboard', () => {
  let toggled = 0;
  const el = StarToggle({ starred: false, onToggle: () => { toggled += 1; } });
  const event = (key) => {
    const e = { key, stopped: false, prevented: false };
    e.stopPropagation = () => { e.stopped = true; };
    e.preventDefault = () => { e.prevented = true; };
    return e;
  };
  // The card underneath opens on click and on Enter or Space, and drags from a pointer press: the
  // star keeps all three to itself.
  const press = event();
  el.props.onPointerDown(press);
  assert.ok(press.stopped, 'a press on the star starts no drag');
  const click = event();
  el.props.onClick(click);
  assert.ok(click.stopped, 'the click stays on the star');
  assert.equal(toggled, 1);
  for (const key of ['Enter', ' ']) {
    const k = event(key);
    el.props.onKeyDown(k);
    assert.ok(k.stopped && k.prevented, `${JSON.stringify(key)} stays on the star`);
  }
  assert.equal(toggled, 3);
  const tab = event('Tab');
  el.props.onKeyDown(tab);
  assert.ok(!tab.stopped && toggled === 3, 'other keys pass');
  // The card itself opens on click and Enter (LeadCard): that is what the star stops.
  assert.match(read('components/leads/LeadCard.tsx'), /onClick=\{onOpen\}/);
});

test('the star is saved on the lead, survives a move, and is in its activity', () => {
  const base = lead({ starred: false });
  const on = parseSalesFields({ starred: true }, base);
  assert.ok(on.ok);
  assert.equal(on.patch.starred, true);
  assert.deepEqual(on.activity.map((a) => a.text), [ACTIVITY_TEXT.starOn]);
  assert.equal(ACTIVITY_TEXT.starOn, 'Marked as a top contender');
  const off = parseSalesFields({ starred: false }, { ...base, starred: true });
  assert.deepEqual(off.activity.map((a) => a.text), ['Top contender mark removed']);
  assert.deepEqual(parseSalesFields({ starred: true }, { ...base, starred: true }).activity, [], 'unchanged: no line');
  assert.equal(parseSalesFields({ starred: 'yes' }, base).ok, false);
  // The store writes it, and a stage move only sets the stage: the star rides along.
  const queue = read('lib/leadQueue.ts');
  assert.match(queue, /if \(patch\.starred !== undefined\) next\.starred = patch\.starred;/);
  // patchLead starts from the whole stored lead (readLead spreads it), so a field a patch leaves out
  // is kept as it was.
  assert.match(queue, /const next: QueuedLead = \{\n {4}\.\.\.readLead\(prev\),/);
  assert.match(queue, /function readLead\(item: QueuedLead\): QueuedLead \{\n {2}return \{ \.\.\.item,/);
  // The board toggles it through the same PATCH as every card write.
  assert.match(read('components/leads/LeadsView.tsx'), /onToggleStar: \(\) => patch\(lead\.id, \{ starred: !lead\.starred \}\)/);
});
