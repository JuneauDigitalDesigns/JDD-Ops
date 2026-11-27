'use client';
// Live Leads' filters bar (Xander, 2026-11-18). One filter set for both views (lib/leadFilters.ts):
// a menu per filter, all stackable; the result count; a removable chip per choice; Clear filters,
// which clears the filters and never the view; and on the right the Kanban / Grid switch and the
// demo-call feed the old Board / Calls toggle used to hold. Its words are FILTER_UI.

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CaretDown, CaretLeft, CaretRight, Check, Kanban, Phone, SquaresFour, Star, X } from '@phosphor-icons/react';
import {
  FILTER_UI, NO_FILTERS, PLAN_FILTERS, RELATIVE_PRESETS, SOURCE_FILTERS, STAGE_FILTERS, filterChips, isFiltered, planLabel, sourceLabel,
  toggled, verticalLabel, withoutChip, type AddedFilter, type BoardView, type LeadFilters, type StageFilter, type TimeUnit,
} from '@/lib/leadFilters';
import { LEAD_LABEL } from '@/lib/lead-meta';
import { monthMatrix, todayDay } from '@/lib/meetingTime';
import Skeleton from '@/components/shell/Skeleton';

const stageLabel = (s: StageFilter) => LEAD_LABEL[s];

/** A filter's button and the panel it opens. Outside a press or Esc closes it. */
function Menu({ id, label, count, children, wide }: { id: string; label: string; count: number; children: ReactNode; wide?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); setOpen(false); } };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <FilterButton id={id} on={count > 0} expanded={open} onClick={() => setOpen((o) => !o)}>
        {label}
        {count > 0 && <span className="mono rounded-full px-1.5 text-[10.5px] leading-4" style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}>{count}</span>}
        <CaretDown size={10} weight="bold" className="opacity-60" />
      </FilterButton>
      {open && (
        <div role="group" aria-label={label} data-filter-panel={id} className={`panel absolute left-0 top-[calc(100%+6px)] z-40 flex flex-col gap-0.5 p-1.5 ${wide ? 'w-[330px]' : 'min-w-[210px]'}`} style={{ boxShadow: '0 18px 40px -16px rgba(20,18,12,0.35)' }}>
          {children}
        </div>
      )}
    </div>
  );
}

function FilterButton({ id, on, expanded, onClick, children, pressed }: { id: string; on: boolean; expanded?: boolean; pressed?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      data-filter={id}
      {...(expanded !== undefined ? { 'aria-expanded': expanded, 'aria-haspopup': true } : {})}
      {...(pressed !== undefined ? { 'aria-pressed': pressed } : {})}
      onClick={onClick}
      className="inline-flex h-7 items-center gap-1.5 rounded-[8px] border px-2.5 text-[12.5px] font-medium transition-colors"
      style={{
        borderColor: on ? 'var(--accent)' : 'var(--rule)',
        background: on ? 'rgba(31,111,120,0.08)' : 'var(--panel)',
        color: on ? 'var(--accent)' : 'var(--fg-2)',
      }}
    >
      {children}
    </button>
  );
}

/** One choice in a panel: a box that ticks. */
function Choice({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} onClick={onClick} className="flex items-center gap-2 rounded-[6px] px-2 py-1.5 text-left text-[13px] hover:bg-[var(--surface-2)]">
      <span className="grid h-4 w-4 shrink-0 place-items-center rounded-[4px] border" style={{ borderColor: on ? 'var(--accent)' : 'var(--rule-strong)', background: on ? 'var(--accent)' : 'transparent' }}>
        {on && <Check size={10} weight="bold" style={{ color: 'var(--accent-ink)' }} />}
      </span>
      <span className="min-w-0 truncate">{children}</span>
    </button>
  );
}

/* ───────────────────────── Added: the relative spans, a custom one, and by date ───────────────────────── */

