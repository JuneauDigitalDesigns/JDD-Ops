// The Finances dashboard's money rules: what counts where, what the cost model says a plan can
// cost, and which plan a Stripe subscription is on.
//
// Expected figures are worked by hand in the comments, not copied from the implementation.
//
// Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CATEGORIES_VERSION,
  CLIENT_COST_CATEGORIES,
  TY2026_SETTINGS,
  withSettingsDefaults,
} from '../src/lib/financeTypes.ts';
import { deriveFinanceYear, quarterSchedule, safeHarborCents } from '../src/lib/financeDerive.ts';
import { estimateTax } from '../src/lib/taxEstimate.ts';
import {
  PLAN_FACTS,
  defaultCostModel,
  mergeCostModel,
  planMaxCost,
} from '../src/lib/financeCostModel.ts';
import { classifySubscription, revenueMovements } from '../src/lib/financeClients.ts';
import { TIERS } from '../src/lib/sales-tool.ts';

const usd = (d) => Math.round(d * 100);
const entry = (date, dollars, category) => ({ id: `${date}-${dollars}-${category}`, date, amountCents: usd(dollars), category, createdAt: date });
const months = (pairs) =>
  Array.from({ length: 12 }, (_, i) => {
    const m = `2026-${String(i + 1).padStart(2, '0')}`;
    const [g, f] = pairs[m] ?? [0, 0];
    return { month: m, grossCents: usd(g), feesCents: usd(f) };
  });

/* ── Client costs are a view, never a second deduction ──────────────────────────────────── */

test('a client-cost category moves spending above gross profit without changing net profit', () => {
  // November: $4,000 gross, $150 Stripe fees, a $300 Retell bill and a $500 ad spend.
  const income = months({ '2026-11': [4000, 150] });
  const expenses = [entry('2026-11-05', 300, 'client voice and phone'), entry('2026-11-10', 500, 'marketing')];
  const base = { taxYear: 2026, thisMonth: '2026-11', income, expenses, taxPayments: [], settings: TY2026_SETTINGS, today: '2026-11-27' };

  const y = deriveFinanceYear(base);
  // Client costs = fees 150 + Retell 300 = 450. Business = 500. Net = 4000 − 450 − 500 = 3050.
  assert.equal(y.month.clientCostsCents, usd(450));
  assert.equal(y.month.businessExpensesCents, usd(500));
  assert.equal(y.month.grossProfitCents, usd(3550));
  assert.equal(y.month.netCents, usd(3050));

  // Flip marketing to a client cost: the split moves, net profit does not.
  const flipped = deriveFinanceYear({
    ...base,
    settings: { ...TY2026_SETTINGS, categoryMeta: { marketing: { countsAs: 'client', scheduleCLine: '8 Advertising' } } },
  });
  assert.equal(flipped.month.clientCostsCents, usd(950));
  assert.equal(flipped.month.businessExpensesCents, 0);
  assert.equal(flipped.month.netCents, usd(3050));

  // The tax estimate deducts every expense and the fees exactly once: net 3050 for the month.
  assert.equal(y.projectedYear.netCents, flipped.projectedYear.netCents);
});

test('the set-aside rate comes from the projected year, not one month run as if it were a year', () => {
  // $2,000 net a month all year. Run alone, one month's $2,000 sits under the standard deduction
  // and owes only SE tax; the year owes income tax as well, so the year's rate is higher.
  const pairs = {};
  for (let i = 1; i <= 12; i++) pairs[`2026-${String(i).padStart(2, '0')}`] = [2000, 0];
  const y = deriveFinanceYear({
    taxYear: 2026,
    thisMonth: '2026-06',
    income: months(pairs),
    expenses: [],
    taxPayments: [],
    settings: TY2026_SETTINGS,
    today: '2026-06-20',
  });
  const oneMonthAlone = estimateTax({ grossCents: usd(2000), expensesCents: 0, stripeFeesCents: 0 }, TY2026_SETTINGS);
  assert.equal(y.projectedYear.netCents, usd(24000));
  assert.ok(y.month.setAsideCents > oneMonthAlone.setAsideCents, 'month set-aside uses the year rate');
  assert.equal(y.month.setAsideCents, Math.round(usd(2000) * y.rate));
});

/* ── Set-aside method and cushion ───────────────────────────────────────────────────────── */

