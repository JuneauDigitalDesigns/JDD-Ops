'use client';

import { useMemo, useState } from 'react';
import type { FinanceSettings, LedgerEntry, SetAsideMethod } from '@/lib/financeTypes';
import type { FinanceYear } from '@/lib/financeDerive';
import { safeHarborCents } from '@/lib/financeDerive';
import type { ClientSub } from '@/lib/financeClients';
import { PLAN_FACTS, PLAN_ORDER, planMaxCost, type CostModel, type PlanId } from '@/lib/financeCostModel';
import { availableToDraw, estimateTax, reserveStatus } from '@/lib/taxEstimate';
import { dateLabel, moneyRound, monthShort, pct } from '@/lib/financeFormat';
import LedgerTable from './LedgerTable';
import TaxConstants from './TaxConstants';
import { signed, Th } from './OverviewTab';
import { Panel, PanelHead, PLANNING_NOTE, PlanChip, Segmented, Stat } from './ui';

type Basis = 'year' | 'run';

/**
 * Everything about tax in one place: a what-if planner, the four estimated payments with what
 * was paid, the reserve, draws, and the year's constants.
 *
 * The planner is local: moving its numbers changes nothing stored. Only "Use this method" saves,
 * and only the method, flat rate, cushion and prior-year tax.
 */
