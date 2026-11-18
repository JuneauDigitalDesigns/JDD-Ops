/**
 * The "Test-call the agent" step puts the prompt editor beside the instructions, tall.
 *
 * Shipped problem (Xander, 2026-11-18): the editor sat under all five steps at 300px, about 15
 * lines of a prompt that runs to hundreds, so tuning meant dragging the resize handle on every
 * visit. The step is now two columns: steps 1 to 4 on the left; step 5, a tall editor and the
 * versions list on the right; "You should hear" under both.
 *
 * Source-level: runbook-content.ts imports @jdd/schema at run time, which the tsx loader cannot
 * resolve (see runbook-gbp.ts).
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const CONSOLE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(CONSOLE, p), 'utf8').replace(/\r\n/g, '\n');
const RUNBOOK = read('src/lib/runbook-content.ts');
const TUNER = read('src/components/onboard/PromptTuner.tsx');
const BLOCKS = read('src/components/BlockView.tsx');

const voiceStep = () => {
  const start = RUNBOOK.indexOf('function voiceReviewPhase');
  const end = RUNBOOK.indexOf('\n}\n', start);
  assert.ok(start > 0 && end > start, 'voiceReviewPhase found');
  return RUNBOOK.slice(start, end);
};

test('steps 1 to 4 on the left; step 5 and the editor on the right; checks underneath', () => {
  const s = voiceStep();
  const split = s.indexOf("t: 'split'");
  const left = s.indexOf('left: [', split);
  const right = s.indexOf('right: [', left);
  const verify = s.indexOf("t: 'verify'", right);
  assert.ok(split > 0 && left > split && right > left && verify > right, 'split, left, right, then verify');

  const leftPart = s.slice(left, right);
  const rightPart = s.slice(right, verify);
  for (const step of ['Call from a phone', 'Confirm the greeting', 'Run a fake lead', 'Note anything off']) {
    assert.ok(leftPart.includes(step), `left column has: ${step}`);
  }
  assert.ok(leftPart.includes("label: 'Call this number'"), 'the number to call is on the left');
  assert.ok(rightPart.includes('Fix it in the editor below'), 'step 5 is on the right');
  assert.match(rightPart, /start: 5/, 'step 5 is numbered 5, not 1');
  assert.ok(rightPart.indexOf('Fix it in the editor below') < rightPart.indexOf("t: 'prompt-tuner'"), 'step 5 above the editor');
  assert.match(rightPart, /t: 'prompt-tuner', siteSlug: s\.slug, stacked: true/);
});

test('the stacked tuner opens tall and puts versions under the editor', () => {
  assert.match(TUNER, /stacked \? 'flex w-full flex-col gap-4'/, 'one column when stacked');
  const tall = TUNER.match(/stacked \? ' h-\[clamp\((\d+)px,/);
  assert.ok(tall, 'the stacked editor has a set height');
  assert.ok(Number(tall[1]) >= 500, `opens at least 500px tall, got ${tall?.[1]}`);
  assert.match(TUNER, /max-h-\[290px\]/, 'the versions list keeps its height');
});

test('BlockView renders split columns and numbers substeps from start', () => {
  assert.match(BLOCKS, /case 'split':/);
  assert.match(BLOCKS, /\(block\.start \?\? 1\) \+ i/);
  assert.match(BLOCKS, /stacked=\{block\.stacked\}/);
});
