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

/** The plan a price bills, or null for a price we don't sell. */
export function planForPrice(map: PlanPriceMap, priceId: string): string | null {
  for (const [plan, ids] of Object.entries(map)) {
    if (ids.monthly === priceId) return plan;
  }
  return null;
}
