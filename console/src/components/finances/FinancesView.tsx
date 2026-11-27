'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowClockwise } from '@phosphor-icons/react';
import type { FinanceSettings, IncomeSnapshot, LedgerEntry, LedgerKind } from '@/lib/financeTypes';
import type { ClientSub } from '@/lib/financeClients';
import type { CostModel, HeavyId, RateId } from '@/lib/financeCostModel';
import { deriveFinanceYear } from '@/lib/financeDerive';
import { asOf, currentMonth, monthLabel, previousMonth, todayIso } from '@/lib/financeFormat';
import ClientsTab from './ClientsTab';
import CostModelTab from './CostModelTab';
import ExpensesTab from './ExpensesTab';
import OverviewTab from './OverviewTab';
import TaxesTab from './TaxesTab';
import { Banner } from './ui';

/**
 * The Finances screen: five tabs, one derivation.
 *
 *   Overview          what came in, what it cost, what is left, what to set aside
 *   Clients           margin per client from Stripe subscriptions and the cost model
 *   Business expenses the one deductible ledger, with each category's side and Schedule C line
 *   Taxes             what-if planner, estimated payments, reserve, draws, the year's constants
 *   Cost model        the most each plan can cost, and the vendor rates behind it
 *
 * Every figure on the Overview and Taxes tabs comes from `deriveFinanceYear` (financeDerive.ts),
 * the same function the briefing's Money panel calls.
 */

type Tab = 'overview' | 'clients' | 'expenses' | 'taxes' | 'costs';

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'clients', label: 'Clients' },
  { id: 'expenses', label: 'Business expenses' },
  { id: 'taxes', label: 'Taxes' },
  { id: 'costs', label: 'Cost model' },
];

interface Props {
  initialSettings: FinanceSettings;
  initialIncome: IncomeSnapshot;
  initialExpenses: LedgerEntry[];
  initialDraws: LedgerEntry[];
  initialReserve: LedgerEntry[];
  initialTaxPayments: LedgerEntry[];
  initialSubs: ClientSub[] | null;
  initialSubsError: string | null;
  stripeMode: 'test' | 'live' | 'unknown' | null;
  initialCostModel: CostModel;
  initialErrors: string[];
  stripeConfigured: boolean;
  stripeRestricted: boolean;
}

const ENDPOINT: Record<LedgerKind, string> = {
  expense: '/api/finances/expenses',
  draw: '/api/finances/draws',
  reserve: '/api/finances/reserve',
  taxPayment: '/api/finances/tax-payments',
};

function sortEntries(entries: LedgerEntry[]): LedgerEntry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date));
}

