'use client';

import type { FinanceYear } from '@/lib/financeDerive';
import type { ClientSub } from '@/lib/financeClients';
import { PLAN_ORDER, planMaxCost, type CostModel } from '@/lib/financeCostModel';
import { dateLabel, money, moneyRound, monthLabel, pct } from '@/lib/financeFormat';
import { reserveStatus } from '@/lib/taxEstimate';
import { Legend, SERIES, SplitBars, Swatch, Waterfall } from './charts';
import { Banner, Panel, PanelHead, PLANNING_NOTE, PlanChip, Stat } from './ui';

/**
 * The summary: net profit this month first, the two numbers that prompt an action beside it,
 * then the flow that explains them. Every amount here is real money (Stripe and the expense
 * ledger); the cost model's estimates stay on the Clients and Cost model tabs.
 */
export default function OverviewTab({
  year,
  reservedCents,
  reservedThisMonthCents,
  subs,
  model,
  onSelectMonth,
}: {
  year: FinanceYear;
  reservedCents: number;
  reservedThisMonthCents: number;
  subs: ClientSub[] | null;
  model: CostModel;
  onSelectMonth: (month: string) => void;
}) {
  const m = year.month;
  const gross = m.grossCents;
  const share = (v: number) => (gross > 0 ? pct(Math.abs(v) / gross, 0) : '');
  const flowRows: Array<[string, number, string | null, boolean]> = [
    ['Gross income', m.grossCents, SERIES.gross, false],
    ['Client costs', -m.clientCostsCents, SERIES.client, false],
    ['Gross profit', m.grossProfitCents, null, true],
    ['Business expenses', -m.businessExpensesCents, SERIES.business, false],
    ['Net profit', m.netCents, null, true],
    ['Tax set-aside', -m.setAsideCents, SERIES.tax, false],
    ['Left after tax', m.keptCents, SERIES.kept, true],
  ];

  // Client costs by kind: Stripe fees, then each client-cost category.
  const kinds: Array<[string, number]> = [
    ['Stripe fees', m.stripeFeesCents] as [string, number],
    ...year.categoriesThisMonth.filter((c) => c.countsAs === 'client').map((c) => [capital(c.category), c.cents] as [string, number]),
  ].filter(([, v]) => v > 0);
  const kindMax = Math.max(1, ...kinds.map(([, v]) => v));

  const status = reserveStatus(reservedCents, year.owedYtdCents);
  // Anything past due, then the next date coming up.
  const pastDue = year.quarters.filter((q) => q.status === 'short');
  const upcoming = year.quarters.find((q) => q.status === 'due');
  const quarterRows = [...pastDue, ...(upcoming ? [upcoming] : [])];
  const toMove = Math.max(0, m.setAsideCents - reservedThisMonthCents);

  const active = (subs ?? []).filter((s) => s.active);
  const byPlan = PLAN_ORDER.map((p) => {
    const list = active.filter((s) => s.plan === p);
    const revenue = list.reduce((a, s) => a + s.monthlyCents, 0);
    const maxCost = list.reduce((a, s) => a + planMaxCost(p, model, s.monthlyCents).total, 0);
    return { p, n: list.length, revenue, maxCost };
  });
  const unknownPlan = active.filter((s) => !s.plan).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <Panel>
          <p className="kicker">{monthLabel(year.thisMonth)}</p>
          <p className="mt-2 font-display text-6xl tabular-nums tracking-tight">{moneyRound(m.netCents)}</p>
          <p className="mt-1 text-sm text-fg2">Net profit this month, after client costs and business expenses</p>
          <div className="mt-5 flex flex-wrap gap-x-10 gap-y-4 border-t border-rule pt-4">
            <div>
              <p className="font-display text-4xl tabular-nums">{moneyRound(m.setAsideCents)}</p>
              <p className="text-sm text-fg2">
                Set aside for taxes{' '}
                {m.netCents > 0 && <span className="badge ml-1">{pct(year.rate, 0)} of net profit</span>}
              </p>
            </div>
            <div>
              <p className="font-display text-4xl tabular-nums">{moneyRound(m.keptCents)}</p>
              <p className="text-sm text-fg2">Left after tax</p>
            </div>
          </div>
          <p className="meta mt-4">
            Rate from the projected {year.taxYear} net profit of {moneyRound(year.projectedYear.netCents)}. {PLANNING_NOTE}
          </p>
        </Panel>

        <Panel>
          <PanelHead title="Where the money went" meta={monthLabel(year.thisMonth)} />
          <dl className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-4 text-sm">
            {flowRows.map(([label, v, color, sub]) => (
              <div key={label} className={`contents ${sub ? 'font-semibold' : ''}`}>
                <dt className={`flex items-center gap-2 py-1.5 ${sub ? 'border-t border-[var(--rule-strong)]' : 'border-t border-[var(--rule-weak)]'}`}>
                  {color ? <Swatch color={color} /> : <span className="inline-block w-2.5" />}
                  {label}
                </dt>
                <dd className={`py-1.5 text-right tabular-nums ${sub ? 'border-t border-[var(--rule-strong)]' : 'border-t border-[var(--rule-weak)]'}`}>
                  {signed(v)}
                </dd>
                <dd className={`py-1.5 text-right text-xs tabular-nums text-fg3 ${sub ? 'border-t border-[var(--rule-strong)]' : 'border-t border-[var(--rule-weak)]'}`}>
                  {label === 'Gross income' ? '' : share(v)}
                </dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      <Panel>
        <PanelHead title="Gross income to left after tax" meta={monthLabel(year.thisMonth)} />
        {m.grossCents > 0 || m.clientCostsCents > 0 || m.businessExpensesCents > 0 ? (
          <Waterfall flow={m} />
        ) : (
          <p className="text-sm text-fg3">Nothing has come in or gone out this month yet. The steps from gross income to what is left appear here once Stripe or the expense ledger has an amount.</p>
        )}
      </Panel>

      <div className="grid gap-4 lg:grid-cols-[1.25fr_1fr]">
        <Panel>
          <PanelHead title="Client costs by kind" meta={gross > 0 ? `${pct(m.clientCostsCents / gross)} of gross` : undefined} />
          {kinds.length === 0 ? (
            <p className="text-sm text-fg3">
              No client costs logged this month. Stripe fees appear here once Stripe has income for the month, and
              expenses in a category that counts as a client cost appear beside them.
            </p>
          ) : (
            <div className="grid grid-cols-[minmax(0,150px)_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 text-sm">
              {kinds.map(([label, v]) => (
                <div key={label} className="contents">
                  <span className="truncate text-fg2">{label}</span>
                  <div className="h-2.5 overflow-hidden rounded-full bg-[var(--surface-2)]">
                    <div className="h-full rounded-full" style={{ width: `${(v / kindMax) * 100}%`, background: SERIES.client }} />
                  </div>
                  <span className="text-right tabular-nums">{money(v)}</span>
                </div>
              ))}
            </div>
          )}
          <p className="meta mt-3">
            Stripe fees come from Stripe. The rest is the expense ledger, by category, where the category counts as a client cost.
          </p>
        </Panel>

        <Panel>
          <PanelHead title="Coming up" />
          <div className="divide-y divide-[var(--rule-weak)] text-sm">
            {quarterRows.map((q) => (
              <Row
                key={q.quarter}
                title={`Q${q.quarter} estimated tax`}
                sub={q.paidCents > 0 ? `${moneyRound(q.paidCents)} paid of ${moneyRound(q.dueCents)}` : `Due ${dateLabel(q.dueDate)}`}
                value={moneyRound(q.dueCents - q.paidCents)}
                badge={q.status === 'short' ? ['danger', 'Past due'] : ['warn', `Due ${dateLabel(q.dueDate)}`]}
              />
            ))}
            <Row
              title="Tax reserve"
              sub={`${moneyRound(status.reservedCents)} moved of ${moneyRound(status.owedCents)} owed so far`}
              badge={
                status.state === 'behind'
                  ? ['danger', `${moneyRound(-status.differenceCents)} short`]
                  : status.state === 'ahead'
                    ? ['ok', `${moneyRound(status.differenceCents)} ahead`]
                    : ['ok', 'On track']
              }
            />
            <Row
              title={`${monthLabel(year.thisMonth)} set-aside`}
              sub={reservedThisMonthCents > 0 ? `${moneyRound(reservedThisMonthCents)} moved this month` : 'No transfer logged this month'}
              badge={
                m.setAsideCents <= 0
                  ? ['ok', 'Nothing to move']
                  : toMove > 0
                    ? ['warn', `${moneyRound(toMove)} to move`]
                    : ['ok', 'Moved']
              }
            />
          </div>
        </Panel>
      </div>

      <Panel>
        <PanelHead title="Month by month">
          <Legend
            items={[
              ['Client costs', SERIES.client],
              ['Business expenses', SERIES.business],
              ['Tax set-aside', SERIES.tax],
              ['Left after tax', SERIES.kept],
            ]}
          />
        </PanelHead>
        <SplitBars months={year.months} thisMonth={year.thisMonth} onSelect={onSelectMonth} />
        <p className="meta mt-2">
          Each bar is that month&rsquo;s gross income split four ways. Below the line is a month that lost money. Hatched
          months are projected at the average of the last three. A bar opens that month&rsquo;s expenses.
        </p>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHead title="By plan" meta="Active subscriptions" />
          {subs === null ? (
            <p className="text-sm text-fg3">Subscriptions could not be read from Stripe.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--rule-strong)] text-left">
                  <Th>Plan</Th>
                  <Th right>Clients</Th>
                  <Th right>Monthly</Th>
                  <Th right>Most it can cost</Th>
                </tr>
              </thead>
              <tbody>
                {byPlan.map((r) => (
                  <tr key={r.p} className="border-b border-[var(--rule-weak)]">
                    <td className="py-2">
                      <PlanChip plan={r.p} />
                    </td>
                    <td className="py-2 text-right tabular-nums">{r.n}</td>
                    <td className="py-2 text-right tabular-nums">{moneyRound(r.revenue)}</td>
                    <td className="py-2 text-right tabular-nums">{r.n ? moneyRound(r.maxCost) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {unknownPlan > 0 && (
            <p className="meta mt-2">
              {unknownPlan} active {unknownPlan === 1 ? 'subscription has' : 'subscriptions have'} no plan Stripe can name. See the Clients tab.
            </p>
          )}
        </Panel>

        <Panel>
          <PanelHead title="Year to date" meta={`Jan to ${monthLabel(year.thisMonth).split(' ')[0].slice(0, 3)} ${year.taxYear}`} />
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Stat label="Gross income" value={moneyRound(year.ytd.grossCents)} />
            <Stat label="Client costs" value={moneyRound(year.ytd.clientCostsCents)} />
            <Stat
              label="Gross margin"
              value={year.ytd.grossCents > 0 ? pct((year.ytd.grossCents - year.ytd.clientCostsCents) / year.ytd.grossCents) : 'None yet'}
            />
            <Stat label="Business expenses" value={moneyRound(year.ytd.businessExpensesCents)} />
            <Stat label="Net profit" value={moneyRound(year.ytd.netCents)} />
            <Stat label="Tax owed so far" value={moneyRound(year.owedYtdCents)} />
          </dl>
          {year.projectedYear.qbiLimitsApply && (
            <div className="mt-4">
              <Banner tone="warn">
                Projected taxable income passes the §199A threshold, where the QBI deduction starts to be limited by business
                type and W-2 wages. Those limits are not modelled here, so the estimate may be low.
              </Banner>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

function Row({
  title,
  sub,
  value,
  badge,
}: {
  title: string;
  sub: string;
  value?: string;
  badge: ['ok' | 'warn' | 'danger', string];
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5 first:pt-0">
      <div className="min-w-0">
        <p className="font-semibold">{title}</p>
        <p className="meta">{sub}</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {value && <span className="text-base font-semibold tabular-nums">{value}</span>}
        <span className={`badge badge-${badge[0]}`}>{badge[1]}</span>
      </div>
    </div>
  );
}

export function Th({ children, right, className = '' }: { children?: React.ReactNode; right?: boolean; className?: string }) {
  return <th className={`px-0 py-1.5 text-[11.5px] font-semibold text-fg3 ${right ? 'text-right' : ''} ${className}`}>{children}</th>;
}

/** "-$450" for a cost, "$0" (never "-$0") when there is nothing. */
export function signed(v: number): string {
  return Math.round(v / 100) < 0 ? `-${moneyRound(-v)}` : moneyRound(Math.abs(v) < 50 ? 0 : v);
}

function capital(s: string): string {
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}
