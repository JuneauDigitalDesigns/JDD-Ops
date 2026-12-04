import 'server-only';
import Stripe from 'stripe';
import { zOperatorOrder, type OperatorOrder } from '@jdd/schema';
import { agencyOrders } from './salesOrders';
import { loadStripeKey } from './opsSecrets';
import { trialFilingDecision, trialProvisioningDecision, type OrderTrialView } from './trialHoldRules';

/**
 * The 14-day free trial's holds (Xander, 2026-12-03). A client on a free trial has paid nothing,
 * so two things wait:
 *
 *   - real provisioning (`onboard.js`: a number, an agent, a project) waits until the trial's
 *     subscription exists, which is what charges them on day 14. It is created when they submit
 *     the onboarding form; if Stripe failed then, "Start trial billing" creates it.
 *   - the A2P filings that cost money (the brand and the campaign) wait until the trial's first
 *     charge has gone through. The free TrustHub steps are not held.
 *
 * When the order can't be read these do not hold: nothing is blocked on an outage for a client
 * who isn't on a trial.
 */

/** The paid operator order behind a site, or null (a self-serve client, or unreadable). */
async function orderForSite(slug: string): Promise<OperatorOrder | null> {
  try {
    const listed = await agencyOrders('?status=paid,fulfilled');
    const orders = Array.isArray(listed.body.orders) ? (listed.body.orders as unknown[]) : [];
    return (
      orders
        .map((o) => zOperatorOrder.safeParse(o))
        .flatMap((r) => (r.success ? [r.data] : []))
        .find((o) => o.siteSlug === slug) ?? null
    );
  } catch {
    return null;
  }
}

/** The agency's view of a trial order's billing (`GET /api/ops/orders/:id` → `trial`). */
async function trialViewOf(order: OperatorOrder): Promise<OrderTrialView | null> {
  const detail = await agencyOrders(`/${encodeURIComponent(order.id)}`);
  return (detail.body.trial as OrderTrialView | null | undefined) ?? null;
}

export async function trialFilingHold(slug: string, step: string): Promise<string | null> {
  const order = await orderForSite(slug);
  if (!order || order.pricing.kind !== 'trial') return trialFilingDecision({ step, trial: false, subscriptionStatus: null });

  let subscriptionStatus: string | null = null;
  try {
    const subscriptionId = (await trialViewOf(order))?.subscriptionId ?? null;
    const { key } = loadStripeKey();
    if (subscriptionId && key) subscriptionStatus = (await new Stripe(key).subscriptions.retrieve(subscriptionId)).status;
  } catch {
    // Unknown counts as unpaid: this is a trial client, and the filing costs money.
    subscriptionStatus = null;
  }
  return trialFilingDecision({ step, trial: true, subscriptionStatus });
}

export async function trialProvisioningHold(slug: string): Promise<string | null> {
  const order = await orderForSite(slug);
  if (!order || order.pricing.kind !== 'trial') return null;
  let view: OrderTrialView | null = null;
  try {
    view = await trialViewOf(order);
  } catch {
    view = null;
  }
  return trialProvisioningDecision(view);
}
