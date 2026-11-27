/**
 * Every figure the /finances page and the briefing's Money panel show, derived in one place.
 *
 * Pure: no `server-only`, no I/O. FinancesView (client) and financeOverview.ts (server) both call
 * `deriveFinanceYear`, so the briefing can never show a net profit or set-aside the page disagrees
 * with. Before this module each kept its own copy of the month/YTD derivation.
 *
 * ── Real money only ─────────────────────────────────────────────────────────────────────────
 *
 * Every amount here is either read from Stripe (gross, Stripe fees) or typed into the expense
 * ledger. The per-plan cost model (financeCostModel.ts) is never added in: it is an estimate of
 * what a client COULD cost, used on the Clients and Cost model tabs. Adding it here would count
 * the same Retell or Twilio bill twice (once modelled, once logged) and would put estimates into
 * the tax figures.
 *
 * Client costs = Stripe fees + expenses whose category counts as a client cost.
 * Business expenses = every other expense.
 * Net profit = gross − both. That is the same net the tax estimate has always used: the split
 * only changes where a cost is shown, never whether it is deducted.
 *
 * ── The set-aside rate ──────────────────────────────────────────────────────────────────────
 *
 * Tax is owed on the year, not the month. Running the full calculation on one month's profit
 * applies a whole year's standard deduction to it and shows almost nothing to set aside. So the
 * year is projected (actual months so far, later months at the average of the last three
 * complete ones), the estimate is run once on that, and its effective rate is applied to each
 * month and to the year so far.
 */

import {
  categoryMetaFor,
  type Cents,
  type CountsAs,
  type FinanceSettings,
  type LedgerEntry,
  type MonthIncome,
  type TaxEstimate,
} from './financeTypes';
import { estimateTax, quarterlyDueDates } from './taxEstimate';

export interface MonthFlow {
  /** YYYY-MM */
  month: string;
  grossCents: Cents;
  stripeFeesCents: Cents;
  /** Expenses in categories that count as client costs. */
  clientExpensesCents: Cents;
  /** Stripe fees plus clientExpensesCents. */
  clientCostsCents: Cents;
  grossProfitCents: Cents;
  businessExpensesCents: Cents;
  netCents: Cents;
  /** max(0, net) × the year's rate. */
  setAsideCents: Cents;
  /** net − setAside. */
  keptCents: Cents;
  /** True for a month after the current one, filled from the projection. */
  projected: boolean;
}

export interface CategoryTotal {
  category: string;
  countsAs: CountsAs;
  scheduleCLine: string | null;
  cents: Cents;
}

export type QuarterStatus = 'none' | 'paid' | 'short' | 'due';

export interface QuarterRow {
  quarter: 1 | 2 | 3 | 4;
  /** Index range of the months the payment covers (IRS periods: Jan–Mar, Apr–May, Jun–Aug, Sep–Dec). */
  firstMonth: number;
  lastMonth: number;
  dueDate: string;
  /** Profit earned in the period, actual where the month has happened, projected after. */
  profitCents: Cents;
  /** The share of the year's set-aside that falls due by this date. */
  dueCents: Cents;
  paidCents: Cents;
  status: QuarterStatus;
}

export interface FinanceYear {
  taxYear: number;
  /** YYYY-MM the headline is scoped to. */
  thisMonth: string;
  /** 12 rows, January first. Months after thisMonth are projections. */
  months: MonthFlow[];
  month: MonthFlow;
  ytd: {
    grossCents: Cents;
    stripeFeesCents: Cents;
    clientExpensesCents: Cents;
    clientCostsCents: Cents;
    businessExpensesCents: Cents;
    netCents: Cents;
  };
  /** The projected full year the rate comes from. */
  projectedYear: TaxEstimate;
  /** Set-aside as a share of net profit, applied to every month. */
  rate: number;
  /** max(0, ytd net) × rate. */
  owedYtdCents: Cents;
  /** This month's spending by category, largest first. */
  categoriesThisMonth: CategoryTotal[];
  quarters: QuarterRow[];
  taxPaidCents: Cents;
}

