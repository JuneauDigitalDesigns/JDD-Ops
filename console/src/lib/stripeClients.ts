import 'server-only';
import Stripe from 'stripe';
import { loadStripeKey, loadStripePlanPriceIds } from './opsSecrets';
import { classifySubscription, type ClientSub, type StripeSubscriptionLike } from './financeClients';

/**
 * Every subscription Stripe holds, as Clients tab rows. Read-only: `subscriptions.list` and
 * nothing else, the same posture as stripeIncome.ts.
 *
 * `status: 'all'` so cancelled subscriptions are there for the revenue-movements chart.
 * The customer is expanded for a name to show; the key already reads customers for
 * /api/manage/stripe-lookup.
 *
 * Cached in process for five minutes like the income snapshot, and for the same reason.
 */

export interface ClientsSnapshot {
  subs: ClientSub[];
  fetchedAt: number;
  mode: 'test' | 'live' | 'unknown' | null;
  /** More subscriptions exist than were read. */
  truncated: boolean;
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_PAGES = 10;
let cache: ClientsSnapshot | null = null;

export class StripeClientsScopeError extends Error {
  constructor() {
    super(
      'This Stripe key cannot read subscriptions or customers. Add the subscription:read and ' +
        'customer:read permissions to STRIPE_READONLY_KEY in the Stripe dashboard, then refresh.',
    );
    this.name = 'StripeClientsScopeError';
  }
}

export async function getClientsSnapshot(refresh = false): Promise<ClientsSnapshot> {
  if (!refresh && cache && Date.now() - cache.fetchedAt < CACHE_TTL_MS) return cache;

  const { key, mode } = loadStripeKey();
  if (!key) throw new Error('No Stripe key configured.');
  const stripe = new Stripe(key, { typescript: true });
  const priceIds = loadStripePlanPriceIds();

  const subs: ClientSub[] = [];
  let truncated = false;
  let startingAfter: string | undefined;
  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      const res = await stripe.subscriptions.list({
        status: 'all',
        limit: 100,
        expand: ['data.customer'],
        ...(startingAfter ? { starting_after: startingAfter } : {}),
      });
      for (const sub of res.data) {
        const row = classifySubscription(sub as unknown as StripeSubscriptionLike, priceIds);
        if (row) subs.push(row);
      }
      if (!res.has_more) {
        truncated = false;
        break;
      }
      truncated = true;
      startingAfter = res.data[res.data.length - 1]?.id;
      if (!startingAfter) break;
    }
  } catch (err) {
    const e = err as { type?: string; code?: string; statusCode?: number; message?: string };
    if (
      e?.type === 'StripePermissionError' ||
      e?.code === 'api_key_insufficient_scope' ||
      (e?.statusCode === 403 && /permission|scope/i.test(e?.message ?? ''))
    ) {
      throw new StripeClientsScopeError();
    }
    // Never surface the raw Stripe error; log it, raise a generic one.
    console.error('[finances/stripeClients] subscription read failed', err);
    throw new Error('Could not read subscriptions from Stripe. Check the server log.');
  }

  cache = { subs, fetchedAt: Date.now(), mode, truncated };
  return cache;
}