test('flat method holds back a share of net profit; the cushion adds on top of either method', () => {
  const inputs = { grossCents: usd(30000), expensesCents: usd(6000), stripeFeesCents: 0 };
  const flat = estimateTax(inputs, { ...TY2026_SETTINGS, setAsideMethod: 'flat', flatRate: 0.25 });
  assert.equal(flat.setAsideCents, usd(6000)); // 25% of $24,000
  const cushioned = estimateTax(inputs, { ...TY2026_SETTINGS, setAsideMethod: 'flat', flatRate: 0.25, cushionRate: 0.1 });
  assert.equal(cushioned.setAsideCents, usd(6600)); // $6,000 plus 10%
  const brackets = estimateTax(inputs, { ...TY2026_SETTINGS, cushionRate: 0.1 });
  assert.equal(brackets.setAsideCents, Math.round(brackets.calculatedCents * 1.1));
});

/* ── Estimated payments ─────────────────────────────────────────────────────────────────── */

test('quarter dues are cumulative, so an early loss offsets later profit', () => {
  // Q1 loses $1,000, Q2 earns $3,000, Q3 earns $3,000, Q4 nothing. Rate 20%.
  const net = [-1000, 0, 0, 1500, 1500, 1000, 1000, 1000, 0, 0, 0, 0].map((d) => ({ netCents: usd(d) }));
  const q = quarterSchedule(2026, net, 0.2, [], '2026-11-27');
  assert.equal(q[0].dueCents, 0); // cumulative −1000
  assert.equal(q[1].dueCents, usd(400)); // cumulative 2000 × 20%
  assert.equal(q[2].dueCents, usd(600)); // cumulative 5000 × 20% = 1000, less 400
  assert.equal(q[3].dueCents, 0);
  assert.equal(q[0].status, 'none');
  assert.equal(q[1].status, 'short'); // 15 Jun has passed, nothing paid
});

test('a payment counts toward the first due date on or after it; early January belongs to last year', () => {
  const net = Array.from({ length: 12 }, () => ({ netCents: usd(1000) }));
  const payments = [
    entry('2026-01-10', 999, undefined), // last year's Q4
    entry('2026-04-15', 200, undefined), // Q1, on the day
    entry('2026-09-14', 300, undefined), // Q3
    entry('2027-01-20', 50, undefined), // late Q4, inside the window
  ];
  const q = quarterSchedule(2026, net, 0.2, payments, '2026-11-27');
  assert.deepEqual(
    q.map((x) => x.paidCents),
    [usd(200), 0, usd(300), usd(50)],
  );
});

test('safe harbor is the smaller of 90% of this year and 100% (or 110%) of last year', () => {
  assert.equal(safeHarborCents(usd(10000), 0), null);
  assert.equal(safeHarborCents(usd(10000), usd(5000)), usd(5000));
  assert.equal(safeHarborCents(usd(10000), usd(20000)), usd(9000));
  assert.equal(safeHarborCents(usd(10000), usd(5000), true), usd(5500));
});

/* ── Settings migration ─────────────────────────────────────────────────────────────────── */

test('an older stored category list gains the client-cost categories once, and a deleted one stays deleted', () => {
  const old = withSettingsDefaults({ categories: ['software', 'marketing'] });
  assert.deepEqual(old.categories, ['software', 'marketing', ...CLIENT_COST_CATEGORIES]);
  assert.equal(old.categoriesVersion, CATEGORIES_VERSION);

  // Saved after the owner removed one: the version is stamped, so it is not re-added.
  const after = withSettingsDefaults({ categories: ['software', 'client platform'], categoriesVersion: CATEGORIES_VERSION });
  assert.deepEqual(after.categories, ['software', 'client platform']);

  // A settings document from before the method fields existed still computes a set-aside.
  const legacy = withSettingsDefaults({ standardDeductionCents: 1_610_000 });
  assert.equal(legacy.setAsideMethod, 'brackets');
  assert.equal(legacy.cushionRate, 0);
});

/* ── The cost model ─────────────────────────────────────────────────────────────────────── */

test('Pro at its worst month, worked by hand', () => {
  // Repriced 2026-12-03: Pro's monthly fee is $197 (was $297), so only the Stripe processing fee
  // and the total change here; every other cost is driven by calls/minutes, not price.
  // Stripe: $197 × 3.6% + $0.30 = $7.39
  // Voice: 100 min × ($0.0828 Retell + $0.0085 + $0.004 Twilio) = $9.53,
  //        plus 65.8 calls × 0.25 min ring × ($0.0085 + $0.014) = $0.37 → $9.90
  // Forwarding: 250 calls × 73% × 3 min × $0.0225 = $12.32
  // Texts: (65.8 AI calls + 40 leads) × 2.625 segments × $0.0133 = $3.69
  // Number $1.15, storage $0.06. Total $34.51.
  const L = planMaxCost('starter', defaultCostModel());
  assert.equal(L.stripe, 739);
  assert.equal(L.voice, 990);
  assert.equal(L.forwarding, 1232);
  assert.equal(L.texts, 369);
  assert.equal(L.numbers, 115);
  assert.equal(L.campaign, 0);
  assert.equal(L.total, 3451);
});

