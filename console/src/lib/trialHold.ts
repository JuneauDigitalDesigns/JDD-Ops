import 'server-only';
import Stripe from 'stripe';
import { zOperatorOrder, type OperatorOrder } from '@jdd/schema';
import { agencyOps, agencyOrders } from './salesOrders';
import { loadStripeKey } from './opsSecrets';
import { SITE_TRIAL_PROVISIONING_HOLD, trialFilingDecision, trialProvisioningDecision, type OrderTrialView } from './trialHoldRules';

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
 * A trial started on the website has no order, so the agency is asked about the site itself.
 *
 * When neither can be read these do not hold: nothing is blocked on an outage for a client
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

/**
 * A site's own trial, whichever way it was sold (`GET /api/ops/trials?slug=`). null when the agency
 * can't be asked, doesn't know the site, or is older than the endpoint.
 */
export async function siteTrial(slug: string): Promise<{ trial: OrderTrialView | null; paid: boolean } | null> {
  const { status, body } = await agencyOps(`/trials?slug=${encodeURIComponent(slug)}`);
  if (status !== 200) {
    if (status !== 404) console.error('[trialHold] could not ask the agency about', slug, status);
    return null;
  }
  return { trial: (body.trial as OrderTrialView | null | undefined) ?? null, paid: body.paid === true };
}

export async function trialFilingHold(slug: string, step: string): Promise<string | null> {
  const order = await orderForSite(slug);
  const own = order ? null : (await siteTrial(slug))?.trial;
  if (order ? order.pricing.kind !== 'trial' : !own) return trialFilingDecision({ step, trial: false, subscriptionStatus: null });

  let subscriptionStatus: string | null = null;
  try {
    const subscriptionId = (order ? await trialViewOf(order) : own)?.subscriptionId ?? null;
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
  if (!order) {
    const own = (await siteTrial(slug))?.trial;
    return own ? trialProvisioningDecision(own, SITE_TRIAL_PROVISIONING_HOLD) : null;
  }
  if (order.pricing.kind !== 'trial') return null;
  let view: OrderTrialView | null = null;
  try {
    view = await trialViewOf(order);
  } catch {
    view = null;
  }
  return trialProvisioningDecision(view);
}
