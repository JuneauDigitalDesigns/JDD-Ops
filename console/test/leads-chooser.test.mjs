// /leads (Xander, 2026-11-18): the two strips were tiny and tucked into the top left. Now two
// squarer cards, centred, each mostly its picture: Live Leads a small preview of the board itself,
// Client Lead Cards a stack of green client cards filling its space.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
// Line endings normalised on read: a Windows checkout has CRLF (git autocrlf), and patterns here expect \n.
const CHOOSER = readFileSync(join(SRC, 'components/leads/LeadsChooser.tsx'), 'utf8').replace(/\r\n/g, '\n');

test('two squarer cards, centred in the page', () => {
  assert.match(CHOOSER, /<div data-chooser="" className="flex flex-1 flex-wrap content-center items-center justify-center gap-7 py-6">/);
  assert.match(CHOOSER, /className="flex min-h-full w-full flex-col px-6 py-6 md:px-8"/, 'the area under the header is all theirs');
  assert.match(CHOOSER, /className="group flex aspect-\[9\/10\] w-\[min\(360px,100%\)\] flex-col gap-4 rounded-\[20px\]/);
  assert.equal((CHOOSER.match(/\{card\(\n\s+'(live|clients)',/g) ?? []).length, 2);
  assert.ok(!/max-w-\[880px\]/.test(CHOOSER), 'not the old strip row');
});

test('Live Leads shows the board: its five columns, with the real leads in each', () => {
  assert.match(CHOOSER, /const perStage = Object\.fromEntries\(LEAD_STAGES\.map\(\(s\) => \[s, live\.filter\(\(l\) => l\.stage === s\)\.length\]\)\)/);
  // Before the leads answer, empty columns that fill in place (2026-11-27, no shift on load).
  assert.match(CHOOSER, /const drawn = leads === null \? EMPTY : live\.length > 0 \? perStage : SAMPLE;/);
  assert.match(CHOOSER, /<span data-chooser-art="board" className="grid w-full grid-cols-5 gap-1\.5">\s*\{LEAD_STAGES\.map/);
  assert.match(CHOOSER, /\{BOARD\.stage\[s\]\}/, 'each column named as the board names it');
  assert.match(CHOOSER, /Array\.from\(\{ length: Math\.min\(drawn\[s\], 4\) \}/);
});

test('Client Lead Cards is a stack of green client cards filling its space', () => {
  const art = CHOOSER.slice(CHOOSER.indexOf('const clientArt'), CHOOSER.indexOf('return (', CHOOSER.indexOf('const clientArt')));
  assert.match(art, /data-chooser-art="clients" className="relative block h-full w-full"/);
  assert.match(art, /width: '78%', height: '66%'/);
  assert.match(art, /borderColor: 'var\(--ok\)'/);
  assert.match(art, /linear-gradient\(var\(--ok-glow\), var\(--ok-glow\)\), var\(--panel\)/, 'the front card green, opaque');
  assert.match(art, /<Check size=\{14\} weight="bold" \/>/);
});
