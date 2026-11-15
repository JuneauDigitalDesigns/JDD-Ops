import { NextResponse } from 'next/server';
import { leadQueueConfigured, countNewLeadsSince } from '@/lib/leadQueue';
import { ticketQueueConfigured, countTicketsSince } from '@/lib/ticketStore';
import { meetingQueueConfigured, countScheduledOn } from '@/lib/meetingQueue';
import { isDay } from '@/lib/meetingTime';
import type { HomeCount, HomeCounts } from '@/lib/homeBadges';

/**
 * The home page's card badges, in one small read.
 *
 * Separate from /api/briefing on purpose: the briefing reads Stripe and every client's records, and
 * the badges must not wait on that. It reads only the leads that arrived since the last visit (the
 * badge counts those still in New), one ZCOUNT of tickets and one day's range of meetings, so its
 * cost doesn't grow with the roster and it makes no vendor calls.
 *
 * The "since" stamps come from the browser (the boards write them to localStorage when you leave
 * them), so the server has no notion of a visit. A missing stamp is a first-ever visit: count
 * nothing, matching the boards, which mark nothing new on a first visit.
 *
 * Each count fails on its own as 'error', which the page shows as a grey "?" — never as no badge.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function since(raw: string | null): number | null {
  if (!raw) return null;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

async function safely(configured: boolean, read: () => Promise<number>): Promise<HomeCount> {
  if (!configured) return 'error';
  try {
    return await read();
  } catch {
    return 'error';
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const leadsSince = since(url.searchParams.get('leadsSince'));
  const ticketsSince = since(url.searchParams.get('ticketsSince'));
  const day = url.searchParams.get('day') ?? '';

  const [leads, tickets, calendar] = await Promise.all([
    leadsSince === null ? 0 : safely(leadQueueConfigured(), () => countNewLeadsSince(leadsSince)),
    ticketsSince === null ? 0 : safely(ticketQueueConfigured(), () => countTicketsSince(ticketsSince)),
    isDay(day) ? safely(meetingQueueConfigured(), () => countScheduledOn(day)) : ('error' as const),
  ]);

  const body: HomeCounts = { leads, tickets, calendar };
  return NextResponse.json(body);
}
