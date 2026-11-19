// Copy generation for service and town pages (2026-11-18).
//
// _e2e_test_starter: every run failed servicePages and townPages with "No copy returned.". Claude
// Opus 5 thinks before it writes, each call was capped at 4000 output tokens, and the chunk holding
// those two sections (11 service pages, 3 town pages) spent all 4000 thinking. The reply was a lone
// thinking block, stop_reason "max_tokens". Given room, the same chunk took 23,092 tokens and
// 290 s. Both measurements are recorded in test/fixtures/anthropic/copy-chunk-starter.json.
//
// Fixed in generate-copy: each call is streamed with room (COPY_MAX_TOKENS), a cut-off reply says
// so, its usage is counted even when it fails, and a heartbeat line keeps the Prompt stage's 90 s
// watchdog from giving up on a long call.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { COPY_MAX_TOKENS, COPY_HEARTBEAT_MS, COPY_REFUSAL, COPY_CALL_TEXT, copyReplyText } from '../src/lib/copy-brief/copy-call.ts';
import { readCopyStream } from '../src/lib/copy-brief/read-copy-stream.ts';
import { estimateCost, modelOption } from '../src/lib/model-pricing.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');
const REC = JSON.parse(read('test/fixtures/anthropic/copy-chunk-starter.json'));

/** A reply shaped as the recording says: its stop reason, its block types, its usage. */
const reply = (r, text = '{}') => ({
  stop_reason: r.stop_reason,
  content: r.content_types.map((type) => (type === 'text' ? { type, text } : { type, thinking: '' })),
  usage: r.usage,
});

test('the exact case: the 4000-token reply is reported as cut off, not as "No copy returned."', () => {
  const at4000 = REC.at4000;
  assert.equal(at4000.request.max_tokens, 4000);
  assert.deepEqual(at4000.content_types, ['thinking'], 'every token went on thinking');
  assert.throws(() => copyReplyText(reply(at4000)), (e) => e.message === COPY_CALL_TEXT.cutOff(4000));
  assert.equal(COPY_CALL_TEXT.cutOff(4000), 'The reply hit its length limit (4,000 tokens) before the copy was written.');
});

test('the exact case: the ceiling has room for what that chunk really used', () => {
  const big = REC.at32000;
  assert.equal(big.stop_reason, 'end_turn');
  assert.deepEqual(big.parsed, { servicePages_items: 11, townPages_items: 3 });
  assert.ok(COPY_MAX_TOKENS >= 2 * big.usage.output_tokens, `${COPY_MAX_TOKENS} leaves room over ${big.usage.output_tokens}`);
  assert.equal(copyReplyText(reply(big, '{"servicePages":{"items":[]}}')), '{"servicePages":{"items":[]}}');
});

test('the stop reason is read before the content', () => {
  assert.throws(() => copyReplyText({ stop_reason: 'refusal', content: [{ type: 'text', text: '{}' }] }), (e) => e.message === COPY_REFUSAL);
  assert.throws(() => copyReplyText({ stop_reason: 'max_tokens', content: [{ type: 'text', text: '{"half' }], usage: { output_tokens: 64000 } }),
    (e) => e.message === COPY_CALL_TEXT.cutOff(64000), 'a half-written reply is never parsed as copy');
  assert.throws(() => copyReplyText({ stop_reason: 'end_turn', content: [{ type: 'thinking' }] }), (e) => e.message === 'No copy returned.');
});

test('the route streams each call with the ceiling, counts usage first, and keeps the stream alive', () => {
  const s = read('src/app/api/build/generate-copy/route.ts');
  assert.doesNotMatch(s, /max_tokens: 4000/);
  assert.match(s, /client\.messages\.stream\(\{\s*model: modelId,\s*max_tokens: COPY_MAX_TOKENS,[\s\S]*?\}\)\.finalMessage\(\);/);
  const ask = s.slice(s.indexOf('const ask = async'), s.indexOf('const firstText'));
  assert.ok(ask.indexOf("send({ type: 'usage'") < ask.indexOf('copyReplyText(res)'), 'a failed call is still counted in the run\'s cost');
  assert.match(s, /const heartbeat = setInterval\(\(\) => \(closed \? clearInterval\(heartbeat\) : send\(\{ type: 'heartbeat' \}\)\), COPY_HEARTBEAT_MS\);/);
  assert.match(s.slice(s.indexOf('const finish = () => {')), /^const finish = \(\) => \{\s*if \(closed\) return;\s*closed = true;\s*clearInterval\(heartbeat\);/);
  assert.match(s, /try \{\s*controller\.enqueue\([^;]*;\s*\} catch \{\s*closed = true;\s*\}/, 'a gone reader stops the writes instead of throwing');
});

test('the heartbeat beats well inside both readers\' 90 s watchdog, and they skip it', async () => {
  for (const f of ['src/components/wizard/prompt/RunControls.tsx', 'src/lib/copy-brief/read-copy-stream.ts']) {
    const idle = Number(read(f).match(/const IDLE_TIMEOUT_MS = ([\d_]+);/)[1].replace(/_/g, ''));
    assert.ok(COPY_HEARTBEAT_MS * 3 <= idle, `${f}: ${COPY_HEARTBEAT_MS} ms beats at least three times in ${idle} ms`);
  }
  const lines = [{ type: 'start', chunks: 1 }, { type: 'heartbeat' }, { type: 'heartbeat' }, { type: 'done', generated: { hero: { headline: 'x' } } }];
  const res = new Response(lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  assert.deepEqual(await readCopyStream(res), { generated: { hero: { headline: 'x' } } });
});

test('the run estimate counts thinking: close to the measured starter run', () => {
  const measured = 2139 + REC.at32000.usage.output_tokens; // brand + headers, then service + town pages
  const est = estimateCost(modelOption('claude-opus-5'), 8855, 2);
  assert.ok(Math.abs(est.estOutputTokens - measured) / measured < 0.25, `${est.estOutputTokens} vs ${measured} measured`);
});