export default function TaxesTab({
  year,
  settings,
  model,
  subs,
  reserve,
  draws,
  taxPayments,
  onCreate,
  onPatch,
  onDelete,
  onSaveSettings,
  onSettingsSaved,
  stripeConfigured,
  stripeRestricted,
}: {
  year: FinanceYear;
  settings: FinanceSettings;
  model: CostModel;
  subs: ClientSub[] | null;
  reserve: LedgerEntry[];
  draws: LedgerEntry[];
  taxPayments: LedgerEntry[];
  onCreate: (kind: 'reserve' | 'draw' | 'taxPayment', d: Record<string, unknown>) => Promise<void>;
  onPatch: (kind: 'reserve' | 'draw' | 'taxPayment', id: string, p: Record<string, unknown>) => Promise<void>;
  onDelete: (kind: 'reserve' | 'draw' | 'taxPayment', id: string) => Promise<void>;
  onSaveSettings: (patch: Partial<FinanceSettings>) => Promise<boolean>;
  onSettingsSaved: (s: FinanceSettings) => void;
  stripeConfigured: boolean;
  stripeRestricted: boolean;
}) {
  const reservedCents = reserve.reduce((s, r) => s + r.amountCents, 0);
  const drawnCents = draws
    .filter((d) => d.date.startsWith(String(year.taxYear)))
    .reduce((s, d) => s + d.amountCents, 0);
  const status = reserveStatus(reservedCents, year.owedYtdCents);
  const available = availableToDraw({ netCents: year.ytd.netCents, setAsideCents: year.owedYtdCents }, drawnCents);

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Panel className="!p-4">
          <Stat
            label={`Estimated ${year.taxYear} tax`}
            value={moneyRound(year.projectedYear.setAsideCents)}
            hint={`${pct(year.rate)} of projected net profit`}
          />
        </Panel>
        <Panel className="!p-4">
          <Stat label="Owed on profit so far" value={moneyRound(year.owedYtdCents)} hint={`On ${moneyRound(year.ytd.netCents)} net profit`} />
        </Panel>
        <Panel className="!p-4">
          <Stat
            label="Moved to tax savings"
            value={moneyRound(reservedCents)}
            tone={status.state === 'behind' ? 'danger' : 'ok'}
            hint={
              status.state === 'behind'
                ? `${moneyRound(-status.differenceCents)} short`
                : status.state === 'ahead'
                  ? `${moneyRound(status.differenceCents)} ahead`
                  : 'On track'
            }
          />
        </Panel>
        <Panel className="!p-4">
          <Stat
            label="Paid to the IRS"
            value={moneyRound(year.taxPaidCents)}
            hint={`${moneyRound(Math.max(0, reservedCents - year.taxPaidCents))} still in savings`}
          />
        </Panel>
      </dl>

      <Planner year={year} settings={settings} model={model} subs={subs} onSaveSettings={onSaveSettings} />

      <Panel>
        <PanelHead title={`Estimated payments, ${year.taxYear}`} meta="Form 1040-ES" />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-sm">
            <thead>
              <tr className="border-b border-[var(--rule-strong)] text-left">
                <Th>Quarter</Th>
                <Th>Profit earned</Th>
                <Th>Due</Th>
                <Th right>Estimate</Th>
                <Th right>Paid</Th>
                <Th className="pl-5">Status</Th>
              </tr>
            </thead>
            <tbody>
              {year.quarters.map((q) => (
                <tr key={q.quarter} className="border-b border-[var(--rule-weak)]">
                  <td className="py-2.5 font-semibold">Q{q.quarter}</td>
                  <td className="py-2.5">
                    {monthShort(year.months[q.firstMonth].month)} to {monthShort(year.months[q.lastMonth].month)}
                    <span className="meta block tabular-nums">
                      {moneyRound(q.profitCents)} profit{year.months.slice(q.firstMonth, q.lastMonth + 1).some((m) => m.projected) ? ', part projected' : ''}
                    </span>
                  </td>
                  <td className="py-2.5 tabular-nums">{dateLabel(q.dueDate)}</td>
                  <td className="py-2.5 text-right tabular-nums">{moneyRound(q.dueCents)}</td>
                  <td className="py-2.5 text-right tabular-nums">{q.paidCents ? moneyRound(q.paidCents) : ''}</td>
                  <td className="py-2.5 pl-5">
                    {q.status === 'none' && <span className="badge">Nothing due</span>}
                    {q.status === 'paid' && <span className="badge badge-ok">Paid</span>}
                    {q.status === 'short' && <span className="badge badge-danger">{moneyRound(q.dueCents - q.paidCents)} short</span>}
                    {q.status === 'due' && <span className="badge badge-warn">Due {dateLabel(q.dueDate)}</span>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="meta mt-2">
          Due dates from IRS Publication 505, moved off weekends; a federal holiday also moves a date, so check the IRS
          calendar. Each estimate is the year&rsquo;s rate on profit earned through that period, less the earlier quarters.
          A payment counts toward the first due date on or after it.
        </p>
        <h3 className="mb-2 mt-6 text-sm font-semibold">Payments sent</h3>
        <LedgerTable
          kind="taxPayment"
          entries={taxPayments}
          categories={[]}
          onCreate={(d) => onCreate('taxPayment', d)}
          onPatch={(id, p) => onPatch('taxPayment', id, p)}
          onDelete={(id) => onDelete('taxPayment', id)}
          emptyHint="No estimated payments logged yet."
        />
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHead title="Tax savings transfers" />
          <div className="mb-3 h-3 overflow-hidden rounded-full bg-[var(--surface-2)]">
            <div
              className="h-full rounded-full bg-[var(--accent)]"
              style={{ width: `${year.owedYtdCents > 0 ? Math.min(100, (reservedCents / year.owedYtdCents) * 100) : 100}%` }}
            />
          </div>
          <p className="mb-4 text-sm text-fg2">
            {moneyRound(reservedCents)} moved against {moneyRound(year.owedYtdCents)} owed on profit so far.
          </p>
          <LedgerTable
            kind="reserve"
            entries={reserve}
            categories={[]}
            onCreate={(d) => onCreate('reserve', d)}
            onPatch={(id, p) => onPatch('reserve', id, p)}
            onDelete={(id) => onDelete('reserve', id)}
            emptyHint="No transfers logged yet."
          />
        </Panel>
        <Panel>
          <PanelHead title="Owner's draws" />
          <dl className="mb-4 grid grid-cols-3 gap-3">
            <Stat label="Drawn this year" value={moneyRound(drawnCents)} />
            <Stat label="Profit after tax" value={moneyRound(year.ytd.netCents - year.owedYtdCents)} />
            <Stat
              label="Available to draw"
              value={moneyRound(Math.max(0, available))}
              tone={available < 0 ? 'danger' : undefined}
              hint={available < 0 ? 'Drawn past profit after tax' : undefined}
            />
          </dl>
          <LedgerTable
            kind="draw"
            entries={draws}
            categories={[]}
            onCreate={(d) => onCreate('draw', d)}
            onPatch={(id, p) => onPatch('draw', id, p)}
            onDelete={(id) => onDelete('draw', id)}
            emptyHint="No draws logged yet."
          />
          <p className="meta mt-3">Draws, transfers and tax payments are not expenses. None of them changes the tax figures.</p>
        </Panel>
      </div>

      <details className="panel p-5">
        <summary className="cursor-pointer text-lg font-semibold">{year.taxYear} tax constants</summary>
        <div className="mt-5">
          <TaxConstants
            settings={settings}
            onSaved={onSettingsSaved}
            stripeConfigured={stripeConfigured}
            stripeRestricted={stripeRestricted}
          />
        </div>
      </details>

      <p className="max-w-3xl border-l-[3px] border-[var(--rule-strong)] py-1 pl-3 text-xs text-fg2">
        {PLANNING_NOTE} Sources: IRS &ldquo;Estimated taxes&rdquo; page, IRS Publication 505 (2026), Rev. Proc. 2025-32,
        SSA 2026 fact sheet.
      </p>
    </div>
  );
}

/* ── Plan the year ──────────────────────────────────────────────────────────────────────── */

function Planner({
  year,
  settings,
  model,
  subs,
  onSaveSettings,
}: {
  year: FinanceYear;
  settings: FinanceSettings;
  model: CostModel;
  subs: ClientSub[] | null;
  onSaveSettings: (patch: Partial<FinanceSettings>) => Promise<boolean>;
}) {
  const thisIdx = year.months.findIndex((m) => m.month === year.thisMonth);
  const mrr = (subs ?? []).filter((s) => s.active).reduce((a, s) => a + s.monthlyCents, 0);

  const defaults = (basis: Basis) => {
    if (basis === 'year') {
      const g = year.months.reduce((s, m) => s + m.grossCents, 0);
      const cc = year.months.reduce((s, m) => s + m.clientCostsCents, 0);
      const b = year.months.reduce((s, m) => s + m.businessExpensesCents, 0);
      return { gross: g, ccPct: g > 0 ? (cc / g) * 100 : 0, biz: b };
    }
    // Next 12 months: today's subscriptions, and the last three months' cost habits.
    const recent = year.months.slice(Math.max(0, thisIdx - 2), thisIdx + 1);
    const rg = recent.reduce((s, m) => s + m.grossCents, 0);
    const rcc = recent.reduce((s, m) => s + m.clientCostsCents, 0);
    const rb = recent.reduce((s, m) => s + m.businessExpensesCents, 0);
    const gross = mrr > 0 ? mrr * 12 : Math.round((rg / Math.max(1, recent.length)) * 12);
    return { gross, ccPct: rg > 0 ? (rcc / rg) * 100 : 0, biz: Math.round((rb / Math.max(1, recent.length)) * 12) };
  };

  const [basis, setBasis] = useState<Basis>('year');
  const [inputs, setInputs] = useState(() => defaults('year'));
  const [method, setMethod] = useState<SetAsideMethod>(settings.setAsideMethod);
  const [flat, setFlat] = useState(Math.round(settings.flatRate * 100));
  const [cushion, setCushion] = useState(Math.round(settings.cushionRate * 100));
  const [statePct, setStatePct] = useState(settings.stateIncomeTaxRate * 100);
  const [prior, setPrior] = useState(settings.priorYearTaxCents / 100);
  const [priorHighAgi, setPriorHighAgi] = useState(false);
  const [adders, setAdders] = useState<Record<PlanId, number>>({ website: 0, starter: 0, growth: 0, enterprise: 0 });
  const [saved, setSaved] = useState<string | null>(null);

  const monthsAdded = basis === 'year' ? Math.max(0, 11 - thisIdx) : 12;
  const result = useMemo(() => {
    const add = PLAN_ORDER.reduce(
      (a, p) => {
        const n = adders[p];
        a.gross += n * (PLAN_FACTS[p].monthlyCents * monthsAdded + PLAN_FACTS[p].setupCents);
        a.cost += n * planMaxCost(p, model).total * monthsAdded;
        return a;
      },
      { gross: 0, cost: 0 },
    );
    const gross = inputs.gross + add.gross;
    const clientCosts = Math.round((inputs.gross * inputs.ccPct) / 100) + add.cost;
    const t = estimateTax(
      { grossCents: gross, expensesCents: clientCosts + inputs.biz, stripeFeesCents: 0 },
      {
        ...settings,
        setAsideMethod: method,
        flatRate: flat / 100,
        cushionRate: cushion / 100,
        stateIncomeTaxRate: statePct / 100,
      },
    );
    return { gross, clientCosts, t };
  }, [inputs, adders, monthsAdded, model, settings, method, flat, cushion, statePct]);

  const harbor = safeHarborCents(result.t.setAsideCents, Math.round(prior * 100), priorHighAgi);
  const changed =
    method !== settings.setAsideMethod ||
    flat / 100 !== settings.flatRate ||
    cushion / 100 !== settings.cushionRate ||
    Math.round(prior * 100) !== settings.priorYearTaxCents;

  const flowRows: Array<[string, number, boolean]> = [
    ['Gross income', result.gross, false],
    ['Client costs', -result.clientCosts, false],
    ['Business expenses', -inputs.biz, false],
    ['Net profit', result.t.netCents, true],
    ...((method === 'brackets'
      ? [
          ['Self-employment tax', -result.t.seTaxCents, false],
          ['Federal income tax', -result.t.incomeTaxCents, false],
          ['State income tax', -result.t.stateTaxCents, false],
        ]
      : [['Flat share of net profit', -Math.round(result.t.netCents * (flat / 100)), false]]) as Array<[string, number, boolean]>),
    ...((cushion > 0 ? [['Cushion', -(result.t.setAsideCents - (method === 'flat' ? Math.round(result.t.netCents * (flat / 100)) : result.t.calculatedCents)), false]] : []) as Array<
      [string, number, boolean]
    >),
    ['To set aside', result.t.setAsideCents, true],
    ['Left after tax', result.t.netCents - result.t.setAsideCents, true],
  ];

  const num = (v: string) => (Number.isFinite(Number(v)) ? Number(v) : 0);

  return (
    <div className="grid gap-4 lg:grid-cols-[1.15fr_1fr]">
      <Panel>
        <PanelHead title="Plan the year">
          <Segmented
            label="Planning basis"
            value={basis}
            onChange={(b) => {
              setBasis(b);
              setInputs(defaults(b));
            }}
            options={[
              ['year', `${year.taxYear} projected`],
              ['run', 'Next 12 months'],
            ]}
          />
        </PanelHead>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field id="plan-gross" label="Gross income" value={Math.round(inputs.gross / 100)} onChange={(v) => setInputs({ ...inputs, gross: num(v) * 100 })} />
          <Field id="plan-cc" label="Client costs, % of gross" step={0.5} value={Number(inputs.ccPct.toFixed(1))} onChange={(v) => setInputs({ ...inputs, ccPct: num(v) })} />
          <Field id="plan-biz" label="Business expenses" value={Math.round(inputs.biz / 100)} onChange={(v) => setInputs({ ...inputs, biz: num(v) * 100 })} />
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="field-label">Set-aside method</span>
          <Segmented
            label="Set-aside method"
            value={method}
            onChange={setMethod}
            options={[
              ['brackets', `${year.taxYear} brackets`],
              ['flat', 'Flat rate'],
            ]}
          />
        </div>
        {method === 'flat' && (
          <label htmlFor="plan-flat" className="mt-3 block">
            <span className="field-label">
              Flat rate: <b className="tabular-nums">{flat}%</b> of net profit
            </span>
            <input id="plan-flat" type="range" min={10} max={40} step={1} value={flat} onChange={(e) => setFlat(Number(e.target.value))} className="mt-1 w-full accent-[var(--accent)]" />
          </label>
        )}
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          <Field id="plan-cushion" label="Cushion on top, %" value={cushion} onChange={(v) => setCushion(Math.max(0, num(v)))} />
          <Field id="plan-state" label="State income tax, %" step={0.1} value={statePct} onChange={(v) => setStatePct(Math.max(0, num(v)))} />
          <Field id="plan-prior" label="Last year's total tax" value={prior} onChange={(v) => setPrior(Math.max(0, num(v)))} />
        </div>
        <label className="mt-2 flex items-center gap-2 text-xs text-fg2">
          <input type="checkbox" checked={priorHighAgi} onChange={(e) => setPriorHighAgi(e.target.checked)} />
          Last year&rsquo;s AGI was over $150,000
        </label>

        <div className="mt-4 border-t border-rule pt-3">
          <p className="field-label mb-2">
            Clients added {basis === 'year' ? (monthsAdded ? 'next month' : 'next year') : 'now'}, costed at their plan&rsquo;s worst month
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {PLAN_ORDER.map((p) => (
              <div key={p} className="flex items-center gap-1.5">
                <PlanChip plan={p} />
                <button type="button" className="btn btn-xs" aria-label={`One fewer ${p}`} onClick={() => setAdders({ ...adders, [p]: Math.max(0, adders[p] - 1) })}>
                  -
                </button>
                <output className="w-5 text-center text-sm font-semibold tabular-nums">{adders[p]}</output>
                <button type="button" className="btn btn-xs" aria-label={`One more ${p}`} onClick={() => setAdders({ ...adders, [p]: adders[p] + 1 })}>
                  +
                </button>
              </div>
            ))}
          </div>
        </div>
      </Panel>

      <Panel>
        <PanelHead title="Result" />
        <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 text-sm">
          {flowRows.map(([label, v, sub]) => (
            <div key={label} className={`contents ${sub ? 'font-semibold' : ''}`}>
              <dt className={`py-1.5 ${sub ? 'border-t border-[var(--rule-strong)]' : 'border-t border-[var(--rule-weak)]'}`}>{label}</dt>
              <dd className={`py-1.5 text-right tabular-nums ${sub ? 'border-t border-[var(--rule-strong)]' : 'border-t border-[var(--rule-weak)]'}`}>
                {signed(v)}
              </dd>
            </div>
          ))}
        </dl>
        <div className="mt-4 flex flex-wrap gap-x-8 gap-y-3 border-t border-rule pt-3">
          <Big value={pct(result.t.setAsidePctOfNet)} label="of net profit" />
          <Big value={moneyRound(result.t.setAsideCents / 4)} label="a quarter" />
          <Big value={moneyRound(result.t.setAsideCents / 12)} label="a month" />
        </div>
        <p className="meta mt-3">
          {harbor === null
            ? "Safe harbor: with last year's tax entered, the smaller of 90% of this estimate and 100% of last year's tax (110% over $150,000 AGI) shows here."
            : `Safe harbor on these numbers: ${moneyRound(harbor)} for the year, ${moneyRound(harbor / 4)} a quarter. The smaller of 90% of this estimate and ${priorHighAgi ? '110%' : '100%'} of last year's tax (IRS).`}
        </p>
        {result.t.qbiLimitsApply && (
          <p className="meta mt-2 text-danger">Taxable income passes the QBI threshold; the limits above it are not modelled, so this may be low.</p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn btn-sm btn-primary disabled:opacity-50"
            disabled={!changed}
            onClick={async () => {
              const ok = await onSaveSettings({
                setAsideMethod: method,
                flatRate: flat / 100,
                cushionRate: cushion / 100,
                priorYearTaxCents: Math.round(prior * 100),
              });
              setSaved(ok ? 'Saved. The Overview uses this method now.' : null);
            }}
          >
            Use this method on the Overview
          </button>
          {saved && <span className="meta text-ok">{saved}</span>}
        </div>
        <p className="meta mt-2">
          The Overview uses {settings.setAsideMethod === 'flat' ? `a flat ${Math.round(settings.flatRate * 100)}%` : `the ${year.taxYear} brackets`}
          {settings.cushionRate > 0 ? ` plus a ${Math.round(settings.cushionRate * 100)}% cushion` : ''}. State tax is set in the constants below.
        </p>
      </Panel>
    </div>
  );
}

function Field({ id, label, value, onChange, step = 1 }: { id: string; label: string; value: number; onChange: (v: string) => void; step?: number }) {
  return (
    <label htmlFor={id} className="block min-w-0">
      <span className="field-label">{label}</span>
      <input id={id} type="number" step={step} min={0} value={value} onChange={(e) => onChange(e.target.value)} className="input mt-1 h-9 w-full px-2 text-sm tabular-nums" />
    </label>
  );
}

function Big({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="font-display text-3xl tabular-nums">{value}</p>
      <p className="meta">{label}</p>
    </div>
  );
}