function AddedPanel({ value, onChange }: { value: AddedFilter | null; onChange: (a: AddedFilter | null) => void }) {
  const [amount, setAmount] = useState(value?.kind === 'within' ? String(value.amount) : '');
  const [unit, setUnit] = useState<TimeUnit>(value?.kind === 'within' ? value.unit : 'h');
  const today = todayDay();
  const [month, setMonth] = useState(() => {
    const d = value?.kind === 'between' ? value.fromDay : today;
    return { y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)) - 1 };
  });
  const [from, setFrom] = useState<string | null>(value?.kind === 'between' ? value.fromDay : null);
  const [to, setTo] = useState<string | null>(value?.kind === 'between' && value.toDay !== value.fromDay ? value.toDay : null);
  const [fromTime, setFromTime] = useState(value?.kind === 'between' ? value.fromTime ?? '' : '');
  const [toTime, setToTime] = useState(value?.kind === 'between' ? value.toTime ?? '' : '');

  const isPreset = (p: { amount: number; unit: TimeUnit }) => value?.kind === 'within' && value.amount === p.amount && value.unit === p.unit;
  const pickDay = (day: string) => {
    if (!from || to) { setFrom(day); setTo(null); return; }
    if (day === from) return;
    if (day < from) { setTo(from); setFrom(day); } else setTo(day);
  };
  const inRange = (day: string) => Boolean(from && (day === from || (to && day >= from && day <= to)));
  const monthName = new Date(month.y, month.m, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const shift = (by: number) => setMonth(({ y, m }) => { const d = new Date(y, m + by, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const n = Number(amount);
  const customOk = Number.isInteger(n) && n > 0 && n <= 99999;

  return (
    <div className="flex flex-col gap-2 p-1">
      <div className="grid grid-cols-2 gap-1">
        {RELATIVE_PRESETS.map((p) => (
          <button
            key={`${p.amount}${p.unit}`}
            type="button"
            role="radio"
            aria-checked={isPreset(p)}
            data-added-preset={`${p.amount}${p.unit}`}
            onClick={() => onChange(isPreset(p) ? null : { kind: 'within', amount: p.amount, unit: p.unit })}
            className="rounded-[6px] border px-2 py-1.5 text-left text-[12.5px]"
            style={{ borderColor: isPreset(p) ? 'var(--accent)' : 'var(--rule)', color: isPreset(p) ? 'var(--accent)' : 'var(--fg-2)', background: isPreset(p) ? 'rgba(31,111,120,0.08)' : 'transparent' }}
          >
            {FILTER_UI.last(p.label)}
          </button>
        ))}
      </div>

      <div className="border-t border-rule pt-2">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-fg3">{FILTER_UI.custom}</p>
        <form
          className="flex items-center gap-1.5 text-[12.5px] text-fg2"
          onSubmit={(e) => { e.preventDefault(); if (customOk) onChange({ kind: 'within', amount: n, unit }); }}
        >
          <span className="shrink-0">{FILTER_UI.customHint}</span>
          <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/\D/g, '').slice(0, 5))} inputMode="numeric" aria-label={FILTER_UI.customHint} className="h-7 w-14 rounded-[6px] border border-rule bg-[var(--panel)] px-1.5 text-center" />
          <select value={unit} onChange={(e) => setUnit(e.target.value as TimeUnit)} aria-label={FILTER_UI.custom} className="h-7 rounded-[6px] border border-rule bg-[var(--panel)] px-1">
            {(Object.keys(FILTER_UI.units) as TimeUnit[]).map((u) => <option key={u} value={u}>{FILTER_UI.units[u]}</option>)}
          </select>
          <button type="submit" disabled={!customOk} className="btn btn-xs ml-auto">{FILTER_UI.apply}</button>
        </form>
      </div>

      <div className="border-t border-rule pt-2">
        <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-fg3">{FILTER_UI.byDate}</p>
        <div className="mb-1 flex items-center justify-between">
          <button type="button" aria-label={FILTER_UI.prevMonth} onClick={() => shift(-1)} className="rounded p-1 text-fg3 hover:text-fg"><CaretLeft size={12} /></button>
          <span className="text-[12.5px] font-semibold">{monthName}</span>
          <button type="button" aria-label={FILTER_UI.nextMonth} onClick={() => shift(1)} className="rounded p-1 text-fg3 hover:text-fg"><CaretRight size={12} /></button>
        </div>
        <div data-added-calendar="" className="grid grid-cols-7 gap-0.5 text-center text-[11.5px]">
          {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => <span key={i} className="py-0.5 text-[10.5px] text-fg3">{d}</span>)}
          {monthMatrix(month.y, month.m).flat().map(({ day, inMonth }) => {
            const on = inRange(day);
            const end = day === from || day === to;
            return (
              <button
                key={day}
                type="button"
                data-day={day}
                aria-pressed={on}
                aria-label={day}
                onClick={() => pickDay(day)}
                className="h-7 rounded-[6px] tabular-nums"
                style={{
                  background: end ? 'var(--accent)' : on ? 'rgba(31,111,120,0.14)' : 'transparent',
                  color: end ? 'var(--accent-ink)' : inMonth ? 'var(--fg)' : 'var(--fg-3)',
                  fontWeight: day === today ? 700 : 400,
                  opacity: inMonth ? 1 : 0.55,
                }}
              >
                {Number(day.slice(8))}
              </button>
            );
          })}
        </div>
        <p className="mt-1 text-[11px] text-fg3">{FILTER_UI.pickHint}</p>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5 text-[11.5px] text-fg2">
          <label className="flex flex-col gap-0.5">
            <span>{FILTER_UI.from} · {FILTER_UI.time}</span>
            <input type="time" value={fromTime} onChange={(e) => setFromTime(e.target.value)} className="h-7 rounded-[6px] border border-rule bg-[var(--panel)] px-1.5" />
          </label>
          <label className="flex flex-col gap-0.5">
            <span>{FILTER_UI.to} · {FILTER_UI.time}</span>
            <input type="time" value={toTime} onChange={(e) => setToTime(e.target.value)} className="h-7 rounded-[6px] border border-rule bg-[var(--panel)] px-1.5" />
          </label>
        </div>
        <button
          type="button"
          data-added-apply=""
          disabled={!from}
          onClick={() => from && onChange({ kind: 'between', fromDay: from, toDay: to ?? from, ...(fromTime ? { fromTime } : {}), ...(toTime ? { toTime } : {}) })}
          className="btn btn-xs mt-2 w-full justify-center"
        >
          {FILTER_UI.apply}
        </button>
      </div>
    </div>
  );
}

