import { NextResponse } from 'next/server';
import {
  TICKET_STATUSES,
  deleteTicket,
  getTicket,
  listTickets,
  patchTicket,
  ticketQueueConfigured,
  type Ticket,
  type TicketStatus,
} from '@/lib/ticketStore';
import { notifyClientOfTicketUpdate, ticketStatusLabel } from '@/lib/emails/ticket-update';
import { appendAudit } from '@/lib/audit';
import { listClientContexts } from '@/lib/clients';
import { ticketClientsFrom, type TicketClients } from '@/lib/ticketClients';
import { deleteTicketMeta, readSavedReplies, readTicketMetas } from '@/lib/ticketConsoleStore';
import type { SavedReply, TicketConsoleMeta } from '@/lib/ticketConsoleMeta';
import { sampleMode, sampleStore } from '@/lib/ticketSamples';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The Tickets page's one read: the shared tickets, plus what only the console keeps (notes,
 * follow-up dates, read stamps, saved replies; lib/ticketConsoleMeta) and the client each ticket
 * is about. The console-only parts are best-effort: if they can't be read the tickets still show.
 */
interface ListBody {
  tickets: Ticket[];
  meta: Record<string, TicketConsoleMeta>;
  clients: TicketClients;
  savedReplies: SavedReply[];
  sample: boolean;
  error?: string;
}

function notConfigured() {
  return NextResponse.json(
    {
      tickets: [],
      meta: {},
      clients: {},
      savedReplies: [],
      sample: false,
      error:
        'Ticket queue not configured. Set KV_REST_API_URL and KV_REST_API_TOKEN in console/.env.local (the same pair the lead queue uses).',
    } satisfies ListBody,
    { status: 200 },
  );
}

async function clientsMap(): Promise<TicketClients> {
  // Fixtures included: a ticket from a test client should still be named.
  return ticketClientsFrom(await listClientContexts({ includeFixtures: true }));
}

export async function GET() {
  if (sampleMode()) {
    const s = sampleStore();
    const tickets = s.list();
    return NextResponse.json({
      tickets,
      meta: await readTicketMetas(tickets.map((t) => t.id)),
      clients: s.clients(),
      savedReplies: await readSavedReplies(),
      sample: true,
    } satisfies ListBody);
  }
  if (!ticketQueueConfigured()) return notConfigured();

  let tickets: Ticket[];
  try {
    tickets = await listTickets();
  } catch (e) {
    console.error('[/api/tickets] list failed', e);
    return NextResponse.json(
      { tickets: [], meta: {}, clients: {}, savedReplies: [], sample: false, error: 'Could not read the ticket queue.' } satisfies ListBody,
      { status: 200 },
    );
  }

  const [meta, clients, savedReplies] = await Promise.all([
    readTicketMetas(tickets.map((t) => t.id)).catch((e) => {
      console.error('[/api/tickets] meta read failed', e);
      return null;
    }),
    clientsMap().catch(() => ({})),
    readSavedReplies().catch(() => []),
  ]);

  return NextResponse.json({
    tickets,
    meta: meta ?? {},
    clients,
    savedReplies,
    sample: false,
    ...(meta === null ? { error: "Couldn't read notes and follow-up dates." } : {}),
  } satisfies ListBody);
}

/**
 * Tickets originate from the client's portal, not the console — there is no hand-create here.
 * Kept explicit so a future need is a deliberate change, not a silent 404.
 */
export async function POST() {
  return NextResponse.json(
    { error: 'Tickets are opened by clients in the portal; the console cannot create one.' },
    { status: 405 },
  );
}

interface PatchBody {
  id?: string;
  status?: TicketStatus;
  order?: number;
  /** Operator reply appended to the thread. Emailed to the client. Internal notes are NOT here: see /api/tickets/meta. */
  message?: string;
}

