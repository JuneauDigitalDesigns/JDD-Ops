/**
 * Every Stripe price the agency sells on, named once: each plan × monthly and onboarding. Annual
 * prepay was withdrawn on 2026-11-16 (every plan is month to month), so its prices are gone too.
 *
 * The go-live price copier, env sync, preflight and the go-live wizard's env rows each used to
 * carry their own hand-written list, and each fell behind as the price set grew. The copier once
 * covered only some of them (onboarding for Starter only, a leftover of Starter once being the
 * only plan with an onboarding fee), so going live would have left the Growth/Enterprise
 * onboarding fee pointing at test-mode prices. Deriving every
 * list from this one means a new plan or kind is added in exactly one place.
 *
 * Pure, with no `server-only`, so the test can import it.
 */

export const PRICE_TIERS = ['website', 'starter', 'growth', 'enterprise'] as const;
export const PRICE_KINDS = ['monthly', 'onboarding'] as const;

export type PriceTier = (typeof PRICE_TIERS)[number];
export type PriceKind = (typeof PRICE_KINDS)[number];

export interface PriceKeySpec {
  /** The env var that holds the price id, e.g. `STRIPE_PRICE_GROWTH_MONTHLY`. */
  key: string;
  tier: PriceTier;
  kind: PriceKind;
}

export function priceKey(tier: PriceTier, kind: PriceKind): string {
  return `STRIPE_PRICE_${tier.toUpperCase()}_${kind.toUpperCase()}`;
}

export const STRIPE_PRICE_SPECS: readonly PriceKeySpec[] = PRICE_TIERS.flatMap((tier) =>
  PRICE_KINDS.map((kind) => ({ key: priceKey(tier, kind), tier, kind })),
);

export const STRIPE_PRICE_KEYS: readonly string[] = STRIPE_PRICE_SPECS.map((s) => s.key);
