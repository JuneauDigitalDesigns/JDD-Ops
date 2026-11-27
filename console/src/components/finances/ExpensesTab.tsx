'use client';

import { useMemo, useState } from 'react';
import { Copy } from '@phosphor-icons/react';
import {
  SCHEDULE_C_LINES,
  categoryMetaFor,
  type CategoryMeta,
  type FinanceSettings,
  type LedgerEntry,
} from '@/lib/financeTypes';
import type { FinanceYear } from '@/lib/financeDerive';
import { isClientCost } from '@/lib/financeDerive';
import { money, monthLabel, previousMonth } from '@/lib/financeFormat';
import LedgerTable from './LedgerTable';
import { Th } from './OverviewTab';
import { MonthFilterChip, Panel, PanelHead, Segmented, Stat } from './ui';

/**
 * Every real bill, in one ledger, because every one of them is deductible.
 *
 * Each category says which side of gross profit it lands on (client costs or business
 * expenses) and which Schedule C line it totals into. The side only changes where the Overview
 * shows a cost; the tax estimate deducts both.
 */
export default function ExpensesTab({
  expenses,
  settings,
  year,
  filterMonth,
  onClearFilter,
  onCreate,
  onPatch,
  onDelete,
  onCopyLastMonth,
  onSaveSettings,
}: {
  expenses: LedgerEntry[];
  settings: FinanceSettings;
  year: FinanceYear;
  filterMonth: string | null;
  onClearFilter: () => void;
  onCreate: (d: Record<string, unknown>) => Promise<void>;
  onPatch: (id: string, p: Record<string, unknown>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
  onCopyLastMonth: () => void;
  onSaveSettings: (patch: Partial<FinanceSettings>) => Promise<boolean>;
}) {
  const [busy, setBusy] = useState(false);
  const [newCategory, setNewCategory] = useState('');
  const scope = filterMonth ?? year.thisMonth;
  const scoped = useMemo(() => expenses.filter((e) => e.date.startsWith(scope)), [expenses, scope]);
  const ytdDeductible =
    year.ytd.stripeFeesCents + year.ytd.clientExpensesCents + year.ytd.businessExpensesCents;
  const monthBusiness = scoped.filter((e) => !isClientCost(e, settings)).reduce((s, e) => s + e.amountCents, 0);
  const monthClient = scoped.filter((e) => isClientCost(e, settings)).reduce((s, e) => s + e.amountCents, 0);
  const monthFees = year.months.find((m) => m.month === scope)?.stripeFeesCents ?? 0;

  const byCategory = useMemo(() => {
    const totals = new Map<string, { month: number; year: number }>();
    for (const c of settings.categories) totals.set(c, { month: 0, year: 0 });
    for (const e of expenses) {
      const c = e.category ?? 'other';
      const t = totals.get(c) ?? { month: 0, year: 0 };
      if (e.date.startsWith(scope)) t.month += e.amountCents;
      if (e.date.startsWith(String(year.taxYear))) t.year += e.amountCents;
      totals.set(c, t);
    }
    return [...totals.entries()];
  }, [expenses, settings.categories, scope, year.taxYear]);

  async function saveMeta(category: string, patch: Partial<CategoryMeta>) {
    const current = categoryMetaFor(category, settings.categoryMeta);
    setBusy(true);
    await onSaveSettings({ categoryMeta: { [category]: { ...current, ...patch } } });
    setBusy(false);
  }

  async function addCategory() {
    const name = newCategory.trim();
    if (!name) return;
    setBusy(true);
    const ok = await onSaveSettings({ categories: [...settings.categories, name] });
    setBusy(false);
    if (ok) setNewCategory('');
  }

  return (
    <div className="space-y-6">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Panel className="!p-4">
          <Stat label={`Business expenses, ${monthLabel(scope)}`} value={money(monthBusiness)} hint="Between gross profit and net profit" />
        </Panel>
        <Panel className="!p-4">
          <Stat label={`Client-cost categories, ${monthLabel(scope)}`} value={money(monthClient)} hint="Shown with client costs" />
        </Panel>
        <Panel className="!p-4">
          <Stat label={`Stripe fees, ${monthLabel(scope)}`} value={money(monthFees)} hint="Read from Stripe, a client cost" />
        </Panel>
        <Panel className="!p-4">
          <Stat label="Deductible, year to date" value={money(ytdDeductible)} hint="All three together" />
        </Panel>
      </dl>

      <Panel>
        <PanelHead title="Expenses">
          {filterMonth && <MonthFilterChip month={filterMonth} onClear={onClearFilter} />}
          <button
            type="button"
            onClick={onCopyLastMonth}
            className="btn btn-sm flex items-center gap-1.5"
            title={`Duplicate ${monthLabel(previousMonth(year.thisMonth))} into ${monthLabel(year.thisMonth)}`}
          >
            <Copy size={13} />
            Copy last month
          </button>
        </PanelHead>
        <LedgerTable
          kind="expense"
          entries={expenses}
          categories={settings.categories}
          filterMonth={filterMonth}
          onCreate={(d) => onCreate(d)}
          onPatch={(id, p) => onPatch(id, p)}
          onDelete={(id) => onDelete(id)}
          emptyHint="No expenses logged yet. Software, hosting, contractors, vendor bills for client services: anything the business pays for."
        />
      </Panel>

      <Panel>
        <PanelHead title="Categories" meta={monthLabel(scope)} />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm">
            <thead>
              <tr className="border-b border-[var(--rule-strong)] text-left">
                <Th>Category</Th>
                <Th>Counts as</Th>
                <Th>Schedule C line</Th>
                <Th right>This month</Th>
                <Th right>This year</Th>
              </tr>
            </thead>
            <tbody>
              {byCategory.map(([name, t]) => {
                const meta = categoryMetaFor(name, settings.categoryMeta);
                const known = settings.categories.some((c) => c.toLowerCase() === name.toLowerCase());
                return (
                  <tr key={name} className="border-b border-[var(--rule-weak)]">
                    <td className="py-2 pr-3">
                      <span className="font-medium">{name}</span>
                      {!known && <span className="meta ml-2">removed</span>}
                    </td>
                    <td className="py-2 pr-3">
                      <Segmented
                        label={`${name} counts as`}
                        value={meta.countsAs}
                        disabled={busy || !known}
                        onChange={(v) => void saveMeta(name, { countsAs: v })}
                        options={[
                          ['business', 'Business'],
                          ['client', 'Client costs'],
                        ]}
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <select
                        aria-label={`${name} Schedule C line`}
                        className="input h-8 w-full max-w-[16rem] px-2 text-xs"
                        value={meta.scheduleCLine ?? ''}
                        disabled={busy || !known}
                        onChange={(e) => void saveMeta(name, { scheduleCLine: e.target.value || null })}
                      >
                        <option value="">Not set</option>
                        {SCHEDULE_C_LINES.map((l) => (
                          <option key={l} value={l}>
                            {l}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 text-right tabular-nums">{money(t.month)}</td>
                    <td className="py-2 text-right tabular-nums">{money(t.year)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <input
            id="new-category"
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void addCategory();
            }}
            placeholder="New category"
            className="input h-8 w-56 px-2 text-xs"
          />
          <button type="button" disabled={busy || !newCategory.trim()} onClick={() => void addCategory()} className="btn btn-sm disabled:opacity-50">
            Add category
          </button>
          <RemoveCategory categories={settings.categories} busy={busy} onRemove={(c) => onSaveSettings({ categories: settings.categories.filter((x) => x !== c) })} />
        </div>
        <p className="meta mt-3">
          Line names follow the IRS instructions for Schedule C. Every category stays deductible on either side. A removed
          category keeps its rows; they still count toward the totals.
        </p>
      </Panel>
    </div>
  );
}

/** Remove a category in two steps, so one stray click cannot drop it. */
function RemoveCategory({ categories, busy, onRemove }: { categories: string[]; busy: boolean; onRemove: (c: string) => Promise<boolean> }) {
  const [pick, setPick] = useState('');
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="ml-auto flex items-center gap-2">
      <select
        aria-label="Category to remove"
        className="input h-8 px-2 text-xs"
        value={pick}
        onChange={(e) => {
          setPick(e.target.value);
          setConfirming(false);
        }}
      >
        <option value="">Remove a category</option>
        {categories.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
      {pick && (
        <button
          type="button"
          disabled={busy || categories.length <= 1}
          className="btn btn-sm btn-danger disabled:opacity-50"
          onClick={async () => {
            if (!confirming) return setConfirming(true);
            if (await onRemove(pick)) {
              setPick('');
              setConfirming(false);
            }
          }}
        >
          {confirming ? `Remove ${pick}` : 'Remove'}
        </button>
      )}
    </div>
  );
}