test('every plan has a ceiling, and the website plan carries no voice or phone cost', () => {
  const m = defaultCostModel();
  const web = planMaxCost('website', m);
  assert.equal(web.voice + web.forwarding + web.texts + web.numbers + web.campaign, 0);
  assert.equal(web.total, 385); // $97 × 3.6% + $0.30 = $3.79, plus $0.06 storage
  // Growth spends its 350 minutes on callbacks: 350 × ($0.0828 + $0.018) = $35.28.
  assert.equal(planMaxCost('growth', m).voice, 3528);
  // Enterprise: three numbers and a 1,050-minute pool.
  assert.equal(planMaxCost('enterprise', m).numbers, 345);
  assert.equal(planMaxCost('enterprise', m).voice, 10584);
});

test('an open rate adds nothing until a number is saved, and junk stored values are ignored', () => {
  const m = defaultCostModel();
  assert.equal(m.rates.domain, null);
  const withDomain = mergeCostModel({ rates: { domain: 0.93, retellInfra: 'oops', notARate: 5 } });
  assert.equal(withDomain.rates.domain, 0.93);
  assert.equal(withDomain.rates.retellInfra, 0.055);
  assert.equal(planMaxCost('website', withDomain).hosting, 99); // $0.06 + $0.93
});

test('plan prices in the cost model match the sales tool', () => {
  for (const t of TIERS) {
    assert.equal(`$${(PLAN_FACTS[t.id].monthlyCents / 100).toLocaleString('en-US')}`, t.monthly, `${t.id} monthly`);
    assert.equal(`+ $${PLAN_FACTS[t.id].setupCents / 100} setup`, t.setup, `${t.id} setup`);
  }
});

/* ── Which plan a subscription is on ────────────────────────────────────────────────────── */

const sub = (over) => ({
  id: 'sub_1',
  status: 'active',
  created: Date.UTC(2026, 9, 3) / 1000,
  metadata: {},
  items: { data: [{ price: { id: 'price_x', unit_amount: 49_700, recurring: { interval: 'month', interval_count: 1 } }, quantity: 1 }] },
  customer: { id: 'cus_1', name: 'Sample Electric', email: 'owner@example.com' },
  ...over,
});

test('a subscription with no plan in metadata and no known price is unknown, never Starter', () => {
  const row = classifySubscription(sub({}), { starter: ['price_starter'] });
  assert.equal(row.plan, null);
  assert.equal(row.planSource, null);
  assert.equal(row.monthlyCents, 49_700);
});

test('metadata names the plan first; a known price id names it otherwise', () => {
  assert.equal(classifySubscription(sub({ metadata: { plan: 'growth', site_slug: 'sample-electric' } }), {}).plan, 'growth');
  const byPrice = classifySubscription(sub({}), { growth: ['price_x'] });
  assert.equal(byPrice.plan, 'growth');
  assert.equal(byPrice.planSource, 'price');
  // A made-up plan in metadata is not trusted.
  assert.equal(classifySubscription(sub({ metadata: { plan: 'platinum' } }), {}).plan, null);
});

test('add-on items are split from the plan item, and an unfinished checkout is not a client', () => {
  const s = sub({
    metadata: { plan: 'growth' },
    items: {
      data: [
        { price: { id: 'price_growth', unit_amount: 49_700, recurring: { interval: 'month' } }, quantity: 1 },
        { price: { id: 'price_search', unit_amount: 19_700, recurring: { interval: 'month' } }, quantity: 1 },
      ],
    },
  });
  const row = classifySubscription(s, { growth: ['price_growth'] });
  assert.equal(row.planCents, 49_700);
  assert.equal(row.addOnCents, 19_700);
  assert.equal(classifySubscription(sub({ status: 'incomplete_expired' }), {}), null);
});

test('revenue movements put a start and an end in their own months', () => {
  const rows = [
    classifySubscription(sub({ id: 'a', created: Date.UTC(2026, 10, 2) / 1000 }), {}),
    classifySubscription(sub({ id: 'b', status: 'canceled', created: Date.UTC(2026, 6, 1) / 1000, ended_at: Date.UTC(2026, 10, 20) / 1000 }), {}),
  ];
  const nov = revenueMovements(rows, 2026)[10];
  assert.equal(nov.newCents, 49_700);
  assert.equal(nov.endedCents, -49_700);
});
