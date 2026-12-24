import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

// Twilio action callback after <Dial> completes. Three legs, each tried when the one before it
// didn't connect:
//
//   1. The owner's phone (/api/voice). No ?leg.
//   2. The Retell AI agent.                     ?leg=ai
//   3. The backup: the owner's phone again.     ?leg=owner
//
// DialCallStatus: "completed" = that leg connected, so the call is over.
//
// Leg 3 rings long enough for the owner's own voicemail to pick up. On leg 1 voicemail is the
// failure (it beats the AI to the call); here it is better than a dead line.
//
// The whole site being down is the other case, and can't be handled here: lib/call-backup.js in
// jdd-ops gives the number a fallback that Twilio runs itself.
//
// Retell custom-telephony (bring-your-own-Twilio) flow:
//   1. POST https://api.retellai.com/v2/register-phone-call  → returns call_id
//   2. Return <Dial><Sip>sip:{call_id}@{RETELL_SIP_DOMAIN}</Sip></Dial>
//      (RETELL_SIP_DOMAIN defaults to sip.retellai.com)
//   3. Twilio connects the call to the Retell agent over SIP (no bridge needed).
//      Must dial within 5 min of register-phone-call.
/**
 * The callback number in words for the agent to repeat: "+12073181838" → "two zero seven, three one
 * eight, one eight three eight". The model misread raw digits on live calls (207 → "four oh seven",
 * then "seven oh seven"). "" when not a ten-digit US number, so the prompt falls back to
 * {{user_number}}. A standalone copy of spokenPhoneDigits in lib/voice-consent.js (client repos
 * have no @jdd dependency); test/agent-call-flow.test.mjs runs both and pins them equal.
 */
function spokenPhoneDigits(raw: unknown): string {
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
  const d = String(raw ?? '').replace(/\D/g, '');
  const ten = d.length === 11 && d.startsWith('1') ? d.slice(1) : d;
  if (ten.length !== 10) return '';
  const say = (s: string) => [...s].map((c) => words[Number(c)]).join(' ');
  return `${say(ten.slice(0, 3))}, ${say(ten.slice(3, 6))}, ${say(ten.slice(6))}`;
}

// A standalone copy of the same function in voice.route.ts.
function toE164(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^\+\d{8,15}$/.test(trimmed)) return trimmed;
  const d = trimmed.replace(/\D/g, '');
  if (d.length === 10) return `+1${d}`;
  if (d.length === 11 && d.startsWith('1')) return `+${d}`;
  return null;
}

/** Retell answers in about a second. Twilio gives up on this whole request at 15. */
const RETELL_TIMEOUT_MS = 6_000;
/** How long the AI may take to pick up before the caller is sent on. */
const AI_RING_SECONDS = 20;
/** The agent's own limit on a call (onboard.js). A trial's remaining minutes may only shorten it. */
const MAX_CALL_MS = 600_000;
const MINUTES_TIMEOUT_MS = 2_500;
const BACKUP_RING_SECONDS = 45;

/**
 * The private key in this number's Twilio address (`?k=`), written by onboard.js. Without it anyone
 * could post here and read the owner's own phone number out of the answer, or open AI calls JDD
 * pays for. Checked only when the site has a key, so a site set up before keys keeps working.
 *
 * Refused with an error, never with TwiML: if the key and the number's address ever disagree,
 * Twilio treats the error as the site being down and rings the owner (lib/call-backup.js).
 */
function refusedKey(req: NextRequest): NextResponse | null {
  const want = process.env.VOICE_ROUTE_KEY?.trim();
  if (!want) return null;
  const given = Buffer.from(req.nextUrl.searchParams.get('k') ?? '');
  const expected = Buffer.from(want);
  if (given.length === expected.length && timingSafeEqual(given, expected)) return null;
  console.error('[voice] refused: the address has no valid key');
  return new NextResponse('Forbidden', { status: 403 });
}

/** An address on this site for Twilio to call next, carrying the key along. */
function nextStep(req: NextRequest, path: string, params: Record<string, string> = {}): string {
  const key = process.env.VOICE_ROUTE_KEY?.trim();
  const query = new URLSearchParams({ ...params, ...(key ? { k: key } : {}) }).toString();
  return `${req.nextUrl.origin}${path}${query ? `?${query.replace(/&/g, '&amp;')}` : ''}`;
}

const twiml = (body: string) =>
  new NextResponse(`<?xml version="1.0" encoding="UTF-8"?><Response>${body}</Response>`, {
    headers: { 'Content-Type': 'text/xml' },
  });

const unableToConnect = () => twiml('<Say>We are unable to connect your call at this time.</Say>');

/**
 * Leg 3. Without an owner's number there is nobody left to ring. Shows our number, not the
 * customer's: there is nothing after this leg, so a call the owner's phone sends back has to be
 * recognised for certain, and /api/voice refuses one from our own number.
 */