export default function FinancesView(props: Props) {
  const [tab, setTab] = useState<Tab>('overview');
  const [settings, setSettings] = useState(props.initialSettings);
  const [income, setIncome] = useState(props.initialIncome);
  const [ledgers, setLedgers] = useState<Record<LedgerKind, LedgerEntry[]>>({
    expense: props.initialExpenses,
    draw: props.initialDraws,
    reserve: props.initialReserve,
    taxPayment: props.initialTaxPayments,
  });
  const [subs, setSubs] = useState(props.initialSubs);
  const [subsError, setSubsError] = useState(props.initialSubsError);
  const [model, setModel] = useState(props.initialCostModel);
  const [savingModel, setSavingModel] = useState(false);
  const [filterMonth, setFilterMonth] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>(props.initialErrors);

  const taxYear = income.taxYear;
  const thisMonth = currentMonth();

  // The tab rides the URL hash so a tab can be linked and survives a reload.
  useEffect(() => {
    const read = () => {
      const h = window.location.hash.slice(1) as Tab;
      if (TABS.some((t) => t.id === h)) setTab(h);
    };
    read();
    window.addEventListener('hashchange', read);
    return () => window.removeEventListener('hashchange', read);
  }, []);
  const go = (t: Tab) => {
    setTab(t);
    if (window.location.hash.slice(1) !== t) window.history.replaceState(null, '', `#${t}`);
  };

  const year = useMemo(
    () =>
      deriveFinanceYear({
        taxYear,
        thisMonth,
        income: income.months,
        expenses: ledgers.expense,
        taxPayments: ledgers.taxPayment,
        settings,
        today: todayIso(),
      }),
    [taxYear, thisMonth, income.months, ledgers.expense, ledgers.taxPayment, settings],
  );

  const reservedCents = ledgers.reserve.reduce((s, r) => s + r.amountCents, 0);
  const reservedThisMonthCents = ledgers.reserve
    .filter((r) => r.date.startsWith(thisMonth))
    .reduce((s, r) => s + r.amountCents, 0);

  /* ── Ledger mutations ─────────────────────────────────────────────────────────────────── */

  const create = useCallback(async (kind: LedgerKind, draft: Record<string, unknown>) => {
    const res = await fetch(ENDPOINT[kind], {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(draft),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error ?? 'Could not save that entry.');
    setLedgers((prev) => ({ ...prev, [kind]: sortEntries([json.entry as LedgerEntry, ...prev[kind]]) }));
  }, []);

  const patch = useCallback(async (kind: LedgerKind, id: string, p: Record<string, unknown>) => {
    const res = await fetch(ENDPOINT[kind], {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id, ...p }),
    });
    const json = await res.json();
    if (!res.ok) {
      setNotice(json.error ?? 'Could not save that change.');
      return;
    }
    setLedgers((prev) => ({
      ...prev,
      [kind]: sortEntries(prev[kind].map((e) => (e.id === id ? (json.entry as LedgerEntry) : e))),
    }));
  }, []);

  const remove = useCallback(async (kind: LedgerKind, id: string) => {
    const res = await fetch(ENDPOINT[kind], {
      method: 'DELETE',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id }),
    });
    if (!res.ok) {
      const json = await res.json().catch(() => ({}));
      setNotice(json.error ?? 'Could not delete that entry.');
      return;
    }
    setLedgers((prev) => ({ ...prev, [kind]: prev[kind].filter((e) => e.id !== id) }));
  }, []);

  /** Duplicate last month's expenses into this one. Confirmed first: it is not idempotent. */
  const copyLastMonth = useCallback(async () => {
    const from = previousMonth(thisMonth);
    const count = ledgers.expense.filter((e) => e.date.startsWith(from)).length;
    if (count === 0) {
      setNotice(`Nothing logged in ${monthLabel(from)} to copy.`);
      return;
    }
    if (!window.confirm(`Copy ${count} ${count === 1 ? 'expense' : 'expenses'} from ${monthLabel(from)} into ${monthLabel(thisMonth)}?`)) {
      return;
    }
    const res = await fetch('/api/finances/income', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'copy-month', fromMonth: from, toMonth: thisMonth }),
    });
    const json = await res.json();
    if (!res.ok) {
      setNotice(json.error ?? 'Could not copy those expenses.');
      return;
    }
    setLedgers((prev) => ({ ...prev, expense: sortEntries([...(json.created as LedgerEntry[]), ...prev.expense]) }));
    setNotice(`Copied ${json.count} into ${monthLabel(thisMonth)}.`);
  }, [ledgers.expense, thisMonth]);

  /* ── Settings and cost model ──────────────────────────────────────────────────────────── */

  const saveSettings = useCallback(async (p: Partial<FinanceSettings>): Promise<boolean> => {
    const res = await fetch('/api/finances/settings', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(p),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      setNotice(json.error ?? 'Could not save that setting.');
      return false;
    }
    setSettings(json.settings as FinanceSettings);
    return true;
  }, []);

  const saveModel = useCallback(async (p: { rates?: Partial<Record<RateId, number>>; heavy?: Partial<Record<HeavyId, number>> }) => {
    setSavingModel(true);
    try {
      const res = await fetch('/api/finances/cost-model', {
        method: 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(p),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) setNotice(json.error ?? 'Could not save the cost model.');
      else setModel(json.model as CostModel);
    } finally {
      setSavingModel(false);
    }
  }, []);

  const resetModel = useCallback(async () => {
    const res = await fetch('/api/finances/cost-model', {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'reset' }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) setNotice(json.error ?? 'Could not restore the defaults.');
    else setModel(json.model as CostModel);
  }, []);

  /** Re-read Stripe (income and subscriptions), bypassing both caches. */
  const refresh = useCallback(async () => {
    setRefreshing(true);
    setNotice(null);
    try {
      const [inc, cl] = await Promise.all([
        fetch(`/api/finances/income?year=${taxYear}&refresh=1`).then((r) => r.json()),
        fetch('/api/finances/clients?refresh=1').then((r) => r.json()),
      ]);
      if (inc.snapshot) setIncome(inc.snapshot as IncomeSnapshot);
      setErrors(inc.error ? [inc.error as string] : []);
      setSubs(cl.error ? null : (cl.snapshot?.subs as ClientSub[]));
      setSubsError(cl.error ?? null);
    } catch {
      setNotice('Could not reach Stripe.');
    } finally {
      setRefreshing(false);
    }
  }, [taxYear]);

  return (
    <div className="mx-auto w-full max-w-6xl px-6 py-8">
      <header className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kicker">Juneau Digital Designs</p>
          <h1 className="font-display text-4xl tracking-tight">Finances</h1>
        </div>
        <div className="flex items-center gap-2">
          {props.stripeMode === 'test' && <span className="badge badge-warn">Stripe test mode</span>}
          <span className="meta">{income.fetchedAt ? `Stripe as of ${asOf(income.fetchedAt)}` : 'Stripe not loaded'}</span>
          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="btn btn-sm flex items-center gap-1.5 disabled:opacity-50"
            title="Re-read income and subscriptions from Stripe"
          >
            <ArrowClockwise size={13} className={refreshing ? 'animate-spin' : ''} />
            {refreshing ? 'Refreshing' : 'Refresh'}
          </button>
        </div>
      </header>

      {errors.map((e) => (
        <Banner key={e} tone="warn">
          {e}
        </Banner>
      ))}
      {notice && (
        <Banner tone="info" onDismiss={() => setNotice(null)}>
          {notice}
        </Banner>
      )}

      <nav className="mb-7 flex gap-1 overflow-x-auto border-b border-rule" role="tablist" aria-label="Finance sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            role="tab"
            id={`fin-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`fin-panel-${t.id}`}
            onClick={() => go(t.id)}
            className={`-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm transition-colors ${
              tab === t.id ? 'border-[var(--accent)] font-semibold text-fg' : 'border-transparent text-fg3 hover:text-fg2'
            }`}
          >
            {t.label}
            {t.id === 'clients' && subs && (
              <span className="ml-1.5 font-mono text-[11px] text-fg3">{subs.filter((s) => s.active).length}</span>
            )}
          </button>
        ))}
      </nav>

      <div role="tabpanel" id={`fin-panel-${tab}`} aria-labelledby={`fin-tab-${tab}`}>
        {tab === 'overview' && (
          <OverviewTab
            year={year}
            reservedCents={reservedCents}
            reservedThisMonthCents={reservedThisMonthCents}
            subs={subs}
            model={model}
            onSelectMonth={(m) => {
              setFilterMonth(m);
              go('expenses');
            }}
          />
        )}
        {tab === 'clients' && <ClientsTab subs={subs} model={model} month={year.month} error={subsError} taxYear={taxYear} />}
        {tab === 'expenses' && (
          <ExpensesTab
            expenses={ledgers.expense}
            settings={settings}
            year={year}
            filterMonth={filterMonth}
            onClearFilter={() => setFilterMonth(null)}
            onCreate={(d) => create('expense', d)}
            onPatch={(id, p) => patch('expense', id, p)}
            onDelete={(id) => remove('expense', id)}
            onCopyLastMonth={copyLastMonth}
            onSaveSettings={saveSettings}
          />
        )}
        {tab === 'taxes' && (
          <TaxesTab
            year={year}
            settings={settings}
            model={model}
            subs={subs}
            reserve={ledgers.reserve}
            draws={ledgers.draw}
            taxPayments={ledgers.taxPayment}
            onCreate={create}
            onPatch={patch}
            onDelete={remove}
            onSaveSettings={saveSettings}
            onSettingsSaved={setSettings}
            stripeConfigured={props.stripeConfigured}
            stripeRestricted={props.stripeRestricted}
          />
        )}
        {tab === 'costs' && <CostModelTab model={model} onChange={setModel} onSave={saveModel} onReset={resetModel} saving={savingModel} />}
      </div>
    </div>
  );
}
