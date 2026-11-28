import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { appendAudit } from '@/lib/audit';
import { readAsset } from '@/lib/coldEmail/assets';
import { hasBlank } from '@/lib/coldEmail/fill';
import { sendErrorText, sendMessage, smtpReady } from '@/lib/coldEmail/mailer';
import { coldStoreConfigured, getSettings } from '@/lib/coldEmail/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Send a test to the sender's OWN address, never anyone else's: { subject, body } already filled
 * (the editor fills it from the lead picked for the preview). It is not counted against the daily
 * limit and goes on no lead. The footer lines are left out while they are empty.
 */
export async function POST(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  if (!coldStoreConfigured()) return NextResponse.json({ error: 'KV is not configured.' }, { status: 503 });
  if (!smtpReady()) return NextResponse.json({ error: 'Add COLD_EMAIL_SMTP_PASS (a Zoho app password) to console/.env.local first.' }, { status: 409 });
  const b = (await req.json().catch(() => null)) as { subject?: unknown; body?: unknown } | null;
  const subject = typeof b?.subject === 'string' ? b.subject.replace(/[\r\n]+/g, ' ').trim().slice(0, 300) : '';
  const body = typeof b?.body === 'string' ? b.body.slice(0, 20_000) : '';
  if (!subject || !body) return NextResponse.json({ error: 'Subject and body are required.' }, { status: 400 });
  if (hasBlank(subject) || hasBlank(body)) return NextResponse.json({ error: 'Fill every blank first: preview it with a lead that has them.' }, { status: 400 });
  const settings = await getSettings();
  const outcome = await sendMessage({ settings, to: settings.fromEmail, subject, body, flyer: readAsset('flyer'), logo: readAsset('logo') });
  appendAudit({ slug: 'leads', action: 'coldmail.test', ok: outcome.ok, summary: outcome.ok ? 'Cold email test sent to the sender' : 'Cold email test failed', detail: outcome.ok ? { messageId: outcome.messageId } : { code: outcome.code } });
  return outcome.ok
    ? NextResponse.json({ ok: true, to: settings.fromEmail })
    : NextResponse.json({ error: sendErrorText(outcome.code) }, { status: 502 });
}
