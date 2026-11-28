import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { appendAudit } from '@/lib/audit';
import { getLead, leadQueueConfigured, patchLead } from '@/lib/leadQueue';
import { MAX_COLD_NOTE } from '@/lib/leadSalesInput';
import { readAsset } from '@/lib/coldEmail/assets';
import { leadMailContext } from '@/lib/coldEmail/context';
import { emailDomain, sendChecks } from '@/lib/coldEmail/guards';
import { sendErrorText, sendMessage } from '@/lib/coldEmail/mailer';
import { claimSend, coldStoreConfigured, getTemplate, recordSend } from '@/lib/coldEmail/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Send ONE cold email to a lead. Only ever on the operator's click.
 *
 * Body: { leadId, templateId, templateVersion, to, subject, body, idempotencyKey,
 *         notes?: { websiteObservations?, personalNote? }, overrideRestricted?, moveToContacted? }
 *
 * Every check the card showed is run again here with the server's own readings (lib/coldEmail/
 * guards.ts), and any blocking failure refuses with the list. The same idempotency key sends once.
 * Notes typed at send time are saved to the card first, so the card keeps what went out.
 */
interface Body {
  leadId?: unknown; templateId?: unknown; templateVersion?: unknown; to?: unknown; subject?: unknown; body?: unknown;
  idempotencyKey?: unknown; notes?: { websiteObservations?: unknown; personalNote?: unknown }; overrideRestricted?: unknown; moveToContacted?: unknown;
}

const s = (v: unknown, max: number) => (typeof v === 'string' && v.length <= max ? v : null);

export async function POST(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  if (!leadQueueConfigured() || !coldStoreConfigured()) return NextResponse.json({ error: 'KV is not configured.' }, { status: 503 });
  const b = (await req.json().catch(() => null)) as Body | null;
  const leadId = s(b?.leadId, 100);
  const templateId = s(b?.templateId, 100);
  const to = s(b?.to, 320);
  const subject = s(b?.subject, 300)?.replace(/[\r\n]+/g, ' ').trim();
  const text = s(b?.body, 20_000)?.replace(/\r\n?/g, '\n').trim();
  const key = s(b?.idempotencyKey, 100);
  if (!leadId || !templateId || !to || !subject || !text || !key || typeof b?.templateVersion !== 'number') {
    return NextResponse.json({ error: 'leadId, templateId, templateVersion, to, subject, body and idempotencyKey are required.' }, { status: 400 });
  }

  let lead = await getLead(leadId);
  if (!lead) return NextResponse.json({ error: 'Lead not found.' }, { status: 404 });
  const template = await getTemplate(templateId);
  if (!template || template.archived) return NextResponse.json({ error: 'That template is gone or archived.' }, { status: 409 });
  if (template.version !== b.templateVersion) return NextResponse.json({ error: 'The template was edited since you opened it. Start the email again.' }, { status: 409 });

  // Notes typed at send time go on the card.
  const notes: { websiteObservations?: string; personalNote?: string } = {};
  for (const k of ['websiteObservations', 'personalNote'] as const) {
    const v = b.notes?.[k];
    if (typeof v !== 'string') continue;
    const t = v.replace(/\r\n?/g, '\n').trim();
    if (t.length > MAX_COLD_NOTE) return NextResponse.json({ error: 'A note is too long.' }, { status: 400 });
    if (t && t !== (lead[k] ?? '')) notes[k] = t;
  }
  if (Object.keys(notes).length) {
    lead = (await patchLead(lead.id, { ...notes, activity: Object.keys(notes).map((k) => ({ kind: 'field', text: `${k === 'personalNote' ? 'Something personal (P.S.)' : 'Website observations'} updated` })) })) ?? lead;
  }

  const now = Date.now();
  const ctx = await leadMailContext(lead, now);
  const { checks, ok } = sendChecks({
    lead, to, subject, body: text, fit: template.fit, settings: ctx.settings, hasFlyer: ctx.hasFlyer, smtpReady: ctx.smtpReady,
    suppressed: ctx.suppressed, mx: ctx.mx, sentToday: ctx.sentToday, lastSentAt: ctx.lastSentAt, lastToLeadAt: ctx.lastToLeadAt,
    overrideRestricted: b.overrideRestricted === true, now,
  });
  if (!ok) return NextResponse.json({ error: 'Not sent. Something on the checklist needs fixing.', checks, lead }, { status: 409 });
  if (!(await claimSend(key))) return NextResponse.json({ error: 'That email was already sent.', lead }, { status: 409 });

  const outcome = await sendMessage({ settings: ctx.settings, to: ctx.to, subject, body: text, flyer: readAsset('flyer'), logo: readAsset('logo') });
  const send = await recordSend({
    leadId: lead.id, business: lead.businessName, to: ctx.to, templateId: template.id, templateName: template.name,
    templateVersion: template.version, subject, at: now, status: outcome.ok ? 'sent' : 'failed',
    ...(outcome.ok ? { messageId: outcome.messageId } : { error: outcome.code }),
  });
  appendAudit({
    slug: 'leads', action: 'coldmail.send', ok: outcome.ok,
    summary: outcome.ok ? 'Cold email sent' : 'Cold email failed',
    detail: {
      leadId: lead.id, templateId: template.id, templateVersion: template.version, domain: emailDomain(ctx.to), attachment: ctx.hasFlyer,
      ...(outcome.ok ? { messageId: outcome.messageId } : { code: outcome.code }),
    },
  });

  if (!outcome.ok) {
    const updated = await patchLead(lead.id, { activity: { kind: 'email', text: `Cold email not sent: ${template.name}` } }).catch(() => null);
    return NextResponse.json({ error: sendErrorText(outcome.code), send, lead: updated ?? lead }, { status: 502 });
  }
  const moveStage = b.moveToContacted === true && lead.stage === 'new';
  const updated = await patchLead(lead.id, {
    lastColdEmailAt: now,
    ...(moveStage ? { stage: 'contacted' as const } : {}),
    activity: [
      { kind: 'email', text: `Cold email sent: ${template.name}` },
      ...(moveStage ? [{ kind: 'stage', text: 'Moved to Contacted' }] : []),
    ],
  }).catch(() => null);
  return NextResponse.json({ send, lead: updated ?? lead });
}