function ringOwnerAgain(req: NextRequest) {
  const owner = toE164(process.env.CLIENT_FORWARD_PHONE ?? '');
  if (!owner) return unableToConnect();
  const callerId = toE164(process.env.TWILIO_NUMBER ?? '');
  return twiml(
    `<Dial timeout="${BACKUP_RING_SECONDS}"${callerId ? ` callerId="${callerId}"` : ''}` +
      ` action="${nextStep(req, '/api/voice/no-answer', { leg: 'owner' })}" method="POST">` +
      `<Number>${owner}</Number></Dial>`,
  );
}

/**
 * A free trial has 100 AI minutes, and the agency counts them. It answers whether the AI may take
 * this call and, on a trial only, for how long. The caller is waiting, so on any trouble, or a site
 * set up without the agency, the AI answers as usual.
 */
async function aiAllowance(callSid: string): Promise<{ allow: boolean; maxSeconds: number | null }> {
  const usual = { allow: true, maxSeconds: null };
  const token = process.env.LEAD_INGEST_TOKEN;
  if (!process.env.LEAD_INGEST_URL || !token || !callSid) return usual;
  try {
    const res = await fetch(new URL('/api/ingest/ai-call', process.env.LEAD_INGEST_URL), {
      method: 'POST',
      signal: AbortSignal.timeout(MINUTES_TIMEOUT_MS),
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ callSid }),
    });
    const data = (await res.json()) as { allow?: unknown; maxSeconds?: unknown };
    if (!res.ok || typeof data.allow !== 'boolean') throw new Error(`HTTP ${res.status}`);
    return { allow: data.allow, maxSeconds: typeof data.maxSeconds === 'number' ? data.maxSeconds : null };
  } catch (e) {
    console.error('[no-answer] could not ask about call minutes; the AI answers', e);
    return usual;
  }
}

export async function POST(req: NextRequest) {
  const refused = refusedKey(req);
  if (refused) return refused;

  const formData   = await req.formData();
  const dialStatus = formData.get('DialCallStatus') as string | null;
  const leg = req.nextUrl.searchParams.get('leg');

  // With "press 1" on (see /api/voice), somebody or something can pick up the owner's phone and
  // never take the call: usually voicemail. DialBridged says whether the two were ever connected.
  const pickedUpNotTaken =
    !leg && process.env.CLIENT_FORWARD_PRESS_1?.trim() === 'on' && formData.get('DialBridged') === 'false';
  if (dialStatus === 'completed' && !pickedUpNotTaken) return twiml('');

  // The owner's phone never rang: a phone company may refuse a call that shows someone else's
  // number. Ring once more showing ours before giving the call to the AI.
  if (!leg && dialStatus === 'failed' && req.nextUrl.searchParams.get('show') === 'caller') {
    return twiml(`<Redirect method="POST">${nextStep(req, '/api/voice', { show: 'ours' })}</Redirect>`);
  }

  if (leg === 'owner') return unableToConnect();
  if (leg === 'ai') {
    // Visible in the Vercel function log: the AI was registered but never picked up.
    console.error(`[no-answer] the AI did not pick up (${dialStatus}); ringing the owner again`);
    return ringOwnerAgain(req);
  }

  const agentId = process.env.RETELL_AGENT_ID;
  const apiKey  = process.env.RETELL_API_KEY;

  if (!agentId || !apiKey) return ringOwnerAgain(req);

  const fromNumber = (formData.get('From') as string | null) ?? undefined;
  const toNumber   = (formData.get('To') as string | null) ?? undefined;

  const callSid = (formData.get('CallSid') as string | null) ?? '';
  const { allow, maxSeconds } = await aiAllowance(callSid);
  if (!allow) return ringOwnerAgain(req);

  let callId: string;
  try {
    const res = await fetch('https://api.retellai.com/v2/register-phone-call', {
      method: 'POST',
      signal: AbortSignal.timeout(RETELL_TIMEOUT_MS),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        agent_id: agentId,
        direction: 'inbound',
        ...(fromNumber ? { from_number: fromNumber } : {}),
        ...(toNumber ? { to_number: toNumber } : {}),
        // On a free trial the call ends when the minutes do, and carries the tag the agency
        // finds it by to settle the minutes it set aside.
        ...(maxSeconds === null
          ? {}
          : {
              agent_override: { agent: { max_call_duration_ms: Math.min(MAX_CALL_MS, maxSeconds * 1000) } },
              metadata: { trial_hold: callSid },
            }),
        // So the agent repeats the caller's number in words instead of reading digits. Strings only.
        retell_llm_dynamic_variables: { callback_number_spoken: spokenPhoneDigits(fromNumber) },
      }),
    });
    if (!res.ok) throw new Error(`register-phone-call ${res.status}: ${await res.text()}`);
    const data = await res.json();
    callId = data.call_id;
    if (!callId) throw new Error('No call_id in Retell response: ' + JSON.stringify(data));
  } catch (err) {
    console.error('[no-answer] Retell register-phone-call failed:', err);
    return ringOwnerAgain(req);
  }

  const sipDomain = process.env.RETELL_SIP_DOMAIN || 'sip.retellai.com';
  return twiml(
    `<Dial timeout="${AI_RING_SECONDS}" action="${nextStep(req, '/api/voice/no-answer', { leg: 'ai' })}" method="POST">` +
      `<Sip>sip:${callId}@${sipDomain}</Sip></Dial>`,
  );
}
