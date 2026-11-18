// The lead card and the sales tool (Xander, 2026-11-18):
//   more room for Notes: the card is a fixed height and wider, and Notes takes the room it has left;
//   opening the tool: the card first grows a little, then the tool fades and slides in from the right;
//   closing with the tool's own close: the exact reverse;
//   clicking outside the card: everything closes at once, as before;
//   prefers-reduced-motion: every step at once.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  CARD_GROW_MS, TOOL_IN_S, TOOL_OUT_S, TOOL_SLIDE_PX, cardGrown, nextToolPhase, toolShown,
} from '../src/lib/salesToolMotion.ts';

// Line endings normalised on read: a Windows checkout has CRLF (git autocrlf), and patterns here expect \n.
const read = (rel) => readFileSync(fileURLToPath(new URL(`../src/${rel}`, import.meta.url)), 'utf8').replace(/\r\n/g, '\n');
const MODAL = read('components/leads/LeadModal.tsx');
const TOOL = read('components/leads/SalesTool.tsx');

/** Runs a sequence of events from closed and returns each phase reached. */
const run = (events, reduce = false) => {
  let p = 'closed';
  return events.map((e) => (p = nextToolPhase(p, e, reduce)));
};

test('opening: the card grows first, then the tool comes in', () => {
  assert.deepEqual(run(['open', 'grown']), ['growing', 'open']);
  assert.equal(cardGrown('growing'), true);
  assert.equal(toolShown('growing'), false, 'no tool while the card grows');
  assert.equal(toolShown('open'), true);
});

test('closing with the tool\'s own close: the reverse, the tool leaves first, then the card shrinks', () => {
  assert.deepEqual(run(['open', 'grown', 'close', 'gone']), ['growing', 'open', 'leaving', 'closed']);
  assert.equal(toolShown('leaving'), false, 'the tool animates out');
  assert.equal(cardGrown('leaving'), true, 'the card stays grown until the tool has gone');
  assert.equal(cardGrown('closed'), false);
});

test('the card\'s tab toggles, and a change of mind mid-way is honoured', () => {
  assert.deepEqual(run(['toggle', 'grown', 'toggle', 'gone']), ['growing', 'open', 'leaving', 'closed']);
  // Closed again before the tool came in: nothing to animate out.
  assert.deepEqual(run(['toggle', 'toggle']), ['growing', 'closed']);
  // A late "grown" after that does nothing.
  assert.deepEqual(run(['open', 'close', 'grown']), ['growing', 'closed', 'closed']);
  // Reopened while it was leaving: the card is still grown, so the tool comes straight back.
  assert.deepEqual(run(['open', 'grown', 'close', 'open']), ['growing', 'open', 'leaving', 'open']);
});

test('prefers-reduced-motion: open and close happen at once', () => {
  assert.deepEqual(run(['open'], true), ['open']);
  assert.deepEqual(run(['open', 'close'], true), ['open', 'closed']);
  assert.match(MODAL, /const reduceMotion = Boolean\(useReducedMotion\(\)\);/);
  assert.match(MODAL, /setToolPhase\(\(p\) => nextToolPhase\(p, e, reduceMotion\)\)/);
  // The card's growth and the tool's slot are motion-safe CSS transitions: none under reduced motion.
  assert.match(MODAL, /motion-safe:transition-\[height\] motion-safe:duration-200/);
  assert.match(MODAL, /motion-safe:transition-\[width,margin\] motion-safe:duration-200/);
  assert.match(TOOL, /initial=\{reduce \? false : \{ opacity: 0, x: TOOL_SLIDE_PX \}\}/);
  assert.match(TOOL, /exit=\{\{ opacity: 0, x: reduce \? 0 : TOOL_SLIDE_PX, transition: \{ duration: reduce \? 0 : TOOL_OUT_S/);
});

test('the card grows a little and its room opens beside it, in step; then the tool slides in from the right', () => {
  // The CSS durations are the machine's: duration-200 is CARD_GROW_MS.
  assert.equal(CARD_GROW_MS, 200);
  assert.match(MODAL, /toolOpen \? 'h-\[86vh\]' : 'h-\[80vh\]'/);
  assert.match(MODAL, /toolOpen \? 'ml-10 w-\[480px\]' : 'ml-0 w-0'/);
  assert.match(MODAL, /if \(toolPhase !== 'growing'\) return;\s*const t = setTimeout\(\(\) => tool\('grown'\), CARD_GROW_MS\);/);
  // Shown only when open; its exit, run by AnimatePresence, ends the close.
  assert.match(MODAL, /<AnimatePresence onExitComplete=\{\(\) => tool\('gone'\)\}>\s*\{toolShown\(toolPhase\) && \(/);
  assert.match(MODAL, /onClose=\{\(\) => tool\('close'\)\}/);
  assert.match(MODAL, /onClick=\{\(\) => tool\('toggle'\)\}/);
  // In from the right, out to the right.
  assert.ok(TOOL_SLIDE_PX > 0 && TOOL_IN_S > 0 && TOOL_OUT_S > 0);
  assert.match(TOOL, /animate=\{\{ opacity: 1, x: 0, transition: \{ duration: reduce \? 0 : TOOL_IN_S/);
});

test('clicking outside the card still closes everything at once', () => {
  // The backdrop closes the lead itself (the modal unmounts): it never runs the tool's close.
  assert.match(MODAL, /<div\s+className="absolute inset-0"\s+style=\{\{ background: 'rgba\(20,18,12,0\.42\)', backdropFilter: 'blur\(2px\)' \}\}\s+onClick=\{tryClose\}/);
  assert.match(MODAL, /function tryClose\(\) \{\s*if \(notesDirtyRef\.current\) \{ setCloseBlocked\(true\); return; \}\s*onClose\(\);/);
  assert.ok(!/onClick=\{tryClose\}[^\n]*tool\(/.test(MODAL));
});

test('more room for Notes: a fixed, wider card, and Notes takes what is left, with or without the tool', () => {
  assert.match(MODAL, /max-w-\[920px\] flex-1/);
  // Since 2026-11-18 Notes runs across the card's bottom: test/lead-card-notes-layout.test.mjs.
  assert.match(MODAL, /<div className="flex min-h-0 flex-1 flex-col gap-5">\s*<div className="grid grid-cols-2 gap-x-5">/);
  assert.match(MODAL, /<section data-lead-notes="" className="flex min-h-\[200px\] flex-1 flex-col">\s*<h3 className="meta mb-2">Notes<\/h3>/);
  assert.match(MODAL, /<NotesEditor\s+key=\{lead\.id\}\s+leadId=\{lead\.id\}\s+value=\{lead\.notes\}\s+grow\s/);
});
