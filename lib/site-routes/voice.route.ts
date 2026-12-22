import { timingSafeEqual } from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';

// Normalize a US phone number to E.164 (+1XXXXXXXXXX). Twilio's <Dial><Number>
// requires E.164 — raw schema values like "(207) 318-1838" are rejected and the
// dial fails instantly (no ring). Returns null if it can't be parsed.
function toE164(raw: string): string | null {
  const trimmed = raw.trim();
  if (/^\+\d{8,15}$/.test(trimmed)) return trimmed; // already E.164
  const d = trimmed.replace(/\D/g, '');
  if (d.length === 10) return `+1${d}`;
  if (d.length === 11 && d.startsWith('1')) return `+${d}`;
  return null;
}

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

/** How long the owner has to press 1 once they have picked up. */
const PRESS_1_SECONDS = 8;

/**
 * "Press 1 to take the call", off unless CLIENT_FORWARD_PRESS_1=on. Only the owner hears it, before
 * they are connected. A voicemail box can't press 1, so it can't take the call from the AI.
 */
function screenOwner(req: NextRequest, step: string, digits: string) {
  if (step === 'pressed') return twiml(digits === '1' ? '' : '<Hangup/>');
  return twiml(
    `<Gather numDigits="1" timeout="${PRESS_1_SECONDS}" action="${nextStep(req, '/api/voice', { screen: 'pressed' })}" method="POST">` +
      '<Say>Business call. Press 1 to take it.</Say></Gather><Hangup/>',
  );
}

/** A plain US or Canadian number. A withheld caller ID isn't one, and Twilio refuses to show it. */
const SHOWABLE = /^\+1[2-9]\d{2}[2-9]\d{6}$/;
const RING_NOTE_TIMEOUT_MS = 2_500;

/**
 * Tells the agency this caller is about to ring the owner, so a call that comes straight back can be
 * recognised. 'new' = go ahead. 'returning' = this is our own ring, sent back by the owner's phone.
 * 'unknown' = nobody could say, so the owner is shown our number, which the check below recognises.
 */
async function noteOwnerRing(from: string, callSid: string): Promise<'new' | 'returning' | 'unknown'> {
  const token = process.env.LEAD_INGEST_TOKEN;
  if (!process.env.LEAD_INGEST_URL || !token || !callSid) return 'unknown';
  try {
    const res = await fetch(new URL('/api/ingest/owner-ring', process.env.LEAD_INGEST_URL), {
      method: 'POST',
      signal: AbortSignal.timeout(RING_NOTE_TIMEOUT_MS),
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from, callSid }),
    });
    const data = (await res.json()) as { returning?: unknown };
    if (!res.ok || typeof data.returning !== 'boolean') throw new Error(`HTTP ${res.status}`);
    return data.returning ? 'returning' : 'new';
  } catch (e) {
    console.error('[voice] could not note the ring; showing our own number', e);
    return 'unknown';
  }
}