export async function PATCH(req: Request) {
  const samples = sampleMode();
  if (!samples && !ticketQueueConfigured()) {
    return NextResponse.json({ error: 'Ticket queue not configured.' }, { status: 503 });
  }

  let body: PatchBody;
  try {
    body = (await req.json()) as PatchBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  if (!body?.id || typeof body.id !== 'string') {
    return NextResponse.json({ error: 'id is required.' }, { status: 400 });
  }
  // The console operator may set ANY status — no client-side restriction here.
  if (body.status !== undefined && !TICKET_STATUSES.includes(body.status)) {
    return NextResponse.json({ error: `Unknown status "${body.status}".` }, { status: 400 });
  }
  if (body.order !== undefined && !Number.isFinite(body.order)) {
    return NextResponse.json({ error: 'order must be a finite number.' }, { status: 400 });
  }
  if (body.message !== undefined && (typeof body.message !== 'string' || !body.message.trim())) {
    return NextResponse.json({ error: 'message must be a non-empty string.' }, { status: 400 });
  }
  if (body.status === undefined && body.order === undefined && body.message === undefined) {
    return NextResponse.json({ error: 'Nothing to update.' }, { status: 400 });
  }

  // Sample mode: the in-memory copy, no email, no audit (lib/ticketSamples).
  if (samples) {
    const updated = sampleStore().patch(body.id, { status: body.status, message: body.message?.trim() });
    if (!updated) return NextResponse.json({ error: 'Ticket not found.' }, { status: 404 });
    return NextResponse.json({ ticket: updated });
  }

  const existing = await getTicket(body.id);
  if (!existing) return NextResponse.json({ error: 'Ticket not found.' }, { status: 404 });

  try {
    const updated = await patchTicket(body.id, {
      status: body.status,
      order: body.order,
      message: body.message?.trim() ? { author: 'operator', text: body.message.trim() } : undefined,
    });
    if (!updated) return NextResponse.json({ error: 'Ticket not found.' }, { status: 404 });

    // Notify the client of anything they'd want to know about. A reply is the richer signal, so
    // when a patch both replies and changes status we send the one reply email (the new status is
    // visible on the thread). A pure reorder sends nothing.
    const notifyKind = body.message?.trim() ? 'reply' : body.status !== undefined ? 'status' : null;
    if (notifyKind) await notifyClientOfTicketUpdate(updated, notifyKind);

    // Key names / status only — never the message text (audit.ndjson is plaintext on disk).
    if (body.message?.trim()) {
      appendAudit({
        slug: updated.siteSlug,
        action: 'ticket.reply',
        ok: true,
        summary: `Replied to ticket "${updated.subject}"`,
        detail: { id: updated.id, status: updated.status },
      });
    } else if (body.status !== undefined) {
      appendAudit({
        slug: updated.siteSlug,
        action: 'ticket.status',
        ok: true,
        summary: `Ticket "${updated.subject}" → ${ticketStatusLabel(updated.status)}`,
        detail: { id: updated.id, status: updated.status },
      });
    }

    return NextResponse.json({ ticket: updated });
  } catch (e) {
    console.error('[/api/tickets] patch failed', e);
    return NextResponse.json({ error: 'Could not save that change.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  const samples = sampleMode();
  if (!samples && !ticketQueueConfigured()) {
    return NextResponse.json({ error: 'Ticket queue not configured.' }, { status: 503 });
  }

  let body: { id?: string };
  try {
    body = (await req.json()) as { id?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  if (!body?.id || typeof body.id !== 'string') {
    return NextResponse.json({ error: 'id is required.' }, { status: 400 });
  }

  if (samples) {
    return sampleStore().remove(body.id)
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: 'Ticket not found.' }, { status: 404 });
  }

  const existing = await getTicket(body.id);

  try {
    const found = await deleteTicket(body.id);
    if (!found) return NextResponse.json({ error: 'Ticket not found.' }, { status: 404 });
    // Its notes and follow-up date go with it.
    await deleteTicketMeta(body.id).catch(() => {});
    if (existing) {
      appendAudit({
        slug: existing.siteSlug,
        action: 'ticket.delete',
        ok: true,
        summary: `Deleted ticket "${existing.subject}"`,
        detail: { id: existing.id },
      });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[/api/tickets] delete failed', e);
    return NextResponse.json({ error: 'Could not delete that ticket.' }, { status: 500 });
  }
}
