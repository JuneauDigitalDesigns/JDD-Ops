/**
 * `/api/contact`'s "Text me back" tab (Xander, 2026-12-03).
 *
 * The route never sends a text: it checks the visitor's ticked box, asks the agency's admit for a
 * text-back, and records the lead with the checked proof. These pin what it may and may not hand
 * on, because the agency trusts a `textBackRequest` only from this route:
 *  - no admission, or one that holds the text-back: no proof goes, the lead is still recorded;
 *  - no flag (campaign not verified): no text-back is ever asked for;
 *  - no valid consent: none either;
 *  - a Text-tab submission never places an AI call;
 *  - a `textBackRequest` the visitor posted is never forwarded.
 *
 * The real route. The network is the only double.
 */

import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { register } from 'node:module';

register('./helpers/next-from-console.mjs', import.meta.url);
const { POST } = await import('../../lib/site-routes/contact.route.ts');

const INGEST = 'https://www.juneaudigitaldesigns.com/api/ingest/lead';
const ADMIT = 'https://www.juneaudigitaldesigns.com/api/ingest/admit';
const realFetch = globalThis.fetch;
let calls;
let admitAnswer;
let ingestAnswer;

// Typed out as Xander approved it, so a change to the route's copy can't pass by changing this too.
const APPROVED =
  "I agree that Acme Plumbing may text me at the number I entered, about this request. The first text is sent automatically. Message and data rates may apply. Message frequency varies. Reply STOP to opt out, HELP for help. I don't have to agree in order to buy anything.";

const validTextConsent = (over = {}) => ({
  basis: 'web-form-checkbox',
  textVersion: 'lead-text-consent-v1',
  textHash: createHash('sha256').update(APPROVED).digest('hex'),
  capturedAt: '2026-12-03T15:00:00.000Z',
  pageUrl: 'https://acme.example/',
  ...over,
});

beforeEach(() => {
  calls = { admit: [], ingest: [], other: [] };
  admitAnswer = (body) =>
    Response.json({
      ok: true,
      admissionId: 'adm_1',
      callback: body.wantsCallback ? 'allowed' : 'held',
      textBack: body.wantsTextBack ? 'allowed' : 'held',
      verification: 'passed',
    });
  ingestAnswer = (body) => Response.json({ ok: true, leadId: 'lead_1', ...(body.textBackRequest ? { textBack: 'sent' } : {}) });
  Object.assign(process.env, {
    LEAD_INGEST_URL: INGEST,
    LEAD_INGEST_TOKEN: 'a'.repeat(64),
    RETELL_API_KEY: 'key_test',
    TWILIO_NUMBER: '+14075550100',
    RETELL_AGENT_ID: 'agent_test',
    NEXT_PUBLIC_BRAND_NAME: 'Acme Plumbing',
    LEAD_CALLBACK: 'on',
    NEXT_PUBLIC_LEAD_TEXTBACK: 'on',
  });
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url === ADMIT) {
      const body = JSON.parse(init.body);
      calls.admit.push(body);
      return admitAnswer(body);
    }
    if (url === INGEST) {
      const body = JSON.parse(init.body);
      calls.ingest.push(body);
      return ingestAnswer(body);
    }
    calls.other.push(url);
    return Response.json({});
  };
});

afterEach(() => {
  globalThis.fetch = realFetch;
  delete process.env.LEAD_CALLBACK;
  delete process.env.NEXT_PUBLIC_LEAD_TEXTBACK;
});

const submit = (body, headers = {}) =>
  POST(new Request('https://acme.example/api/contact', { method: 'POST', body: JSON.stringify(body), headers }));

const textTab = (over = {}) => ({
  name: 'Dana',
  phone: '(407) 555-0188',
  contactMethod: 'text',
  textConsent: validTextConsent(),
  turnstileToken: 'tok',
  ...over,
});