/* ───────────────────────── Before the leads load ───────────────────────── */

/**
 * The bar's place while the leads load: the same row, one placeholder per filter at its button's
 * width, the view switch on the right. Swapped for the real bar in place, so the board below
 * doesn't move (2026-11-27).
 */
export function FiltersSkeleton() {
  return (
    <div data-filters-bar="" aria-hidden className="mb-2.5 flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        {[72, 58, 82, 104, 80, 66, 66, 82, 74].map((w, i) => (
          <span key={i} className="inline-flex h-7 items-center rounded-[8px] border border-rule px-2.5" style={{ width: w, background: 'var(--panel)' }}>
            <Skeleton w="70%" h={8} />
          </span>
        ))}
        <span className="ml-auto inline-flex h-[30px] w-[150px] items-center rounded-[9px] border border-rule px-2" style={{ background: 'var(--panel)' }}>
          <Skeleton w="100%" h={8} />
        </span>
      </div>
    </div>
  );
}

/* ───────────────────────── The bar ───────────────────────── */

export default function LeadFiltersBar({
  filters, onChange, view, onView, shown, total, options, callCount, onShowCalls,
}: {
  filters: LeadFilters;
  onChange: (f: LeadFilters) => void;
  view: BoardView;
  onView: (v: BoardView) => void;
  shown: number;
  total: number;
  options: { verticals: string[]; towns: string[] };
  callCount: number;
  onShowCalls: () => void;
}) {
  const chips = filterChips(filters, stageLabel);
  const set = (patch: Partial<LeadFilters>) => onChange({ ...filters, ...patch });

  return (
    <div data-filters-bar="" className="mb-2.5 flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <Menu id="added" label={FILTER_UI.added} count={filters.added ? 1 : 0} wide>
          <AddedPanel value={filters.added} onChange={(added) => set({ added })} />
        </Menu>
        <Menu id="plan" label={FILTER_UI.plan} count={filters.plans.length}>
          {PLAN_FILTERS.map((p) => <Choice key={p} on={filters.plans.includes(p)} onClick={() => set({ plans: toggled(filters.plans, p) })}>{planLabel(p)}</Choice>)}
        </Menu>
        <Menu id="industry" label={FILTER_UI.industry} count={filters.verticals.length}>
          {options.verticals.length === 0 && <p className="px-2 py-1.5 text-[12px] text-fg3">{FILTER_UI.noOptions}</p>}
          {options.verticals.map((v) => <Choice key={v} on={filters.verticals.includes(v)} onClick={() => set({ verticals: toggled(filters.verticals, v) })}>{verticalLabel(v)}</Choice>)}
        </Menu>
        <Menu id="town" label={FILTER_UI.town} count={filters.towns.length}>
          <div className="no-scrollbar flex max-h-[280px] flex-col gap-0.5 overflow-y-auto">
            {options.towns.length === 0 && <p className="px-2 py-1.5 text-[12px] text-fg3">{FILTER_UI.noOptions}</p>}
            {options.towns.map((t) => {
              const on = filters.towns.some((x) => x.toLowerCase() === t.toLowerCase());
              return <Choice key={t} on={on} onClick={() => set({ towns: on ? filters.towns.filter((x) => x.toLowerCase() !== t.toLowerCase()) : [...filters.towns, t] })}>{t}</Choice>;
            })}
          </div>
        </Menu>
        <Menu id="website" label={FILTER_UI.website} count={filters.website ? 1 : 0}>
          <Choice on={filters.website === 'yes'} onClick={() => set({ website: filters.website === 'yes' ? null : 'yes' })}>{FILTER_UI.hasWebsite}</Choice>
          <Choice on={filters.website === 'no'} onClick={() => set({ website: filters.website === 'no' ? null : 'no' })}>{FILTER_UI.noWebsite}</Choice>
        </Menu>
        <Menu id="email" label={FILTER_UI.email} count={filters.email ? 1 : 0}>
          <Choice on={filters.email === 'yes'} onClick={() => set({ email: filters.email === 'yes' ? null : 'yes' })}>{FILTER_UI.hasEmail}</Choice>
          <Choice on={filters.email === 'no'} onClick={() => set({ email: filters.email === 'no' ? null : 'no' })}>{FILTER_UI.noEmail}</Choice>
        </Menu>
        <Menu id="stage" label={FILTER_UI.stage} count={filters.stages.length}>
          {STAGE_FILTERS.map((s) => <Choice key={s} on={filters.stages.includes(s)} onClick={() => set({ stages: toggled(filters.stages, s) })}>{stageLabel(s)}</Choice>)}
        </Menu>
        <FilterButton id="starred" on={filters.starred} pressed={filters.starred} onClick={() => set({ starred: !filters.starred })}>
          <Star size={12} weight={filters.starred ? 'fill' : 'regular'} style={{ color: filters.starred ? 'var(--warn)' : undefined }} />
          {FILTER_UI.starred}
        </FilterButton>
        <Menu id="source" label={FILTER_UI.source} count={filters.sources.length}>
          {SOURCE_FILTERS.map((s) => <Choice key={s} on={filters.sources.includes(s)} onClick={() => set({ sources: toggled(filters.sources, s) })}>{sourceLabel(s)}</Choice>)}
        </Menu>

        <span data-result-count="" className="ml-1.5 text-[12.5px] tabular-nums text-fg3">{FILTER_UI.count(shown, total)}</span>
        {isFiltered(filters) && (
          // Clears the filters only: the view stays as it is.
          <button type="button" data-clear-filters="" onClick={() => onChange(NO_FILTERS)} className="text-[12.5px] font-semibold hover:underline" style={{ color: 'var(--accent)' }}>
            {FILTER_UI.clear}
          </button>
        )}

        <div className="ml-auto flex items-center gap-2">
          <button type="button" data-demo-calls="" onClick={onShowCalls} className="inline-flex h-7 items-center gap-1.5 rounded-[8px] px-2 text-[12.5px] text-fg2 hover:text-fg">
            <Phone size={12} /> {FILTER_UI.demoCalls} <span className="text-fg3 tabular-nums">{callCount}</span>
          </button>
          <div role="radiogroup" aria-label={FILTER_UI.viewLabel} data-view-switch="" className="flex rounded-[9px] border border-rule p-0.5" style={{ background: 'var(--panel)' }}>
            {([['kanban', FILTER_UI.kanban, Kanban], ['grid', FILTER_UI.grid, SquaresFour]] as const).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={view === id}
                data-view={id}
                onClick={() => onView(id)}
                className="inline-flex h-6 items-center gap-1.5 rounded-[7px] px-2.5 text-[12.5px] font-medium transition-colors"
                style={{ background: view === id ? 'var(--fg)' : 'transparent', color: view === id ? 'var(--bg)' : 'var(--fg-2)' }}
              >
                <Icon size={13} /> {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {chips.length > 0 && (
        <div data-filter-chips="" className="flex flex-wrap items-center gap-1.5">
          {chips.map((c) => (
            <span key={c.id} data-chip={c.id} className="inline-flex items-center gap-1 rounded-full border py-0.5 pl-2.5 pr-1 text-[12px]" style={{ borderColor: 'rgba(31,111,120,0.35)', background: 'rgba(31,111,120,0.07)', color: 'var(--accent)' }}>
              {c.label}
              <button type="button" aria-label={FILTER_UI.remove(c.label)} onClick={() => onChange(withoutChip(filters, c.id))} className="grid h-4 w-4 place-items-center rounded-full hover:bg-[rgba(31,111,120,0.15)]">
                <X size={9} weight="bold" />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

