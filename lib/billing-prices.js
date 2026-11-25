/**
 * lib/billing-prices.js — which Stripe monthly price ids a plan may be paying.
 *
 * `scripts/audit-billing.js` compares each site's subscription against the price its recorded plan
 * should be on. That used to be one env var per plan, which breaks in two ways once the plans
 * reprice (decided 2026-11-24):
 *
 *   - **A new plan.** The website plan has its own price (`STRIPE_PRICE_WEBSITE_MONTHLY`). Without
 *     it a `website` site had no expected price and was skipped, so a website client paying
 *     nothing, or paying the wrong plan, was never reported.
 *   - **A grandfathered price.** Starter + AI went from $197 to $297 for new clients, and today's
 *     clients stay on $197 (D3), on a price that stays active
 *     (`STRIPE_PRICE_STARTER_MONTHLY_LEGACY`). With one price per plan, every grandfathered
 *     client would be reported as drift against the new price, and the audit would be noise.
 *
 * So a plan accepts a LIST of price ids. The agency's plan mapping reads the same legacy variable;
 * this file holds only the jdd-ops side.
 *
 * The plan ids come from @jdd/schema (`PLAN_IDS`), and `test/billing-prices.test.mjs` fails when a
 * plan there has no entry here, so a fifth plan cannot be added without deciding its price.
 */
import { PLAN_IDS } from '@jdd/schema';

/** The env vars holding each plan's accepted monthly price ids. */
export const MONTHLY_PRICE_ENV = Object.freeze({
  website: ['STRIPE_PRICE_WEBSITE_MONTHLY'],
  starter: ['STRIPE_PRICE_STARTER_MONTHLY', 'STRIPE_PRICE_STARTER_MONTHLY_LEGACY'],
  growth: ['STRIPE_PRICE_GROWTH_MONTHLY'],
  enterprise: ['STRIPE_PRICE_ENTERPRISE_MONTHLY'],
});

/** `{ plan: [priceId, ...] }` for every plan in PLAN_IDS; unset variables are left out. */
export function acceptedPricesByPlan(env = process.env) {
  const out = {};
  for (const plan of PLAN_IDS) {
    out[plan] = (MONTHLY_PRICE_ENV[plan] ?? []).map((name) => env[name]).filter(Boolean);
  }
  return out;
}

/** `{ priceId: plan }`: the plan a price id belongs to, grandfathered prices included. */
export function planForPriceMap(env = process.env) {
  const out = {};
  for (const [plan, ids] of Object.entries(acceptedPricesByPlan(env))) {
    for (const id of ids) out[id] = plan;
  }
  return out;
}
