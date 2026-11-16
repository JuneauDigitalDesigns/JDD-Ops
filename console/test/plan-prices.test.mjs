// The billing drift check's price rule (src/lib/planPrices.ts, used by reconcileBilling.ts).
//
// It used to know only each tier's MONTHLY price, so every annual client — billed exactly right
// on the annual price — got a red "Recorded as growth, paying for (unrecognised price)" finding
// telling the operator the portal was gating them on the wrong tier. On that code the first test
// fails: the annual price was not a price of any plan.
//
// Run: npm test   (node's built-in runner, via tsx for the .ts imports)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planForPrice, planItemFor, planPricesFromEnv, pricesFor } from '../src/lib/planPrices.ts';

const env = {
  STRIPE_PRICE_STARTER_MONTHLY: 'price_s_m',
  STRIPE_PRICE_STARTER_ANNUAL: 'price_s_y',
  STRIPE_PRICE_GROWTH_MONTHLY: 'price_g_m',
  STRIPE_PRICE_GROWTH_ANNUAL: 'price_g_y',
  STRIPE_PRICE_ENTERPRISE_MONTHLY: 'price_e_m',
};

// Annual prepay was withdrawn on 2026-11-16: each plan has one monthly price, and a subscription
// left on a yearly price (even one still named in an old .env) is drift, not a plan we sell.
test('each plan is its one monthly price', () => {
  const map = planPricesFromEnv(env);
  assert.deepEqual(pricesFor(map, 'growth'), ['price_g_m']);
  assert.equal(planForPrice(map, 'price_g_m'), 'growth');
});

test('a yearly price is not a price of any plan', () => {
  const map = planPricesFromEnv(env);
  assert.equal(planForPrice(map, 'price_g_y'), null);
  assert.equal(pricesFor(map, 'growth').includes('price_g_y'), false);
});

test('a client paying for another tier is still drift', () => {
  const map = planPricesFromEnv(env);
  assert.equal(pricesFor(map, 'starter').includes('price_g_m'), false);
  assert.equal(planForPrice(map, 'price_unknown'), null);
});

// The Search add-on is a second recurring item on the same subscription. The drift check read
// `items.data[0]`, so a subscription listing the add-on first was reported as "paying for
// (unrecognised price)" when the plan was billed exactly right.
test('the drift check reads the plan item, not whichever item is listed first', () => {
  const map = planPricesFromEnv(env);
  const addon = { price: { id: 'price_search', recurring: { interval: 'month' } } };
  const growth = { price: { id: 'price_g_m', recurring: { interval: 'month' } } };
  const onboarding = { price: { id: 'price_onb', recurring: null } };
  assert.equal(planItemFor(map, [addon, growth]), growth);
  assert.equal(planItemFor(map, [onboarding, growth, addon]), growth);
  // No plan price at all: still the first recurring item, so it is reported as drift.
  assert.equal(planItemFor(map, [onboarding, addon]), addon);
  assert.equal(planItemFor(map, []), null);
});
