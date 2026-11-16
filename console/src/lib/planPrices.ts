/**
 * Which Stripe price belongs to which plan.
 *
 * Pure, and kept apart from `reconcileBilling.ts` so a test can run the real rule. Every plan is
 * month to month (Terms of Service, 2026-11-16), so each plan has one recurring price. A
 * subscription on any other price, such as a yearly one made by hand, is reported as drift.
 */

export interface PlanPriceIds {
  monthly?: string;
}

export type PlanPriceMap = Record<string, PlanPriceIds>;

/** The tier prices from jdd-ops/.env. Absent ids simply narrow what can be checked. */
export function planPricesFromEnv(env: Record<string, string | undefined>): PlanPriceMap {
  return {
    starter: { monthly: env.STRIPE_PRICE_STARTER_MONTHLY },
    growth: { monthly: env.STRIPE_PRICE_GROWTH_MONTHLY },
    enterprise: { monthly: env.STRIPE_PRICE_ENTERPRISE_MONTHLY },
  };
}

/** Every configured price for a plan. */
export function pricesFor(map: PlanPriceMap, plan: string): string[] {
  const p = map[plan];
  return p?.monthly ? [p.monthly] : [];
}

interface ItemLike {
  price?: { id?: string | null; unit_amount?: number | null; recurring?: unknown } | null;
}

/**
 * The item to check for drift: the one recurring item on a plan price, ignoring an add-on beside
 * it (the Search add-on is a second recurring item on the same subscription). With no single plan
 * item, the first recurring item, so a subscription on a price we don't sell is still reported.
 * This used to read `items.data[0]`, which may be the add-on.
 */
export function planItemFor<T extends ItemLike>(map: PlanPriceMap, items: T[]): T | null {
  const planPrices = new Set(Object.values(map).map((p) => p.monthly).filter(Boolean));
  const recurring = items.filter((i) => i.price && i.price.recurring != null);
  const plans = recurring.filter((i) => planPrices.has(i.price?.id ?? ''));
  return plans.length === 1 ? plans[0] : (recurring[0] ?? null);
}

/** The plan a price bills, or null for a price we don't sell. */
export function planForPrice(map: PlanPriceMap, priceId: string): string | null {
  for (const [plan, ids] of Object.entries(map)) {
    if (ids.monthly === priceId) return plan;
  }
  return null;
}
