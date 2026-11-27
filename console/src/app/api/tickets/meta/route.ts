import { NextResponse } from 'next/server';
import { getTicket, ticketQueueConfigured } from '@/lib/ticketStore';
import { changeTicketMeta } from '@/lib/ticketConsoleStore';
import { parseMetaChange } from '@/lib/ticketConsoleMeta';
import { sampleMode, sampleStore } from '@/lib/ticketSamples';
import { appendAudit } from '@/lib/audit';

/**
 * PATCH one ticket's console-only meta: `{ id, note }`, `{ id, followUpAt }` (a time, or null to
 * clear) or `{ id, read: true }`.
 *
 * Writes console KV (`jdd:console:ticket-meta:v1:{id}`) and nothing else. It never writes the
 * shared ticket and never sends an email, so an internal note cannot reach the client: the portal
 * reads only `jdd:ticket:*`, and the client email is sent from /api/tickets alone. The ticket is
 * read only to refuse an id that doesn't exist.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function PATCH(req: Request) {
  const samples = sampleMode();
  if (!samples && !ticketQueueConfigured()) {
    return NextResponse.json({ error: 'Ticket queue not configured.' }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }
  const id = body?.id;
  if (typeof id !== 'string' || !id) return NextResponse.json({ error: 'id is required.' }, { status: 400 });

  const change = parseMetaChange(body);
  if ('error' in change) return NextResponse.json({ error: change.error }, { status: 400 });

  const ticket = samples ? sampleStore().get(id) : await getTicket(id).catch(() => null);
  if (!ticket) return NextResponse.json({ error: 'Ticket not found.' }, { status: 404 });

  try {
    const meta = await changeTicketMeta(id, change);
    // Never the note's text: audit.ndjson is plaintext on disk.
    if (!samples && change.kind !== 'read') {
      appendAudit({
        slug: ticket.siteSlug,
        action: change.kind === 'note' ? 'ticket.note' : 'ticket.follow-up',
        ok: true,
        summary:
          change.kind === 'note'
            ? `Internal note on ticket "${ticket.subject}"`
            : change.at === null
              ? `Follow-up cleared on ticket "${ticket.subject}"`
              : `Follow-up set on ticket "${ticket.subject}"`,
        detail: { id },
      });
    }
    return NextResponse.json({ meta });
  } catch (e) {
    console.error('[/api/tickets/meta] write failed', e);
    return NextResponse.json({ error: 'Could not save that change.' }, { status: 500 });
  }
}
