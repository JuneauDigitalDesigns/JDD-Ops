/**
 * Turning Stripe subscriptions into the Clients tab's rows. Pure: no I/O, no Stripe SDK.
 *
 * ── Which plan a subscription is on ─────────────────────────────────────────────────────────
 *
 * 1. `metadata.plan`, which the agency writes on every checkout and every plan change
 *    (order-checkout.ts, checkout/route.ts, plan-billing.ts).
 * 2. Otherwise the plan whose monthly price id is on the subscription
 *    (STRIPE_PRICE_{PLAN}_MONTHLY in jdd-ops/.env, plus any legacy ids).
 * 3. Otherwise null, shown as "Plan unknown" and left out of the cost estimate.
 *
 * Never a default: an unknown plan read as Starter would cost a Growth client at a third of its
 * real ceiling (the rule CLAUDE.md states for onboard.js: nothing defaults to Starter).
 */

import { PLAN_ORDER, type PlanId } from './financeCostModel';
import type { Cents } from './financeTypes';

export interface StripeItemLike {
  price?: {
    id?: string;
    unit_amount?: number | null;
    recurring?: { interval?: string; interval_count?: number } | null;
  } | null;
  quantity?: number | null;
}

export interface StripeCustomerLike {
  id?: string;
  name?: string | null;
  email?: string | null;
  deleted?: boolean;
}

export interface StripeSubscriptionLike {
  id: string;
  status: string;
  /** Unix seconds. */
  created: number;
  ended_at?: number | null;
  metadata?: Record<string, string> | null;
  items?: { data?: StripeItemLike[] } | null;
  customer?: string | StripeCustomerLike | null;
}

export interface ClientSub {
  id: string;
  /** Customer name, else email, else the site slug, else the subscription id. */
  name: string;
  siteSlug: string | null;
  plan: PlanId | null;
  planSource: 'metadata' | 'price' | null;
  /** Every recurring item, as a monthly amount. */
  monthlyCents: Cents;
  /** The plan item alone. */
  planCents: Cents;
  /** monthlyCents − planCents: Search Growth and any other add-on items. */
  addOnCents: Cents;
  /**
   * Being billed now. False during a 14-day free trial (2026-12-03): nothing has been charged and
   * the trial may end unpaid, so it is not revenue until the first charge goes through.
   */
  active: boolean;
  /** On a free trial: a client, not yet revenue. */
  trial: boolean;
  /** YYYY-MM-DD */
  startedAt: string;
  /** YYYY-MM-DD, or null while running. */
  endedAt: string | null;
}

export type PlanPriceIds = Partial<Record<PlanId, string[]>>;

/**
 * Statuses that mean the client is being billed. `trialing` is not one: a free trial charges
 * nothing until it ends, so counting it would show revenue that may never arrive.
 */
const LIVE = new Set(['active', 'past_due', 'unpaid']);
/** Statuses for a checkout that never completed: not a client at all. */
const NEVER_STARTED = new Set(['incomplete', 'incomplete_expired']);

function monthlyOf(item: StripeItemLike): Cents {
  const amount = (item.price?.unit_amount ?? 0) * (item.quantity ?? 1);
  const rec = item.price?.recurring;
  if (!rec) return 0;
  const every = rec.interval_count || 1;
  switch (rec.interval) {
    case 'month':
      return Math.round(amount / every);
    case 'year':
      return Math.round(amount / (12 * every));
    case 'week':
      return Math.round((amount * 52) / (12 * every));
    case 'day':
      return Math.round((amount * 365) / (12 * every));
    default:
      return 0;
  }
}

const isoDay = (sec: number) => new Date(sec * 1000).toISOString().slice(0, 10);

export function classifySubscription(sub: StripeSubscriptionLike, priceIds: PlanPriceIds): ClientSub | null {
  if (NEVER_STARTED.has(sub.status)) return null;

  const items = sub.items?.data ?? [];
  const metaPlan = sub.metadata?.plan;
  let plan: PlanId | null = null;
  let planSource: ClientSub['planSource'] = null;
  if (metaPlan && (PLAN_ORDER as string[]).includes(metaPlan)) {
    plan = metaPlan as PlanId;
    planSource = 'metadata';
  }

  // The plan's own item: the one whose price id is a known plan price; else the dearest item.
  let planItem: StripeItemLike | undefined;
  for (const p of PLAN_ORDER) {
    const ids = priceIds[p] ?? [];
    const hit = items.find((it) => it.price?.id && ids.includes(it.price.id));
    if (hit) {
      planItem = hit;
      if (!plan) {
        plan = p;
        planSource = 'price';
      }
      break;
    }
  }
  if (!planItem) planItem = [...items].sort((a, b) => monthlyOf(b) - monthlyOf(a))[0];

  const monthlyCents = items.reduce((s, it) => s + monthlyOf(it), 0);
  const planCents = planItem ? monthlyOf(planItem) : 0;

  const customer = typeof sub.customer === 'object' && sub.customer && !sub.customer.deleted ? sub.customer : null;
  const siteSlug = sub.metadata?.site_slug || null;

  return {
    id: sub.id,
    name: customer?.name || customer?.email || siteSlug || sub.id,
    siteSlug,
    plan,
    planSource,
    monthlyCents,
    planCents,
    addOnCents: monthlyCents - planCents,
    active: LIVE.has(sub.status),
    trial: sub.status === 'trialing',
    startedAt: isoDay(sub.created),
    endedAt: sub.ended_at ? isoDay(sub.ended_at) : null,
  };
}

export interface Movement {
  /** YYYY-MM */
  month: string;
  newCents: Cents;
  /** Negative. */
  endedCents: Cents;
}

/** Monthly revenue that started and stopped in each month of the year, from subscription dates. */
export function revenueMovements(subs: ClientSub[], taxYear: number): Movement[] {
  return Array.from({ length: 12 }, (_, i) => {
    const month = `${taxYear}-${String(i + 1).padStart(2, '0')}`;
    const started = subs.filter((s) => s.startedAt.startsWith(month)).reduce((a, s) => a + s.monthlyCents, 0);
    const ended = subs.filter((s) => s.endedAt?.startsWith(month)).reduce((a, s) => a + s.monthlyCents, 0);
    return { month, newCents: started, endedCents: -ended };
  });
}
