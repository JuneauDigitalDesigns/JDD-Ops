'use client';

import type { MonthFlow } from '@/lib/financeDerive';
import type { Movement } from '@/lib/financeClients';
import { moneyRound, monthShort } from '@/lib/financeFormat';

/**
 * The Finances charts, as plain SVG. Each draws on one scale from the data it is given, labels
 * only values it reaches, and colours from the console's tokens.
 *
 * Series colours, shared by every chart and legend on the page:
 *   client costs → coral (--accent-2), business expenses → amber (--warn),
 *   tax set-aside → muted ink (--fg-3), left after tax → teal (--accent).
 */
export const SERIES = {
  gross: 'var(--fg-1)',
  client: 'var(--accent-2)',
  business: 'var(--warn)',
  tax: 'var(--fg-3)',
  kept: 'var(--accent)',
  loss: 'var(--danger)',
} as const;

export function Swatch({ color }: { color: string }) {
  return <i className="inline-block h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: color }} aria-hidden />;
}

export function Legend({ items }: { items: Array<[string, string]> }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg2">
      {items.map(([label, color]) => (
        <span key={label} className="inline-flex items-center gap-1.5">
          <Swatch color={color} />
          {label}
        </span>
      ))}
    </div>
  );
}

/** A step of $500, $1k, $2k, $5k… so a scale has four to six gridlines. */
function niceStep(max: number): number {
  const target = max / 5;
  const pow = 10 ** Math.floor(Math.log10(Math.max(1, target)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * pow >= target) return m * pow;
  return 10 * pow;
}
function axisLabel(cents: number): string {
  const d = Math.abs(cents) / 100;
  const s = d >= 1000 ? `$${(d / 1000).toFixed(d % 1000 === 0 ? 0 : 1)}k` : `$${d.toFixed(0)}`;
  return cents < 0 ? `-${s}` : s;
}

/* ── Waterfall: gross → left after tax ─────────────────────────────────────────────────── */

export function Waterfall({ flow }: { flow: MonthFlow }) {
  const steps: Array<{ label: string; v: number; total: boolean; color: string }> = [
    { label: 'Gross income', v: flow.grossCents, total: true, color: SERIES.gross },
    { label: 'Client costs', v: -flow.clientCostsCents, total: false, color: SERIES.client },
    { label: 'Gross profit', v: flow.grossProfitCents, total: true, color: SERIES.gross },
    { label: 'Business expenses', v: -flow.businessExpensesCents, total: false, color: SERIES.business },
    { label: 'Net profit', v: flow.netCents, total: true, color: SERIES.gross },
    { label: 'Tax set-aside', v: -flow.setAsideCents, total: false, color: SERIES.tax },
    { label: 'Left after tax', v: flow.keptCents, total: true, color: SERIES.kept },
  ];
  const W = 960;
  const H = 260;
  const padL = 56;
  const padB = 44;
  const padT = 24;
  const plotH = H - padB - padT;
  const lo = Math.min(0, flow.netCents, flow.keptCents, flow.grossProfitCents);
  const hiRaw = Math.max(flow.grossCents, 1);
  const step = niceStep(hiRaw - lo);
  const hi = Math.ceil(hiRaw / step) * step;
  const min = Math.floor(lo / step) * step;
  const y = (v: number) => padT + ((hi - v) / (hi - min)) * plotH;
  const slot = (W - padL - 8) / steps.length;
  const bw = Math.min(84, slot * 0.62);

  let run = 0;
  const bars = steps.map((s, i) => {
    let top: number;
    let bottom: number;
    if (s.total) {
      top = y(Math.max(0, s.v));
      bottom = y(Math.min(0, s.v));
      run = s.v;
    } else {
      top = y(Math.max(run, run + s.v));
      bottom = y(Math.min(run, run + s.v));
      run += s.v;
    }
    return { ...s, x: padL + i * slot + (slot - bw) / 2, top, bottom, level: y(run) };
  });

  const ticks: number[] = [];
  for (let t = min; t <= hi; t += step) ticks.push(t);

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ minWidth: 620 }} role="img" aria-label="Waterfall from gross income to left after tax">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - 4} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--rule-strong)' : 'var(--rule-weak)'} />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--fg-3)">
              {axisLabel(t)}
            </text>
          </g>
        ))}
        {bars.map((b, i) => (
          <g key={b.label}>
            <rect x={b.x} y={b.top} width={bw} height={Math.max(1.5, b.bottom - b.top)} rx={3} fill={b.color} fillOpacity={b.total && i > 0 && i < bars.length - 1 ? 0.5 : 1} />
            {i < bars.length - 1 && (
              <line x1={b.x + bw} x2={bars[i + 1].x} y1={b.level} y2={b.level} stroke="var(--rule-strong)" strokeDasharray="3 3" />
            )}
            <text x={b.x + bw / 2} y={b.top - 6} textAnchor="middle" fontSize={12} fontWeight={600} fill="var(--fg)">
              {b.total || Math.round(b.v / 100) === 0 ? moneyRound(Math.abs(b.v) < 50 ? 0 : b.v) : `-${moneyRound(Math.abs(b.v))}`}
            </text>
            <text x={b.x + bw / 2} y={H - padB + 18} textAnchor="middle" fontSize={11.5} fill="var(--fg-2)">
              {b.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/* ── Month by month: gross split four ways ─────────────────────────────────────────────── */

export function SplitBars({
  months,
  thisMonth,
  onSelect,
}: {
  months: MonthFlow[];
  thisMonth: string;
  onSelect?: (month: string) => void;
}) {
  const W = 960;
  const H = 280;
  const padL = 56;
  const padB = 30;
  const padT = 18;
  const up = Math.max(1, ...months.map((m) => m.grossCents));
  const down = Math.max(0, ...months.map((m) => -m.netCents));
  const step = niceStep(up + down);
  const hi = Math.ceil(up / step) * step;
  const lo = down > 0 ? -Math.ceil(down / step) * step : 0;
  const plotH = H - padB - padT;
  const y = (v: number) => padT + ((hi - v) / (hi - lo)) * plotH;
  const slot = (W - padL - 8) / months.length;
  const bw = slot * 0.56;
  const ticks: number[] = [];
  for (let t = lo; t <= hi; t += step) ticks.push(t);

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ minWidth: 620 }} role="img" aria-label="Each month's gross income split into client costs, business expenses, tax set-aside and left after tax">
        <defs>
          <pattern id="fin-hatch" width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width={6} height={6} fill="var(--panel)" />
            <line x1={0} y1={0} x2={0} y2={6} stroke="var(--fg-3)" strokeWidth={2} strokeOpacity={0.35} />
          </pattern>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - 4} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--rule-strong)' : 'var(--rule-weak)'} />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--fg-3)">
              {axisLabel(t)}
            </text>
          </g>
        ))}
        {months.map((m, i) => {
          const x = padL + i * slot + (slot - bw) / 2;
          const isThis = m.month === thisMonth;
          const segs: Array<[number, string]> =
            m.netCents >= 0
              ? [
                  [m.clientCostsCents, SERIES.client],
                  [m.businessExpensesCents, SERIES.business],
                  [m.setAsideCents, SERIES.tax],
                  [m.keptCents, SERIES.kept],
                ]
              : [];
          let base = 0;
          return (
            <g
              key={m.month}
              onClick={onSelect && !m.projected ? () => onSelect(m.month) : undefined}
              style={{ cursor: onSelect && !m.projected ? 'pointer' : undefined }}
            >
              <title>
                {`${monthShort(m.month)}: gross ${moneyRound(m.grossCents)}, client costs ${moneyRound(m.clientCostsCents)}, business expenses ${moneyRound(m.businessExpensesCents)}, net ${moneyRound(m.netCents)}${m.projected ? ' (projected)' : ''}`}
              </title>
              {segs.map(([v, c], k) => {
                if (v <= 0) return null;
                const r = (
                  <rect
                    key={k}
                    x={x}
                    y={y(base + v)}
                    width={bw}
                    height={y(base) - y(base + v)}
                    fill={m.projected ? 'url(#fin-hatch)' : c}
                    stroke={m.projected ? c : undefined}
                  />
                );
                base += v;
                return r;
              })}
              {m.netCents < 0 && (
                <rect x={x} y={y(0)} width={bw} height={y(m.netCents) - y(0)} fill={SERIES.loss} fillOpacity={0.75} />
              )}
              {m.grossCents > 0 && m.netCents >= 0 && (
                <text x={x + bw / 2} y={y(m.grossCents) - 5} textAnchor="middle" fontSize={10.5} fill="var(--fg-2)">
                  {moneyRound(m.grossCents)}
                </text>
              )}
              <text x={x + bw / 2} y={H - 9} textAnchor="middle" fontSize={11.5} fill={isThis ? 'var(--fg)' : 'var(--fg-3)'} fontWeight={isThis ? 700 : 400}>
                {monthShort(m.month)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ── Revenue movements: what started and what ended each month ─────────────────────────── */

export function MovementBars({ movements }: { movements: Movement[] }) {
  const W = 560;
  const H = 220;
  const padL = 48;
  const padT = 14;
  const padB = 28;
  const up = Math.max(1, ...movements.map((m) => m.newCents));
  const down = Math.max(0, ...movements.map((m) => -m.endedCents));
  const step = niceStep(up + down);
  const hi = Math.ceil(up / step) * step;
  const lo = down > 0 ? -Math.ceil(down / step) * step : 0;
  const plotH = H - padT - padB;
  const y = (v: number) => padT + ((hi - v) / (hi - lo)) * plotH;
  const slot = (W - padL - 8) / movements.length;
  const bw = slot * 0.46;
  const ticks: number[] = [];
  for (let t = lo; t <= hi; t += step) ticks.push(t);

  return (
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ minWidth: 420 }} role="img" aria-label="Monthly revenue that started and ended each month">
        {ticks.map((t) => (
          <g key={t}>
            <line x1={padL} x2={W - 4} y1={y(t)} y2={y(t)} stroke={t === 0 ? 'var(--rule-strong)' : 'var(--rule-weak)'} />
            <text x={padL - 8} y={y(t) + 4} textAnchor="end" fontSize={11} fill="var(--fg-3)">
              {axisLabel(t)}
            </text>
          </g>
        ))}
        {movements.map((m, i) => {
          const x = padL + i * slot + (slot - bw) / 2;
          return (
            <g key={m.month}>
              <title>{`${monthShort(m.month)}: ${moneyRound(m.newCents)} started, ${moneyRound(-m.endedCents)} ended`}</title>
              {m.newCents > 0 && <rect x={x} y={y(m.newCents)} width={bw} height={y(0) - y(m.newCents)} fill={SERIES.kept} />}
              {m.endedCents < 0 && <rect x={x} y={y(0)} width={bw} height={y(m.endedCents) - y(0)} fill={SERIES.client} />}
              <text x={x + bw / 2} y={H - 8} textAnchor="middle" fontSize={11.5} fill="var(--fg-3)">
                {monthShort(m.month)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