export interface DeriveInput {
  taxYear: number;
  /** YYYY-MM. Months after it are projected; pass December to treat the whole year as actual. */
  thisMonth: string;
  income: MonthIncome[];
  expenses: LedgerEntry[];
  taxPayments: LedgerEntry[];
  settings: FinanceSettings;
  /** YYYY-MM-DD, decides which due dates have passed. */
  today: string;
}

const PERIODS: Array<[number, number]> = [
  [0, 2],
  [3, 4],
  [5, 7],
  [8, 11],
];

/** Does this expense count as a client cost under these settings? */
export function isClientCost(entry: Pick<LedgerEntry, 'category'>, settings: FinanceSettings): boolean {
  return categoryMetaFor(entry.category, settings.categoryMeta).countsAs === 'client';
}

function monthKey(taxYear: number, i: number): string {
  return `${taxYear}-${String(i + 1).padStart(2, '0')}`;
}

export function deriveFinanceYear(input: DeriveInput): FinanceYear {
  const { taxYear, income, expenses, taxPayments, settings, today } = input;
  const thisIdx = thisMonthIndex(taxYear, input.thisMonth);
  const thisMonth = monthKey(taxYear, thisIdx);

  // Actual figures per month.
  const actual = Array.from({ length: 12 }, (_, i) => {
    const m = monthKey(taxYear, i);
    const inc = income.find((x) => x.month === m);
    let client = 0;
    let business = 0;
    for (const e of expenses) {
      if (!e.date.startsWith(m)) continue;
      if (isClientCost(e, settings)) client += e.amountCents;
      else business += e.amountCents;
    }
    return {
      gross: inc?.grossCents ?? 0,
      fees: inc?.feesCents ?? 0,
      client,
      business,
    };
  });

  // Projection for the months after this one: the average of the last three complete months.
  const complete = actual.slice(Math.max(0, thisIdx - 3), thisIdx);
  const basis = complete.length ? complete : [actual[thisIdx]];
  const avg = (k: 'gross' | 'fees' | 'client' | 'business') =>
    Math.round(basis.reduce((s, x) => s + x[k], 0) / basis.length);
  const proj = { gross: avg('gross'), fees: avg('fees'), client: avg('client'), business: avg('business') };

  const rows = actual.map((a, i) => (i > thisIdx ? { ...proj } : a));

  const sum = (k: 'gross' | 'fees' | 'client' | 'business', upTo: number) =>
    rows.slice(0, upTo + 1).reduce((s, x) => s + x[k], 0);

  const projectedYear = estimateTax(
    {
      grossCents: sum('gross', 11),
      expensesCents: sum('client', 11) + sum('business', 11),
      stripeFeesCents: sum('fees', 11),
    },
    settings,
  );
  const flatRate = (settings.flatRate ?? 0) * (1 + Math.max(0, settings.cushionRate ?? 0));
  const rate =
    projectedYear.netCents > 0
      ? projectedYear.setAsideCents / projectedYear.netCents
      : settings.setAsideMethod === 'flat'
        ? flatRate
        : 0;

  const months: MonthFlow[] = rows.map((x, i) => {
    const clientCosts = x.fees + x.client;
    const grossProfit = x.gross - clientCosts;
    const net = grossProfit - x.business;
    const setAside = Math.round(Math.max(0, net) * rate);
    return {
      month: monthKey(taxYear, i),
      grossCents: x.gross,
      stripeFeesCents: x.fees,
      clientExpensesCents: x.client,
      clientCostsCents: clientCosts,
      grossProfitCents: grossProfit,
      businessExpensesCents: x.business,
      netCents: net,
      setAsideCents: setAside,
      keptCents: net - setAside,
      projected: i > thisIdx,
    };
  });

  const ytdRows = months.slice(0, thisIdx + 1);
  const total = (k: keyof MonthFlow) => ytdRows.reduce((s, m) => s + (m[k] as number), 0);
  const ytd = {
    grossCents: total('grossCents'),
    stripeFeesCents: total('stripeFeesCents'),
    clientExpensesCents: total('clientExpensesCents'),
    clientCostsCents: total('clientCostsCents'),
    businessExpensesCents: total('businessExpensesCents'),
    netCents: total('netCents'),
  };
  const owedYtdCents = Math.round(Math.max(0, ytd.netCents) * rate);

  // This month by category.
  const byCat = new Map<string, number>();
  for (const e of expenses) {
    if (!e.date.startsWith(thisMonth)) continue;
    const c = e.category ?? 'other';
    byCat.set(c, (byCat.get(c) ?? 0) + e.amountCents);
  }
  const categoriesThisMonth: CategoryTotal[] = [...byCat.entries()]
    .map(([category, cents]) => {
      const meta = categoryMetaFor(category, settings.categoryMeta);
      return { category, cents, countsAs: meta.countsAs, scheduleCLine: meta.scheduleCLine };
    })
    .sort((a, b) => b.cents - a.cents);

  const quarters = quarterSchedule(taxYear, months, rate, taxPayments, today);

  return {
    taxYear,
    thisMonth,
    months,
    month: months[thisIdx],
    ytd,
    projectedYear,
    rate,
    owedYtdCents,
    categoriesThisMonth,
    quarters,
    taxPaidCents: quarters.reduce((s, q) => s + q.paidCents, 0),
  };
}

