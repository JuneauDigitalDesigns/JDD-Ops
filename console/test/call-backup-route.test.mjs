/**
 * `/api/voice/no-answer` (jdd-ops/lib/site-routes/no-answer.route.ts): what a caller gets when the
 * AI receptionist can't take the call.
 *
 * Until 2026-12-10 there were two ways to lose one. Retell refusing the call played "We are unable
 * to connect your call" and hung up. And a call Retell accepted but never answered (its
 * concurrency limit is 20) was dropped in silence, because the AI leg had no `action`.
 *
 * The real route and the real NextRequest. Retell is the only double.
 */
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

register('./helpers/next-from-console.mjs', import.meta.url);
const { POST } = await import('../../lib/site-routes/no-answer.route.ts');
const { NextRequest } = await import('next/server');

const OWNER = '+14075550199';
const realFetch = globalThis.fetch;
let retell;

beforeEach(() => {
  Object.assign(process.env, {
    RETELL_API_KEY: 'key_test',
    RETELL_AGENT_ID: 'agent_test',
    CLIENT_FORWARD_PHONE: '(407) 555-0199',
    TWILIO_NUMBER: '+14075550100',
  });
  delete process.env.RETELL_SIP_DOMAIN;
  retell = { calls: 0, signal: null, answer: () => Response.json({ call_id: 'call_abc' }, { status: 201 }) };
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), 'https://api.retellai.com/v2/register-phone-call');
    retell.calls++;
    retell.signal = init.signal;
    return retell.answer();
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

async function hop(status, leg) {
  const url = `https://acme.vercel.app/api/voice/no-answer${leg ? `?leg=${leg}` : ''}`;
  const body = new URLSearchParams({ DialCallStatus: status, From: '+12075550111', To: '+14075550100' });
  const res = await POST(new NextRequest(url, { method: 'POST', body }));
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/xml/);
  return res.text();
}

const ringsOwner = (xml) => {
  assert.match(xml, new RegExp(`<Number>\\${OWNER}</Number>`));
  assert.match(xml, /callerId="\+14075550100"/);
  assert.match(xml, /action="https:\/\/acme\.vercel\.app\/api\/voice\/no-answer\?leg=owner"/);
  assert.doesNotMatch(xml, /<Say>/);
};

test('the owner did not pick up: the AI, with somewhere to go if it fails', async () => {
  const xml = await hop('no-answer');
  assert.match(xml, /<Sip>sip:call_abc@sip\.retellai\.com<\/Sip>/);
  assert.match(xml, /<Dial timeout="20" action="https:\/\/acme\.vercel\.app\/api\/voice\/no-answer\?leg=ai" method="POST">/);
});

test('Retell refuses, errors, or answers nonsense: the owner’s phone, not a hang-up', async () => {
  for (const answer of [
    () => new Response('full', { status: 429 }),
    () => new Response('down', { status: 500 }),
    () => Response.json({}),
    () => { throw new Error('network'); },
  ]) {
    retell.answer = answer;
    ringsOwner(await hop('no-answer'));
  }
});

test('Retell hanging is cut off before Twilio gives up on the request', async () => {
  await hop('no-answer');
  assert.ok(retell.signal instanceof AbortSignal, 'the request to Retell has no time limit');
});

test('the AI never picked up: the owner’s phone, and Retell is not asked again', async () => {
  for (const status of ['no-answer', 'busy', 'failed']) ringsOwner(await hop(status, 'ai'));
  assert.equal(retell.calls, 0);
});

test('the backup ring is long enough for the owner’s voicemail', async () => {
  const seconds = Number(/<Dial timeout="(\d+)"/.exec(await hop('failed', 'ai'))[1]);
  assert.ok(seconds >= 30, `${seconds}s would hang up before voicemail answers`);
});

test('a leg that connected ends the call', async () => {
  for (const leg of [undefined, 'ai', 'owner']) {
    assert.equal((await hop('completed', leg)).replace(/<\?xml.*?\?>/, ''), '<Response></Response>');
  }
});

test('it can’t go round in circles: the backup ring is the last', async () => {
  const xml = await hop('no-answer', 'owner');
  assert.doesNotMatch(xml, /<Dial/);
  assert.match(xml, /We are unable to connect your call at this time\./);
});

test('no agent on this site: still the owner’s phone', async () => {
  delete process.env.RETELL_AGENT_ID;
  ringsOwner(await hop('no-answer'));
});

test('no owner’s number either: the caller is told', async () => {
  delete process.env.CLIENT_FORWARD_PHONE;
  retell.answer = () => new Response(null, { status: 500 });
  assert.match(await hop('no-answer'), /<Say>We are unable to connect your call at this time\.<\/Say>/);
});
