import { NextResponse } from 'next/server';

// /api/review-feedback — the 1–3★ side of the review funnel (/review, ReviewFunnel.tsx).
//
// A happy customer (4–5★) is handed straight to Google and never touches this route. An unhappy
// one (1–3★) writes a private note here, and this route forwards it server-side to the agency,
// where it lands in the client's portal Reviews tab. The funnel page then shows a quiet, optional
// link to Google — nobody is blocked from it (Xander's hybrid, 2026-11-30).
//
// Owned by onboard.js (lib/site-routes/*.ts), written verbatim into every client repo on every run.
// It reads ONLY these env vars (onboard.js writes them to clients/{slug}/.env.local and syncs them
// to Vercel), and it mints no new secret — the forward uses the SAME per-client bearer the lead
// route uses:
//   - LEAD_INGEST_URL     — the agency origin the feedback is recorded at
//   - LEAD_INGEST_TOKEN   — the per-client bearer that identifies this site (NOT a shared secret)
//
// The pinned contract with the agency (do not deviate):
//   POST {LEAD_INGEST_URL}/api/ingest/review-feedback
//   Authorization: Bearer {LEAD_INGEST_TOKEN}
//   { stars: <int 1-3>, message: <string>, name?: <string>, contact?: <string>, host: <string> }
//   → { ok: true, feedbackId }  |  401 bad token  |  429 rate-limited  |  400 invalid
// This route answers the browser { ok: true } on success, or a form-visible error otherwise.

/** The form's own anti-bot field. Never forwarded. */
const HONEYPOT_FIELD = 'jdd_hp';

const shortString = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** 1, 2 or 3 as an integer, else null. The 4–5★ path never reaches this route. */
function lowStars(v: unknown): 1 | 2 | 3 | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? Number(v) : NaN;
  return n === 1 || n === 2 || n === 3 ? (n as 1 | 2 | 3) : null;
}

/** Larger than any feedback this form sends, by a distance. */
const MAX_BODY_BYTES = 16 * 1024;

export async function POST(req: Request) {
  // A browser marks a same-origin fetch. Anything it marks otherwise was posted from another
  // site's page, which our funnel never does.
  const fetchSite = req.headers.get('sec-fetch-site');
  if (fetchSite && fetchSite !== 'same-origin') {
    return NextResponse.json({ ok: false, error: 'not-verified' }, { status: 403 });
  }
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, error: 'Payload too large' }, { status: 413 });
  }
  const raw = await req.text().catch(() => '');
  if (raw.length > MAX_BODY_BYTES) {
    return NextResponse.json({ ok: false, error: 'Payload too large' }, { status: 413 });
  }
  let data: Record<string, unknown>;
  try {
    const parsed = JSON.parse(raw);
    data = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    data = {};
  }

  // The honeypot: a field no person can see or reach was filled. Answered like a success, so a
  // script learns nothing, and nothing is forwarded.
  const honeypot = data[HONEYPOT_FIELD];
  if (typeof honeypot === 'string' && honeypot.trim()) return NextResponse.json({ ok: true });

  const stars = lowStars(data.stars);
  const message = shortString(data.message, 4000);
  if (!stars || !message) {
    return NextResponse.json(
      { ok: false, error: 'A rating and a message are required' },
      { status: 400 },
    );
  }

  const url = process.env.LEAD_INGEST_URL;
  const token = process.env.LEAD_INGEST_TOKEN;
  if (!url || !token) {
    console.error('[review-feedback] LEAD_INGEST_URL/LEAD_INGEST_TOKEN not set — feedback not recorded');
    return NextResponse.json({ ok: false, error: 'Delivery failed' }, { status: 502 });
  }

  try {
    const res = await fetch(new URL('/api/ingest/review-feedback', url), {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify({
        stars,
        message,
        name: shortString(data.name, 200) || undefined,
        contact: shortString(data.contact, 200) || undefined,
        host: req.headers.get('x-forwarded-host') || req.headers.get('host') || '',
      }),
    });
    if (res.ok) return NextResponse.json({ ok: true });
    if (res.status === 429) return NextResponse.json({ ok: false, error: 'too-many' }, { status: 429 });
    console.error('[review-feedback] ingest answered', res.status);
  } catch (e) {
    console.error('[review-feedback] ingest threw:', e);
  }
  return NextResponse.json({ ok: false, error: 'Delivery failed' }, { status: 502 });
}
