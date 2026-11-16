import { NextResponse } from 'next/server';
import { leadQueueConfigured, countNewLeadsSince } from '@/lib/leadQueue';
import { ticketQueueConfigured, countOpenTickets } from '@/lib/ticketStore';
import { meetingQueueConfigured, countScheduledOn } from '@/lib/meetingQueue';
import { intakeQueueConfigured, countSelfServeSignupsSince } from '@/lib/intakeQueue';
import { readBoardOpened } from '@/lib/boardOpenedStore';
import { newSince, type Board } from '@/lib/boardOpened';
import { isDay } from '@/lib/meetingTime';
import type { HomeCount, HomeCounts } from '@/lib/homeBadges';

/**
 * The home page's card badges, in one small read.
 *
 * Separate from /api/briefing on purpose: the briefing reads Stripe and every client's records, and
 * the badges must not wait on that. KV only, no vendor calls:
 *   - Clients: self-serve signups since the Clients board was last opened (intakeQueue);
 *   - Leads: leads still in New that arrived since Live Leads was last opened (leadQueue);
 *   - Tickets: tickets open and not started (ticketStore);
 *   - Calendar: today's meetings still Scheduled (meetingQueue).
 *
 * "Last opened" is each board's stamp in console KV (lib/boardOpened), read here and never written:
 * only opening the board moves it. No stamp yet means the last 7 days. It used to come from each
 * browser's localStorage, which left a window that had never opened a board with no badge at all
 * (front-to-back test, 2026-11-15).
 *
 * Each count fails on its own as 'error', which the page shows as a grey "?", never as no badge.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function safely(configured: boolean, read: () => Promise<number>): Promise<HomeCount> {
  if (!configured) return 'error';
  try {
    return await read();
  } catch {
    return 'error';
  }
}

/** Count since a board's last opening; a stamp that can't be read fails the count, not the page. */
const sinceOpened = async (board: Board) => newSince(await readBoardOpened(board));

export async function GET(req: Request) {
  const day = new URL(req.url).searchParams.get('day') ?? '';

  const [clients, leads, tickets, calendar] = await Promise.all([
    safely(intakeQueueConfigured(), async () => countSelfServeSignupsSince(await sinceOpened('clients'))),
    safely(leadQueueConfigured(), async () => countNewLeadsSince(await sinceOpened('leads'))),
    safely(ticketQueueConfigured(), () => countOpenTickets()),
    isDay(day) ? safely(meetingQueueConfigured(), () => countScheduledOn(day)) : ('error' as const),
  ]);

  const body: HomeCounts = { clients, leads, tickets, calendar };
  return NextResponse.json(body);
}
