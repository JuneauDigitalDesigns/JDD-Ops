import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { listClientContexts } from '@/lib/clients';
import { readOrder } from '@/lib/salesOrders';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The clients promoted before payment, with where each order stands (client board, Site Build and
 * Promote Mockup E, approved 2026-11-27): Awaiting payment while the order waits, Payment
 * cancelled once it was cancelled or expired. A KV read per such client; supplementary, like the
 * roster's readiness lights.
 */
export async function GET(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'Available on localhost only.' }, { status: 403 });
  const clients = (await listClientContexts()).filter((c) => c.awaitingPayment);
  const unpaid: Record<string, { status: string | null; updatedAt: number | null; since: string; mockup: string }> = {};
  for (const c of clients) {
    const flag = c.awaitingPayment!;
    const order = await readOrder(flag.orderId).catch(() => null);
    unpaid[c.slug] = { status: order?.status ?? null, updatedAt: order?.updatedAt ?? null, since: flag.since, mockup: flag.mockup };
  }
  return NextResponse.json({ unpaid });
}