// Twilio inbound voice webhook.
// Dials the client's real phone first; if they don't answer within
// CLIENT_FORWARD_RING_SECONDS (default 15), Twilio POSTs to /api/voice/no-answer
// which connects the Retell AI.
//
// The 15s default is deliberately BELOW typical mobile voicemail pickup (~20-25s). If the
// window is longer, the owner's carrier voicemail answers the forward leg before Twilio times
// out; Twilio scores that as answered (DialCallStatus=completed), the no-answer branch never
// runs, and the caller lands in voicemail instead of the Retell agent. Owners whose voicemail
// answers earlier than ~15s can still race it — that's the one case this can't cover.
export async function POST(req: NextRequest) {
  const refused = refusedKey(req);
  if (refused) return refused;

  // An unreadable body only costs the checks below, never the call.
  const form = await req.formData().catch(() => null);
  const posted = (name: string) => String(form?.get(name) ?? '');

  const screen = req.nextUrl.searchParams.get('screen');
  if (screen) return screenOwner(req, screen, posted('Digits'));

  const ownNumber = toE164(process.env.TWILIO_NUMBER ?? '');

  // Our own call to the owner, sent back here because the owner's phone forwards to this number.
  // Dialing the owner again would go round in circles. Busy ends that leg, and the caller, still
  // waiting on the first one, goes to the AI (/api/voice/no-answer). Rejected calls aren't billed.
  if (ownNumber && toE164(posted('From')) === ownNumber) return twiml('<Reject reason="busy"/>');

  const forwardPhone = toE164(process.env.CLIENT_FORWARD_PHONE ?? '');
  if (!forwardPhone) {
    return new NextResponse(
      '<?xml version="1.0" encoding="UTF-8"?><Response><Say>This number is not configured.</Say></Response>',
      { headers: { 'Content-Type': 'text/xml' } },
    );
  }

  // The caller rang the owner's own line first and nobody picked up, so the carrier sent the call
  // here. Ringing that phone a second time only makes the caller wait: straight to the AI. Not
  // every carrier says where a call was forwarded from; without it the owner's phone rings again.
  if (toE164(posted('ForwardedFrom')) === forwardPhone) {
    return twiml(`<Redirect method="POST">${nextStep(req, '/api/voice/no-answer')}</Redirect>`);
  }

  // Ring window is env-tunable per client, but CLAMPED to 5–20s rather than applied verbatim.
  //
  // The ceiling is enforced here, at the last possible moment, because the console UI is not
  // the only way a value reaches production: env can be edited straight in the Vercel
  // dashboard, pushed by a script, or carried over from an older client. A number above the
  // ceiling does not fail loudly — it quietly routes callers into the owner's voicemail
  // instead of the receptionist they are paying for, so the safe behaviour has to be the one
  // that cannot be configured away.
  //
  // These literals are a deliberate copy of RING_SECONDS_* in jdd-ops/lib/client-env.js. This
  // file is written verbatim into each CLIENT repo, which has no dependency on jdd-ops or
  // @jdd/schema, so it cannot import them — the same standalone-copy exception that
  // @jdd/schema's phone.ts documents for its own inline toE164. jdd-ops'
  // test/ring-window.test.mjs asserts these numbers still match the shared module.
  const RING_DEFAULT = 15;
  const RING_MIN = 5;
  const RING_MAX = 20;
  const ringSecondsRaw = parseInt(process.env.CLIENT_FORWARD_RING_SECONDS ?? '', 10);
  const ringSeconds =
    Number.isFinite(ringSecondsRaw) && ringSecondsRaw > 0
      ? Math.min(RING_MAX, Math.max(RING_MIN, ringSecondsRaw))
      : RING_DEFAULT;
  if (Number.isFinite(ringSecondsRaw) && ringSecondsRaw > RING_MAX) {
    // Visible in the Vercel function log, so a clamped client is discoverable rather than
    // merely correct.
    console.warn(
      `[voice] CLIENT_FORWARD_RING_SECONDS=${ringSecondsRaw} exceeds the ${RING_MAX}s ceiling; using ${ringSeconds}s. ` +
        'A longer window lets carrier voicemail answer the forward leg, which Twilio scores as answered — ' +
        'the no-answer branch never fires and the caller never reaches the agent.',
    );
  }

  // The owner sees who is calling (Xander, 2026-12-22): the customer's own number, which Twilio
  // allows on a forwarded call. It costs the check above its signal, because a call the owner's phone
  // sends back then carries the customer's number too, so the agency keeps note of each ring. Without
  // that note, or when the number can't be shown, the owner sees ours. `show=ours` is the second try
  // after a phone company refused the first (/api/voice/no-answer).
  const caller = toE164(posted('From')) ?? '';
  let showCaller = false;
  if (SHOWABLE.test(caller) && caller !== forwardPhone && req.nextUrl.searchParams.get('show') !== 'ours') {
    const ring = await noteOwnerRing(caller, posted('CallSid'));
    if (ring === 'returning') return twiml(`<Redirect method="POST">${nextStep(req, '/api/voice/no-answer')}</Redirect>`);
    showCaller = ring === 'new';
  }
  const shownNumber = showCaller ? caller : ownNumber;
  const callerIdAttr = shownNumber ? ` callerId="${shownNumber}"` : '';
  const screenAttr =
    process.env.CLIENT_FORWARD_PRESS_1?.trim() === 'on'
      ? ` url="${nextStep(req, '/api/voice', { screen: 'ask' })}" method="POST"`
      : '';

  return twiml(
    `<Dial timeout="${ringSeconds}"${callerIdAttr} action="${nextStep(req, '/api/voice/no-answer', showCaller ? { show: 'caller' } : {})}" method="POST">` +
      `<Number${screenAttr}>${forwardPhone}</Number></Dial>`,
  );
}