/** 0–11. A month outside the tax year pins to its end (past year) or start (future year). */
function thisMonthIndex(taxYear: number, thisMonth: string): number {
  const [y, m] = thisMonth.split('-').map(Number);
  if (y > taxYear) return 11;
  if (y < taxYear) return 0;
  return Math.min(11, Math.max(0, (m || 1) - 1));
}

/**
 * The four estimated payments, each due on profit earned through the end of its period.
 *
 * Cumulative on purpose: a quarter's due is the year's rate on all profit so far, less what the
 * earlier quarters were already due. A loss early in the year therefore offsets later profit
 * instead of being ignored, and nothing is due for a quarter that ended in the red.
 *
 * A payment counts toward the first due date on or after it was made. The window opens the day
 * after the previous year's Q4 date (a payment on 10 January belongs to last year) and closes
 * at the end of January after the year.
 */
export function quarterSchedule(
  taxYear: number,
  months: Array<Pick<MonthFlow, 'netCents'>>,
  rate: number,
  payments: LedgerEntry[],
  today: string,
): QuarterRow[] {
  const dates = quarterlyDueDates(taxYear, 0).map((q) => q.dueDate);
  const prevQ4 = quarterlyDueDates(taxYear - 1, 0)[3].dueDate;
  const windowEnd = `${taxYear + 1}-01-31`;

  const paid = [0, 0, 0, 0];
  for (const p of payments) {
    if (p.date <= prevQ4 || p.date > windowEnd) continue;
    const q = dates.findIndex((d) => p.date <= d);
    paid[q === -1 ? 3 : q] += p.amountCents;
  }

  let cumNet = 0;
  let dueSoFar = 0;
  return PERIODS.map(([first, last], i) => {
    const profit = months.slice(first, last + 1).reduce((s, m) => s + m.netCents, 0);
    cumNet += profit;
    const due = Math.max(0, Math.round(Math.max(0, cumNet) * rate) - dueSoFar);
    dueSoFar += due;
    const past = dates[i] < today;
    let status: QuarterStatus;
    if (due < 100 && paid[i] === 0) status = 'none';
    else if (paid[i] >= due - 100) status = 'paid';
    else if (past) status = 'short';
    else status = 'due';
    return {
      quarter: (i + 1) as 1 | 2 | 3 | 4,
      firstMonth: first,
      lastMonth: last,
      dueDate: dates[i],
      profitCents: profit,
      dueCents: due,
      paidCents: paid[i],
      status,
    };
  });
}

/**
 * The IRS safe-harbor figure for the year, or null without a prior-year tax.
 *
 * The smaller of 90% of this year's tax and 100% of last year's (110% when last year's AGI was
 * over $150,000). IRS, "Estimated taxes" and Publication 505 (2026). Planning only.
 */
export function safeHarborCents(
  thisYearTaxCents: Cents,
  priorYearTaxCents: Cents,
  priorAgiOver150k = false,
): Cents | null {
  if (!priorYearTaxCents || priorYearTaxCents <= 0) return null;
  const prior = Math.round(priorYearTaxCents * (priorAgiOver150k ? 1.1 : 1));
  return Math.min(Math.round(thisYearTaxCents * 0.9), prior);
}
