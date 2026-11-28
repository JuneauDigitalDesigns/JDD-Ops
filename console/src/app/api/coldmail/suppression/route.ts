import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { appendAudit } from '@/lib/audit';
import { getLead, patchLead } from '@/lib/leadQueue';
import { parseSuppressionEntry } from '@/lib/coldEmail/input';
import { addSuppression, coldStoreConfigured, listSuppression, removeSuppression } from '@/lib/coldEmail/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The opt-out list. Every send checks it on the server.
 *   GET    → { entries }
 *   POST   → { entries }   { entry, leadId? } an address or @domain; from a lead card, leadId too
 *   DELETE → { entries }   { entry, confirm: true }
 * The audit log gets the domain only, never the address.
 */
const domainOf = (entry: string) => (entry.startsWith('@') ? entry.slice(1) : entry.split('@')[1] ?? '');

export async function GET(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  if (!coldStoreConfigured()) return NextResponse.json({ error: 'KV is not configured.' }, { status: 503 });
  return NextResponse.json({ entries: await listSuppression() }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  if (!coldStoreConfigured()) return NextResponse.json({ error: 'KV is not configured.' }, { status: 503 });
  const body = (await req.json().catch(() => null)) as { entry?: unknown; leadId?: unknown } | null;
  const entry = parseSuppressionEntry(body?.entry);
  if (!entry) return NextResponse.json({ error: 'Type an email address, or @ and a domain for a whole business.' }, { status: 400 });
  const leadId = typeof body?.leadId === 'string' ? body.leadId : undefined;
  const lead = leadId ? await getLead(leadId) : null;
  await addSuppression({ entry, at: Date.now(), leadId: lead?.id, business: lead?.businessName, how: lead ? 'card' : 'list' });
  if (lead) await patchLead(lead.id, { activity: { kind: 'email', text: 'Opted out of email' } }).catch(() => null);
  appendAudit({ slug: 'leads', action: 'coldmail.suppress', ok: true, summary: 'Address added to the cold email opt-out list', detail: { domain: domainOf(entry), leadId: lead?.id, wholeDomain: entry.startsWith('@') } });
  return NextResponse.json({ entries: await listSuppression() });
}

export async function DELETE(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  if (!coldStoreConfigured()) return NextResponse.json({ error: 'KV is not configured.' }, { status: 503 });
  const body = (await req.json().catch(() => null)) as { entry?: unknown; confirm?: unknown } | null;
  if (body?.confirm !== true) return NextResponse.json({ error: 'Removing an opt-out needs confirm: true.' }, { status: 400 });
  const entry = parseSuppressionEntry(body.entry);
  if (!entry) return NextResponse.json({ error: 'Not an opt-out entry.' }, { status: 400 });
  const removed = await removeSuppression(entry);
  appendAudit({ slug: 'leads', action: 'coldmail.unsuppress', ok: removed, summary: 'Address removed from the cold email opt-out list', detail: { domain: domainOf(entry) } });
  return NextResponse.json({ entries: await listSuppression() });
}
