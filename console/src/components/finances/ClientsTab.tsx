'use client';

import { Fragment, useMemo, useState } from 'react';
import { CaretDown, CaretRight } from '@phosphor-icons/react';
import { PLAN_LABELS } from '@jdd/schema';
import type { ClientSub } from '@/lib/financeClients';
import { revenueMovements } from '@/lib/financeClients';
import {
  COST_LINE_LABELS,
  PLAN_FACTS,
  PLAN_ORDER,
  planMaxCost,
  planMaxUsage,
  type CostLineId,
  type CostModel,
} from '@/lib/financeCostModel';
import type { MonthFlow } from '@/lib/financeDerive';
import { dateLabel, money, moneyRound, monthLabel, pct } from '@/lib/financeFormat';
import { Legend, MovementBars, SERIES } from './charts';
import { Th } from './OverviewTab';
import { Panel, PanelHead, PlanChip, Segmented } from './ui';

/**
 * Margin per client, from Stripe subscriptions and the cost model.
 *
 * Usage is not read yet, so each client is costed at its plan's maximum (the Cost model tab's
 * worst month). That makes every margin here a floor: the real margin is this or better. The
 * reconcile panel compares the estimate with what was actually logged as client costs.
 */
export default function ClientsTab({
  subs,
  model,
  month,
  error,
  taxYear,
}: {
  subs: ClientSub[] | null;
  model: CostModel;
  month: MonthFlow;
  error: string | null;
  taxYear: number;
}) {
  const [sort, setSort] = useState<'margin' | 'billed'>('margin');
  const [open, setOpen] = useState<string | null>(null);

  const rows = useMemo(() => {
    const active = (subs ?? []).filter((s) => s.active);
    return active
      .map((s) => {
        const cost = s.plan ? planMaxCost(s.plan, model, s.monthlyCents) : null;
        const margin = cost ? s.monthlyCents - cost.total : null;
        return { s, cost, margin, marginPct: margin !== null && s.monthlyCents > 0 ? margin / s.monthlyCents : null };
      })
      .sort((a, b) =>
        sort === 'billed'
          ? b.s.monthlyCents - a.s.monthlyCents
          : (a.marginPct ?? -1) - (b.marginPct ?? -1),
      );
  }, [subs, model, sort]);

  const estimateTotal = rows.reduce((a, r) => a + (r.cost?.total ?? 0), 0);
  const monthly = rows.reduce((a, r) => a + r.s.monthlyCents, 0);
  const movements = useMemo(() => revenueMovements(subs ?? [], taxYear), [subs, taxYear]);
  const endedThisYear = (subs ?? []).filter((s) => s.endedAt?.startsWith(String(taxYear))).length;

  if (subs === null) {
    return (
      <Panel>
        <PanelHead title="Clients" />
        <p className="text-sm text-fg2">{error ?? 'Subscriptions could not be read from Stripe.'}</p>
      </Panel>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {PLAN_ORDER.map((p) => {
          const list = rows.filter((r) => r.s.plan === p);
          const revenue = list.reduce((a, r) => a + r.s.monthlyCents, 0);
          const cost = list.reduce((a, r) => a + (r.cost?.total ?? 0), 0);
          return (
            <Panel key={p} className="!p-4">
              <div className="flex items-center justify-between gap-2">
                <PlanChip plan={p} />
                <span className="meta">
                  {list.length} {list.length === 1 ? 'client' : 'clients'}
                </span>
              </div>
              <p className="mt-3 font-display text-3xl tabular-nums">{moneyRound(revenue)}</p>
              <p className="meta">monthly revenue</p>
              <dl className="mt-3 space-y-1 text-xs">
                <div className="flex justify-between">
                  <dt className="text-fg3">Margin at the most</dt>
                  <dd className="font-semibold tabular-nums">{revenue ? pct((revenue - cost) / revenue) : 'None yet'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-fg3">Most one client costs</dt>
                  <dd className="font-semibold tabular-nums">{money(planMaxCost(p, model).total)}</dd>
                </div>
              </dl>
            </Panel>
          );
        })}
      </div>

      <Panel>
        <PanelHead title="Margin by client" meta={`${rows.length} active`}>
          <Segmented
            label="Sort clients"
            value={sort}
            onChange={setSort}
            options={[
              ['margin', 'Lowest margin first'],
              ['billed', 'Highest billed first'],
            ]}
          />
        </PanelHead>
        {rows.length === 0 ? (
          <p className="text-sm text-fg3">No active subscriptions in Stripe yet. Each paying client appears here with its plan and margin.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-[var(--rule-strong)] text-left">
                  <Th>Client</Th>
                  <Th>Plan</Th>
                  <Th right>Monthly</Th>
                  <Th right>Most it can cost</Th>
                  <Th right>Margin</Th>
                  <Th className="pl-4">Margin %</Th>
                  <Th>Since</Th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ s, cost, margin, marginPct }) => {
                  const isOpen = open === s.id;
                  return (
                    <Fragment key={s.id}>
                      <tr
                        tabIndex={0}
                        aria-expanded={isOpen}
                        onClick={() => setOpen(isOpen ? null : s.id)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setOpen(isOpen ? null : s.id);
                          }
                        }}
                        className="cursor-pointer border-b border-[var(--rule-weak)] hover:bg-[var(--surface)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
                      >
                        <td className="py-2.5 pr-3">
                          <span className="inline-flex items-center gap-1.5 font-semibold">
                            {isOpen ? <CaretDown size={12} /> : <CaretRight size={12} />}
                            {s.name}
                          </span>
                          {s.siteSlug && <span className="meta ml-5 block">{s.siteSlug}</span>}
                          {s.addOnCents > 0 && <span className="badge ml-5 mt-1">Add-ons {moneyRound(s.addOnCents)}</span>}
                        </td>
                        <td className="py-2.5 pr-3">
                          <PlanChip plan={s.plan} />
                        </td>
                        <td className="py-2.5 text-right tabular-nums">{money(s.monthlyCents)}</td>
                        <td className="py-2.5 text-right tabular-nums">{cost ? money(cost.total) : ''}</td>
                        <td className="py-2.5 text-right tabular-nums">{margin !== null ? money(margin) : ''}</td>
                        <td className="py-2.5 pl-4 pr-2">
                          {marginPct !== null && (
                            <div className="flex items-center gap-2">
                              <div className="h-2 min-w-[70px] flex-1 overflow-hidden rounded-full bg-[var(--surface-2)]">
                                <div
                                  className="h-full rounded-full"
                                  style={{
                                    width: `${Math.max(0, marginPct) * 100}%`,
                                    background: marginPct < 0.85 ? 'var(--warn)' : 'var(--accent)',
                                  }}
                                />
                              </div>
                              <span className="meta tabular-nums text-fg">{pct(marginPct)}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 meta whitespace-nowrap">{dateLabel(s.startedAt)}</td>
                      </tr>
                      {isOpen && (
                        <tr className="border-b border-[var(--rule-weak)] bg-[var(--surface)]">
                          <td colSpan={7} className="px-4 py-3">
                            {s.plan && cost ? (
                              <CostBreakdown plan={s.plan} model={model} billedCents={s.monthlyCents} />
                            ) : (
                              <p className="text-sm text-fg2">
                                Stripe names no plan for this subscription: no <code className="codechip">plan</code> in its
                                metadata and no known plan price. Its cost is left out rather than guessed.
                              </p>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <p className="meta mt-3">
          Each client is costed at its plan&rsquo;s worst month from the Cost model tab, because usage is not read yet. The
          real margin is this or better.
        </p>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Panel>
          <PanelHead title="Estimate against what was logged" meta={monthLabel(month.month)} />
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-fg2">Most all active clients can cost</dt>
              <dd className="font-semibold tabular-nums">{money(estimateTotal)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-fg2">Client costs logged this month</dt>
              <dd className="font-semibold tabular-nums">{money(month.clientCostsCents)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-rule pt-2">
              <dt className="text-fg2">Monthly revenue from these clients</dt>
              <dd className="font-semibold tabular-nums">{money(monthly)}</dd>
            </div>
          </dl>
          <p className="meta mt-3">
            {month.clientCostsCents > estimateTotal && estimateTotal > 0
              ? 'Logged client costs are above the estimate. A vendor bill may belong to another month, or a rate on the Cost model tab is out of date.'
              : 'Logged client costs are Stripe fees plus expenses in categories that count as client costs.'}
          </p>
        </Panel>

        <Panel>
          <PanelHead title="Monthly revenue started and ended" meta={String(taxYear)}>
            <Legend
              items={[
                ['Started', SERIES.kept],
                ['Ended', SERIES.client],
              ]}
            />
          </PanelHead>
          <MovementBars movements={movements} />
          <p className="meta mt-2">
            From subscription start and end dates. {endedThisYear} ended this year. Plan changes inside a subscription are
            not shown yet.
          </p>
        </Panel>
      </div>
    </div>
  );
}

export function CostBreakdown({ plan, model, billedCents }: { plan: (typeof PLAN_ORDER)[number]; model: CostModel; billedCents?: number }) {
  const lines = planMaxCost(plan, model, billedCents);
  const u = planMaxUsage(plan, model, billedCents);
  const basis: Record<CostLineId, string> = {
    stripe: `${model.rates.stripePct ?? 0}% plus $${(model.rates.stripeFixed ?? 0).toFixed(2)} on ${money(u.billedCents)}`,
    voice: `${Math.round(u.inboundMinutes)} inbound and ${Math.round(u.callbackMinutes)} callback minutes, the whole ${PLAN_FACTS[plan].minutes || 'no'} minute allowance`,
    forwarding: `${Math.round(u.forwardedMinutes)} minutes the owner answers, both Twilio legs`,
    texts: `${Math.round(u.ownerTexts)} owner texts and ${Math.round(u.customerSegments)} customer segments`,
    numbers: `${u.numbers} local ${u.numbers === 1 ? 'number' : 'numbers'}`,
    campaign: 'Client texting campaign, monthly',
    hosting: `${u.sites} ${u.sites === 1 ? 'site' : 'sites'}, storage share; Vercel, Clerk, Turnstile and Resend at $0`,
  };
  const ids = (Object.keys(COST_LINE_LABELS) as CostLineId[]).filter((k) => lines[k] > 0);
  return (
    <div>
      <p className="meta mb-2">{PLAN_LABELS[plan].name}, worst month</p>
      <table className="w-full max-w-2xl text-sm">
        <tbody>
          {ids.map((k) => (
            <tr key={k} className="border-b border-[var(--rule-weak)]">
              <td className="py-1.5 pr-3">{COST_LINE_LABELS[k]}</td>
              <td className="py-1.5 pr-3 text-right tabular-nums">{money(lines[k])}</td>
              <td className="py-1.5 text-xs text-fg3">{basis[k]}</td>
            </tr>
          ))}
          <tr className="font-semibold">
            <td className="py-1.5">Total</td>
            <td className="py-1.5 pr-3 text-right tabular-nums">{money(lines.total)}</td>
            <td />
          </tr>
        </tbody>
      </table>
    </div>
  );
}
