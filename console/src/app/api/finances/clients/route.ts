import { NextResponse } from 'next/server';
import { guardLocal } from '@/lib/financeGuard';
import { StripeClientsScopeError, getClientsSnapshot } from '@/lib/stripeClients';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET the Clients tab's subscriptions. `?refresh=1` bypasses the cache (the page's Refresh).
 *
 * A Stripe problem returns 200 with an empty list and a message, like /api/finances/income: the
 * rest of the page works without it.
 */
export async function GET(req: Request) {
  const gate = guardLocal(req);
  if (gate) return gate;
  const refresh = new URL(req.url).searchParams.get('refresh') === '1';
  try {
    return NextResponse.json({ snapshot: await getClientsSnapshot(refresh) });
  } catch (e) {
    const empty = { subs: [], fetchedAt: Date.now(), mode: null, truncated: false };
    const message =
      e instanceof StripeClientsScopeError
        ? e.message
        : e instanceof Error && e.message.startsWith('No Stripe key')
          ? e.message
          : 'Could not read subscriptions from Stripe. Check the server log.';
    return NextResponse.json({ snapshot: empty, error: message }, { status: 200 });
  }
}
