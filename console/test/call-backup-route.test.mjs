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
import { readFileSync } from 'node:fs';
import { register } from 'node:module';

register('./helpers/next-from-console.mjs', import.meta.url);
const { POST } = await import('../../lib/site-routes/no-answer.route.ts');
const { POST: voicePOST } = await import('../../lib/site-routes/voice.route.ts');
const { NextRequest } = await import('next/server');

const OWNER = '+14075550199';
const CALL_SID = `CA${'a'.repeat(32)}`;
const realFetch = globalThis.fetch;
let retell;
/** The agency's note of who is ringing the owner. */
let agency;
/** The agency's answer about a free trial's call minutes. */
let minutes;

beforeEach(() => {
  Object.assign(process.env, {
    RETELL_API_KEY: 'key_test',
    RETELL_AGENT_ID: 'agent_test',
    CLIENT_FORWARD_PHONE: '(407) 555-0199',
    TWILIO_NUMBER: '+14075550100',
    LEAD_INGEST_URL: 'https://www.jdd.example/api/ingest/lead',
    LEAD_INGEST_TOKEN: 'site-token',
  });
  minutes = { asked: [], answer: () => Response.json({ allow: true, maxSeconds: null }) };
  agency = { asked: [], answer: () => Response.json({ returning: false }) };
  for (const k of ['RETELL_SIP_DOMAIN', 'VOICE_ROUTE_KEY', 'CLIENT_FORWARD_PRESS_1', 'CLIENT_FORWARD_RING_SECONDS']) delete process.env[k];
  retell = { calls: 0, signal: null, body: null, answer: () => Response.json({ call_id: 'call_abc' }, { status: 201 }) };
  globalThis.fetch = async (url, init) => {
    if (String(url) === 'https://www.jdd.example/api/ingest/owner-ring') {
      agency.asked.push({ auth: init.headers.Authorization, signal: init.signal, ...JSON.parse(init.body) });
      return agency.answer();
    }
    if (String(url) === 'https://www.jdd.example/api/ingest/ai-call') {
      minutes.asked.push({ auth: init.headers.Authorization, signal: init.signal, ...JSON.parse(init.body) });
      return minutes.answer();
    }
    assert.equal(String(url), 'https://api.retellai.com/v2/register-phone-call');
    retell.body = JSON.parse(init.body);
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
  const body = new URLSearchParams({ DialCallStatus: status, From: '+12075550111', To: '+14075550100', CallSid: CALL_SID });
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

/* ── a free trial's 100 minutes (2026-12-23) ────────────────────────────────── */

test('the agency is asked about this call before the AI is, and not for long', async () => {
  await hop('no-answer');
  assert.deepEqual(minutes.asked.map(({ auth, callSid }) => [auth, callSid]), [['Bearer site-token', CALL_SID]]);
  assert.ok(minutes.asked[0].signal instanceof AbortSignal, 'a caller is waiting: it needs a time limit');
});

test("a paid client's call is exactly as it was", async () => {
  await hop('no-answer');
  assert.deepEqual(Object.keys(retell.body).sort(), ['agent_id', 'direction', 'from_number', 'retell_llm_dynamic_variables', 'to_number']);
});

test('on a trial the call ends when the minutes do, never later than the agent’s own limit', async () => {
  for (const [left, limit] of [[180, 180_000], [599, 599_000], [5400, 600_000]]) {
    minutes.answer = () => Response.json({ allow: true, maxSeconds: left });
    await hop('no-answer');
    assert.equal(retell.body.agent_override.agent.max_call_duration_ms, limit);
    assert.deepEqual(retell.body.metadata, { trial_hold: CALL_SID }, 'the tag the agency settles the call by');
  }
  const own = /const MAX_CALL_DURATION_MS = ([\d_]+);/.exec(readFileSync(new URL('../../onboard.js', import.meta.url), 'utf8'))[1];
  assert.equal(Number(own.replaceAll('_', '')), 600_000, 'the route’s copy of the agent’s limit');
});

test('out of minutes, or a cancelled trial: the owner’s phone, and Retell is never asked', async () => {
  minutes.answer = () => Response.json({ allow: false, maxSeconds: 0 });
  ringsOwner(await hop('no-answer'));
  assert.equal(retell.calls, 0);
});

test('an agency that is down, old or talking nonsense never costs a client a call', async () => {
  for (const answer of [
    () => { throw new Error('network'); },
    () => new Response('down', { status: 503 }),
    () => new Response('<html>', { status: 404 }),
    () => Response.json({ error: 'Unauthorized' }, { status: 401 }),
    () => Response.json({}),
  ]) {
    minutes.answer = answer;
    assert.match(await hop('no-answer'), /<Sip>sip:call_abc@/);
    assert.equal('agent_override' in retell.body, false);
  }
  delete process.env.LEAD_INGEST_TOKEN;
  minutes.asked = [];
  assert.match(await hop('no-answer'), /<Sip>/);
  assert.equal(minutes.asked.length, 0);
});

/* ── the front door, /api/voice (audit, 2026-12-22) ─────────────────────────── */

const CALLER = '+12075550111';
const JDD_NUMBER = '+14075550100';

async function ring(form = {}, query = '') {
  const body = new URLSearchParams({ From: CALLER, To: JDD_NUMBER, CallSid: CALL_SID, ...form });
  return voicePOST(new NextRequest(`https://acme.vercel.app/api/voice${query}`, { method: 'POST', body }));
}
const inside = (xml) => xml.replace(/<\?xml.*?\?>/, '');

test('the owner’s phone rings first, and shows the customer’s own number', async () => {
  // Until 2026-12-22 it showed the JDD number for every call, so the owner couldn't see who it was.
  assert.equal(
    inside(await (await ring()).text()),
    `<Response><Dial timeout="15" callerId="${CALLER}" action="https://acme.vercel.app/api/voice/no-answer?show=caller" method="POST">` +
      '<Number>+14075550199</Number></Dial></Response>',
  );
  const [{ auth, signal, ...asked }] = agency.asked;
  assert.deepEqual([auth, asked], ['Bearer site-token', { from: CALLER, callSid: CALL_SID }]);
  assert.ok(signal instanceof AbortSignal, 'a caller is waiting: the note needs a time limit');
});

const showsOurs = (xml) => {
  assert.match(xml, /callerId="\+14075550100" action="https:\/\/acme\.vercel\.app\/api\/voice\/no-answer" /);
  assert.match(xml, /<Number>\+14075550199<\/Number>/);
};

test('our own ring, sent back by the owner’s phone, goes to the AI and never rings them again', async () => {
  agency.answer = () => Response.json({ returning: true });
  const xml = await (await ring()).text();
  assert.match(xml, /<Redirect method="POST">https:\/\/acme\.vercel\.app\/api\/voice\/no-answer<\/Redirect>/);
  assert.doesNotMatch(xml, /<Dial/);
});

test('no note from the agency: our number shows instead, which is the older guard', async () => {
  for (const answer of [
    () => new Response('gone', { status: 404 }), // an agency from before this route
    () => Response.json({ error: 'down' }, { status: 503 }),
    () => Response.json({}),
    () => { throw new Error('timed out'); },
  ]) {
    agency.answer = answer;
    showsOurs(await (await ring()).text());
  }
  delete process.env.LEAD_INGEST_TOKEN;
  showsOurs(await (await ring()).text());
});

test('a hidden number, a foreign one, or the owner’s own can’t be shown: ours', async () => {
  for (const From of ['+266696687', 'anonymous', '', '+442071234567', '+14075550199']) showsOurs(await (await ring({ From })).text());
  assert.equal(agency.asked.length, 0);
});

test('a phone company refusing the customer’s number: the owner still rings, once more, with ours', async () => {
  const after = async (status, query) => {
    const body = new URLSearchParams({ DialCallStatus: status, From: CALLER, To: JDD_NUMBER });
    return (await POST(new NextRequest(`https://acme.vercel.app/api/voice/no-answer${query}`, { method: 'POST', body }))).text();
  };
  assert.match(await after('failed', '?show=caller'), /<Redirect method="POST">https:\/\/acme\.vercel\.app\/api\/voice\?show=ours<\/Redirect>/);
  showsOurs(await (await ring({}, '?show=ours')).text());
  assert.equal(agency.asked.length, 0);
  // Only a call that never rang is tried again, and only once.
  for (const [status, query] of [['no-answer', '?show=caller'], ['busy', '?show=caller'], ['failed', '']]) {
    assert.match(await after(status, query), /<Sip>/);
  }
});

test('our own call to the owner, forwarded back to us, is refused instead of dialed again', async () => {
  // An owner who forwards their phone to the JDD number (what "keep my own number" clients do) made
  // the site dial the owner, whose phone sent the call back, which dialed the owner…
  assert.equal(inside(await (await ring({ From: JDD_NUMBER })).text()), '<Response><Reject reason="busy"/></Response>');
  // Busy ends that leg, and the caller goes on to the AI.
  assert.match(await hop('busy'), /<Sip>sip:call_abc@/);
});

test("a call the owner's line already rang for goes straight to the AI", async () => {
  for (const from of ['+14075550199', '4075550199']) {
    const xml = inside(await (await ring({ ForwardedFrom: from })).text());
    assert.equal(xml, '<Response><Redirect method="POST">https://acme.vercel.app/api/voice/no-answer</Redirect></Response>');
  }
  // Twilio re-posts the call without a dial result; that still means the AI.
  const res = await POST(
    new NextRequest('https://acme.vercel.app/api/voice/no-answer', { method: 'POST', body: new URLSearchParams({ From: CALLER, To: JDD_NUMBER }) }),
  );
  assert.match(await res.text(), /<Sip>sip:call_abc@/);
  // Forwarded from some other line: the owner's phone hasn't rung yet.
  assert.match(await (await ring({ ForwardedFrom: '+14075550177' })).text(), /<Number>/);
});

/* ── the key in the number's address ────────────────────────────────────────── */

const KEY = 'a1'.repeat(24);

test('with a key set, a request without it learns nothing and starts nothing', async () => {
  process.env.VOICE_ROUTE_KEY = KEY;
  for (const query of ['', '?k=', '?k=wrong', `?k=${KEY}x`]) {
    const res = await ring({}, query);
    assert.equal(res.status, 403);
    assert.doesNotMatch(await res.text(), /555/, "never the owner's number");
    const second = await POST(
      new NextRequest(`https://acme.vercel.app/api/voice/no-answer${query}`, { method: 'POST', body: new URLSearchParams({ DialCallStatus: 'busy' }) }),
    );
    assert.equal(second.status, 403);
  }
  assert.equal(retell.calls, 0, 'no AI call was opened');
});

test('every next step carries the key, so a real call never locks itself out', async () => {
  process.env.VOICE_ROUTE_KEY = KEY;
  process.env.CLIENT_FORWARD_PRESS_1 = 'on';
  const addresses = (xml) => [...xml.matchAll(/https:\/\/acme[^"<]+/g)].map((m) => new URL(m[0].replace(/&amp;/g, '&')));
  const no = async (form, extra = '') =>
    (
      await POST(
        new NextRequest(`https://acme.vercel.app/api/voice/no-answer?k=${KEY}${extra}`, { method: 'POST', body: new URLSearchParams(form) }),
      )
    ).text();
  const answers = [
    await (await ring({}, `?k=${KEY}`)).text(),
    await (await ring({ ForwardedFrom: OWNER }, `?k=${KEY}`)).text(),
    await (await ring({}, `?screen=ask&k=${KEY}`)).text(),
    await no({ DialCallStatus: 'no-answer' }),
    await no({ DialCallStatus: 'failed' }, '&leg=ai'),
  ];
  for (const xml of answers) {
    const urls = addresses(xml);
    assert.ok(urls.length > 0, xml);
    for (const u of urls) assert.equal(u.searchParams.get('k'), KEY, u.toString());
    assert.doesNotMatch(xml, /&(?!amp;)/, 'a bare & is not valid XML and Twilio drops the call');
  }
});

/* ── press 1 to take the call ───────────────────────────────────────────────── */

test('press 1 is off unless switched on', async () => {
  assert.doesNotMatch(await (await ring()).text(), /screen=/);
});

test('press 1: only a person who presses it is connected', async () => {
  process.env.CLIENT_FORWARD_PRESS_1 = 'on';
  assert.match(await (await ring()).text(), /<Number url="https:\/\/acme\.vercel\.app\/api\/voice\?screen=ask" method="POST">\+14075550199<\/Number>/);
  assert.match(await (await ring({}, '?screen=ask')).text(), /<Gather numDigits="1".*<\/Gather><Hangup\/>/s, 'silence hangs up: voicemail');
  assert.equal(inside(await (await ring({ Digits: '1' }, '?screen=pressed')).text()), '<Response></Response>');
  for (const Digits of ['2', '']) {
    assert.equal(inside(await (await ring({ Digits }, '?screen=pressed')).text()), '<Response><Hangup/></Response>');
  }
});

test('press 1: picked up but never taken goes to the AI, not to a hang-up', async () => {
  const after = async (DialBridged) =>
    (
      await POST(
        new NextRequest('https://acme.vercel.app/api/voice/no-answer', {
          method: 'POST',
          body: new URLSearchParams({ DialCallStatus: 'completed', DialBridged, From: CALLER, To: JDD_NUMBER }),
        }),
      )
    ).text();
  assert.equal(inside(await after('false')), '<Response></Response>', 'off: exactly as before');
  process.env.CLIENT_FORWARD_PRESS_1 = 'on';
  assert.match(await after('false'), /<Sip>/);
  assert.equal(inside(await after('true')), '<Response></Response>', 'a call the owner took is over');
});