test('a ticked Text tab: asks for a text-back, records the lead with the checked proof, never dials', async () => {
  const res = await submit(textTab(), { 'user-agent': 'UA', 'x-forwarded-for': '203.0.113.9' });
  assert.deepEqual(await res.json(), { ok: true, textBack: 'sent' });
  assert.equal(calls.admit[0].wantsTextBack, true);
  assert.equal(calls.admit[0].wantsCallback, false);
  assert.equal(calls.ingest.length, 1, 'a text-back lead is a normal lead');
  const req = calls.ingest[0].textBackRequest;
  assert.equal(req.text, APPROVED);
  assert.equal(req.businessName, 'Acme Plumbing');
  assert.equal(req.ip, '203.0.113.9');
  assert.equal(calls.ingest[0].admissionId, 'adm_1');
  assert.deepEqual(calls.other, [], 'no Retell, no call-consent save');
});

test('no admission (agency unreachable): the lead is offered without a proof, and the form gets the box', async () => {
  admitAnswer = () => new Response('down', { status: 500 });
  const res = await submit(textTab());
  assert.deepEqual(await res.json(), { ok: true, textBack: 'unavailable', followUpId: 'lead_1' });
  assert.equal(calls.ingest[0].textBackRequest, undefined);
});

test('admitted with the text-back held (limits, a failed host check): no proof goes', async () => {
  admitAnswer = () => Response.json({ ok: true, admissionId: 'adm_1', callback: 'held', textBack: 'held' });
  const res = await submit(textTab());
  assert.equal((await res.json()).textBack, 'unavailable');
  assert.equal(calls.ingest[0].textBackRequest, undefined);
});

test('a refused human check is passed straight back: nothing recorded, nothing asked', async () => {
  admitAnswer = () => Response.json({ error: 'not-verified' }, { status: 403 });
  const res = await submit(textTab());
  assert.equal(res.status, 403);
  assert.equal(calls.ingest.length, 0);
});

test('no flag (campaign not verified): never asks for a text-back, even with a valid box', async () => {
  delete process.env.NEXT_PUBLIC_LEAD_TEXTBACK;
  const res = await submit(textTab());
  assert.equal(calls.admit[0].wantsTextBack, false);
  assert.equal(calls.ingest[0].textBackRequest, undefined);
  assert.equal((await res.json()).textBack, 'unavailable');
  assert.deepEqual(calls.other, [], 'and a Text-tab submission is never turned into a call');
});

for (const [label, textConsent] of [
  ['no box', undefined],
  ['a hash of other words', validTextConsent({ textHash: '0'.repeat(64) })],
  ['an unknown version', validTextConsent({ textVersion: 'lead-text-consent-v9' })],
  ['the call box posted on the Text tab', { ...validTextConsent(), textVersion: 'lead-call-consent-v1' }],
]) {
  test(`${label}: no text-back asked for, lead recorded`, async () => {
    await submit(textTab({ textConsent }));
    assert.equal(calls.admit[0].wantsTextBack, false);
    assert.equal(calls.ingest.length, 1);
    assert.equal(calls.ingest[0].textBackRequest, undefined);
  });
}

test("a visitor's own textBackRequest is never forwarded", async () => {
  delete process.env.NEXT_PUBLIC_LEAD_TEXTBACK;
  await submit(textTab({ textBackRequest: { text: 'forged', textHash: 'x', businessName: 'Evil' } }));
  assert.equal(calls.ingest[0].textBackRequest, undefined);
});

test('a site without callbacks (Pro, website) ignores the Text tab entirely', async () => {
  process.env.LEAD_CALLBACK = 'off';
  const res = await submit(textTab());
  assert.deepEqual(await res.json(), { ok: true });
  assert.equal(calls.admit[0].wantsTextBack, false);
});

test('the Call tab is unchanged: a valid call consent still asks for a call, not a text', async () => {
  const callText =
    "I agree that Acme Plumbing may call me back at the number I entered, about this request, using an automated system and an AI-generated voice. The call may be recorded. I don't have to agree in order to buy anything, and I can phone instead.";
  await submit({
    name: 'Dana',
    phone: '4075550188',
    callConsent: {
      basis: 'web-form-checkbox',
      textVersion: 'lead-call-consent-v1',
      textHash: createHash('sha256').update(callText).digest('hex'),
    },
  });
  assert.equal(calls.admit[0].wantsCallback, true);
  assert.equal(calls.admit[0].wantsTextBack, false);
});
