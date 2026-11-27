'use client';

import { Warning } from '@phosphor-icons/react';
import { PLAN_LABELS } from '@jdd/schema';
import type { PlanId } from '@/lib/financeCostModel';
import { monthLabel } from '@/lib/financeFormat';

/** Small pieces every Finances tab shares. */

export function Panel({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <section className={`panel p-5 ${className}`}>{children}</section>;
}

export function PanelHead({ title, meta, children }: { title: string; meta?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
      <h2 className="text-lg">{title}</h2>
      <div className="flex flex-wrap items-center gap-2">
        {meta && <span className="meta">{meta}</span>}
        {children}
      </div>
    </div>
  );
}

export function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: React.ReactNode; tone?: 'ok' | 'danger' }) {
  return (
    <div>
      <dt className="meta">{label}</dt>
      <dd className="mt-0.5 text-xl font-semibold tabular-nums">{value}</dd>
      {hint && <p className={`meta mt-0.5 ${tone === 'ok' ? 'text-ok' : tone === 'danger' ? 'text-danger' : ''}`}>{hint}</p>}
    </div>
  );
}

export function Banner({
  tone,
  children,
  onDismiss,
}: {
  tone: 'warn' | 'info';
  children: React.ReactNode;
  onDismiss?: () => void;
}) {
  return (
    <div
      className={`mb-4 flex items-start gap-2.5 rounded-[10px] border px-4 py-3 text-xs leading-relaxed ${
        tone === 'warn' ? 'border-[var(--warn)] bg-[var(--surface-2)] text-fg' : 'border-rule bg-[var(--surface-2)] text-fg2'
      }`}
    >
      {tone === 'warn' && <Warning size={15} className="mt-0.5 shrink-0" />}
      <div className="flex-1">{children}</div>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="shrink-0 text-fg3 hover:text-fg" aria-label="Dismiss">
          ×
        </button>
      )}
    </div>
  );
}

/** A plan's name, read from PLAN_LABELS (never built from the id). */
export function PlanChip({ plan }: { plan: PlanId | null }) {
  if (!plan) return <span className="badge badge-warn">Plan unknown</span>;
  const style: Record<PlanId, string> = {
    website: 'border-[var(--rule-strong)] bg-[var(--surface)] text-fg2',
    starter: 'border-[var(--accent)] bg-[var(--accent-glow)] text-[var(--accent)]',
    growth: 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]',
    enterprise: 'border-[var(--fg)] bg-[var(--fg)] text-[var(--bg)]',
  };
  return (
    <span className={`whitespace-nowrap rounded-md border px-2 py-0.5 text-[11.5px] font-semibold ${style[plan]}`}>
      {PLAN_LABELS[plan].short}
    </span>
  );
}

/** "showing March 2026 ×", the chip a month filter wears. */
export function MonthFilterChip({ month, onClear }: { month: string; onClear: () => void }) {
  return (
    <button type="button" onClick={onClear} className="meta rounded border border-rule px-2 py-1 text-fg3 hover:text-fg">
      {monthLabel(month)} ×
    </button>
  );
}

/** A two-or-more option switch. The pressed option carries aria-pressed. */
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
}: {
  label: string;
  value: T;
  options: Array<[T, string]>;
  onChange: (v: T) => void;
  disabled?: boolean;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex overflow-hidden rounded-lg border border-[var(--rule-strong)]">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          disabled={disabled}
          onClick={() => onChange(v)}
          className={`px-2.5 py-1 text-[12.5px] font-medium transition-colors disabled:opacity-50 ${
            value === v ? 'bg-[var(--fg)] text-[var(--bg)]' : 'text-fg2 hover:bg-[var(--surface)]'
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export const PLANNING_NOTE = 'Planning estimate, not tax advice. Confirm rates and rules with a tax professional.';
