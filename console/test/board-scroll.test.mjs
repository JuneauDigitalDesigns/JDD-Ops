// The Live Leads board's drag, decided by Xander on 2026-11-18 ("columns that scroll on their own"):
//   - the board fits the window height, and each column scrolls its own cards;
//   - every column is full height at all times, so a card can be dropped on any column whatever the
//     scroll of the column it came from (the bug: from the bottom of a long column, the short columns
//     ended far above the pointer and took no drop);
//   - while dragging, near the top or bottom of a column scrolls that column, and near the left or
//     right of the board scrolls the board.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EDGE_PX, MAX_STEP_PX, edgeScrollStep } from '../src/lib/boardAutoScroll.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
// Line endings normalised on read: a Windows checkout has CRLF (git autocrlf), and patterns here expect \n.
const code = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\r\n/g, '\n').replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');

test('edge scrolling: still in the middle, up near the top, down near the bottom, faster closer in', () => {
  // A column from 100 to 700.
  assert.equal(edgeScrollStep(400, 100, 700), 0);
  assert.equal(edgeScrollStep(100 + EDGE_PX, 100, 700), 0, 'the band starts inside the edge');
  assert.equal(edgeScrollStep(700 - EDGE_PX, 100, 700), 0);
  assert.ok(edgeScrollStep(120, 100, 700) < 0, 'near the top scrolls up');
  assert.ok(edgeScrollStep(680, 100, 700) > 0, 'near the bottom scrolls down');
  assert.ok(Math.abs(edgeScrollStep(105, 100, 700)) > Math.abs(edgeScrollStep(150, 100, 700)), 'closer is faster');
  assert.equal(edgeScrollStep(100, 100, 700), -MAX_STEP_PX, 'at the edge: full speed');
  assert.equal(edgeScrollStep(60, 100, 700), -MAX_STEP_PX, 'past the edge: full speed, no more');
  assert.equal(edgeScrollStep(760, 100, 700), MAX_STEP_PX);
  // A very short container still has a middle that doesn't scroll.
  assert.equal(edgeScrollStep(150, 100, 200), 0);
  assert.ok(edgeScrollStep(105, 100, 200) < 0 && edgeScrollStep(195, 100, 200) > 0);
});

test('the board fits the window and each column is full height, scrolling its own cards', () => {
  const board = code('components/leads/LeadBoard.tsx');
  // The column: full height, the droppable itself (so its empty space takes a drop).
  assert.match(board, /ref=\{setNodeRef\}\n\s+data-board-column=\{stage\}\n\s+className="flex h-full min-h-0 min-w-\[236px\] flex-1 flex-col/);
  // Its cards scroll inside it.
  assert.match(board, /<div data-col-scroll="" className="no-scrollbar flex min-h-0 flex-1 flex-col gap-\[9px\] overflow-y-auto p-2\.5">/);
  // The row of columns: the height left under the Site builds strip (2026-11-27), scrolling sideways.
  assert.match(board, /<div className="flex h-full min-h-0 flex-col">[\s\S]{0,200}<SiteBuildsStrip/);
  assert.match(board, /<div ref=\{boardRef\} data-board="" className="flex min-h-0 flex-1 items-stretch gap-3 overflow-x-auto pb-3">/);
  // The page gives the board the window's remaining height: no page scroll around it.
  const view = code('components/leads/LeadsView.tsx');
  assert.match(view, /<div className="relative z-10 flex h-full flex-col">/);
  assert.match(view, /<div className="flex min-h-0 flex-1 flex-col">\n\s+<div className="flex min-h-0 w-full flex-1 flex-col px-6 pt-6 pb-3 md:px-8">/);
  assert.match(view, /<div data-board-area="" aria-busy=\{loading \|\| undefined\} className="min-h-0 flex-1">/);
});

test('a card from the bottom of a long column drops into a short one: the droppable under the pointer wins', async () => {
  const { closestCorners } = await import('@dnd-kit/core');
  const { boardCollision } = await import('../src/lib/boardCollision.ts');
  // Measured from a real drag at 1500 x 900 (headless Edge, sample leads): New scrolled to its
  // bottom, its last card held low in Contacted, under Contacted's two cards.
  const rect = (left, top, right, bottom) => ({ left, top, right, bottom, width: right - left, height: bottom - top });
  const rects = new Map([
    ['new', rect(33, 170, 367, 876)],
    ['card-held', rect(44, 737, 356, 863)], // the held card's own slot, back in New
    ['card-new-2', rect(44, 600, 356, 726)],
    ['contacted', rect(381, 170, 714, 876)],
    ['card-c1', rect(392, 232, 703, 358)],
    ['card-c2', rect(392, 370, 703, 496)],
  ]);
  const args = (x, y) => ({
    active: { id: 'card-held' },
    collisionRect: rect(x - 157, y - 63, x + 80, y + 62),
    droppableRects: rects,
    droppableContainers: [...rects.keys()].map((id) => ({ id, data: { current: null }, disabled: false })),
    pointerCoordinates: { x, y },
  });
  // The bug, as dnd-kit's corner rule alone scores it: the held card's own slot is "closest".
  assert.equal(closestCorners(args(547, 800))[0].id, 'card-held');
  // Under the pointer: Contacted.
  assert.equal(boardCollision(args(547, 800))[0].id, 'contacted');
  // Over a card, that card, so a column still reorders.
  assert.equal(boardCollision(args(547, 300))[0].id, 'card-c1');
  assert.equal(boardCollision(args(200, 650))[0].id, 'card-new-2');
  // In the gap between two columns, the nearest, as before.
  assert.ok(boardCollision(args(374, 500)).length > 0);
  assert.match(code('components/leads/LeadBoard.tsx'), /collisionDetection=\{boardCollision\}/);
});

test('while a card is dragged, the column under the pointer and the board scroll at their edges', () => {
  const board = code('components/leads/LeadBoard.tsx');
  // dnd-kit's own auto-scroll only scrolls the containers around where the drag began, so it is off
  // and this loop runs instead; droppables are re-measured as they scroll.
  assert.match(board, /autoScroll=\{false\}/);
  assert.match(board, /measuring=\{\{ droppable: \{ strategy: MeasuringStrategy\.Always \} \}\}/);
  const loop = board.slice(board.indexOf('const boardRef'), board.indexOf('const activeLead'));
  assert.match(loop, /if \(!activeId\) return;/, 'only during a drag');
  assert.match(loop, /board\.scrollLeft \+= edgeScrollStep\(pointer\.x, b\.left, b\.right\)/);
  assert.match(loop, /querySelectorAll<HTMLElement>\('\[data-board-column\]'\)\]\.find\(\(c\) => \{\n\s+const r = c\.getBoundingClientRect\(\);\n\s+return pointer!\.x >= r\.left && pointer!\.x <= r\.right;/);
  assert.match(loop, /list\.scrollTop \+= edgeScrollStep\(pointer\.y, r\.top, r\.bottom\)/);
  assert.match(loop, /cancelAnimationFrame\(frame\);\n\s+window\.removeEventListener\('pointermove', onMove\);/, 'stops when the drag ends');
});
