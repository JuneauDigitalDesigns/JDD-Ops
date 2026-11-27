'use client';

import { PLAN_LABELS } from '@jdd/schema';
import { SITE_BUILD } from '@/lib/site-build-copy';
import { Flask, MagnifyingGlass, Warning } from '@phosphor-icons/react';
import type { Plan } from '@/lib/types';
import { rosterCountLabel } from '@/lib/rosterCount';

export type SortKey = 'touched' | 'name' | 'status' | 'health';

export const SORT_LABEL: Record<SortKey, string> = {
  touched: 'Last touched',
  name: 'Name',
  status: 'Pipeline status',
  health: 'Health',
};

const PLANS: Plan[] = ['website', 'starter', 'growth', 'enterprise'];

/**
 * Search, sort and filters for the client grid.
 *
 * Status isn't a filter here on purpose — it's a sort. Filtering would hide clients rather than
 * rank them, and the sort already floats the ones needing work to the top without making the
 * rest disappear. (This used to defer to the /pipeline board for stage filtering; that board is
 * gone, and the reasoning stands on its own without it.)
 *
 * The test-client toggle lives here rather than in the console bar. It IS a filter — show the
 * `_`-prefixed test client or don't — and a filter that changes what this grid shows belongs
 * with the other filters, not in chrome shared with every other route.
 */
export default function IndexControls({
  query, onQuery,
  sort, onSort,
  plans, onTogglePlan,
  attentionOnly, onToggleAttentionOnly,
  attentionCount,
  unpaidOnly = false, onToggleUnpaidOnly, unpaidCount = 0,
  showFixtures, onToggleFixtures,
  shown, total, hiddenTest = 0,
}: {
  query: string;
  onQuery: (v: string) => void;
  sort: SortKey;
  onSort: (v: SortKey) => void;
  plans: Set<Plan>;
  onTogglePlan: (p: Plan) => void;
  attentionOnly: boolean;
  onToggleAttentionOnly: () => void;
  attentionCount: number;
  /** Clients promoted before payment (site builds, 2026-11-27): the Awaiting payment filter, P17. */
  unpaidOnly?: boolean;
  onToggleUnpaidOnly?: () => void;
  unpaidCount?: number;
  showFixtures: boolean;
  onToggleFixtures: () => void;
  shown: number;
  total: number;
  /** Test clients the list is hiding; said beside the count so the filter is never invisible. */
  hiddenTest?: number;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <MagnifyingGlass
            size={14}
            style={{
              position: 'absolute',
              left: 12,
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--fg-3)',
              pointerEvents: 'none',
            }}
          />
          <input
            type="search"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            placeholder="Search clients…"
            autoFocus
            // Inline, not `pl-9`: globals.css sets `.onboard-chrome input[type='search']
            // { padding: 0 12px }` outside a @layer, so it beats Tailwind's layered
            // utilities and the placeholder renders under the icon.
            style={{ paddingLeft: 34 }}
            className="w-full pr-3 text-sm"
          />
        </div>

        <label className="flex items-center gap-2">
          <span className="meta whitespace-nowrap">Sort</span>
          <select
            value={sort}
            onChange={(e) => onSort(e.target.value as SortKey)}
            className="text-sm"
          >
            {(Object.keys(SORT_LABEL) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {SORT_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="meta">Plan</span>
        {PLANS.map((p) => {
          const on = plans.has(p);
          return (
            <button
              key={p}
              type="button"
              onClick={() => onTogglePlan(p)}
              aria-pressed={on}
              className="btn btn-xs capitalize"
              style={
                on
                  ? { background: 'var(--surface-2)', color: 'var(--fg)', borderColor: 'var(--rule-strong)' }
                  : { color: 'var(--fg-3)' }
              }
            >
              {PLAN_LABELS[p].short}
            </button>
          );
        })}

        <span className="mx-1 h-4 w-px shrink-0" style={{ background: 'var(--rule)' }} />

        <button
          type="button"
          onClick={onToggleAttentionOnly}
          aria-pressed={attentionOnly}
          disabled={attentionCount === 0}
          title={attentionCount === 0 ? 'Nothing needs attention' : undefined}
          className="btn btn-xs"
          style={
            attentionOnly
              ? { background: 'var(--warn-glow)', color: 'var(--warn)', borderColor: 'var(--warn)' }
              : attentionCount === 0
                ? { color: 'var(--fg-3)', opacity: 0.5 }
                // This chip is now the ONLY always-visible surface for "something's wrong" —
                // AttentionStrip is gone. Give it the warn color at rest, not just when
                // pressed, so a live problem still catches the eye without a banner.
                : { color: 'var(--warn)', borderColor: 'var(--warn)' }
          }
        >
          <Warning size={12} weight="fill" /> Needs attention
          {attentionCount > 0 ? ` · ${attentionCount}` : ''}
        </button>

        {/* Awaiting payment (P17): shown only while a client is promoted and unpaid. */}
        {unpaidCount > 0 && onToggleUnpaidOnly && (
          <button
            type="button"
            data-filter-unpaid=""
            onClick={onToggleUnpaidOnly}
            aria-pressed={unpaidOnly}
            className="btn btn-xs"
            style={unpaidOnly ? { background: 'var(--warn-glow)', color: 'var(--warn)', borderColor: 'var(--warn)' } : undefined}
          >
            {SITE_BUILD.awaitingPaymentFilter(unpaidCount)}
          </button>
        )}

        {/* Off by default: the only `_`-prefixed folder left in clients/ is the permanent test
            client (_e2e_test_growth, "Your HVAC Co."), kept so there is always something safe to
            view and change in production. A front door that shows test data is not a front door,
            so it stays hidden until you ask for it here. */}
        <button
          type="button"
          onClick={onToggleFixtures}
          aria-pressed={showFixtures}
          title="Show the hidden test client (Your HVAC Co.)"
          className="btn btn-xs"
          style={
            showFixtures
              ? { background: 'var(--surface-2)', color: 'var(--fg)', borderColor: 'var(--rule-strong)' }
              : { color: 'var(--fg-3)' }
          }
        >
          <Flask size={12} weight="fill" /> Show test client
        </button>

        <span className="meta ml-auto text-fg3">
          {rosterCountLabel(shown, total, hiddenTest)}
        </span>
      </div>
    </div>
  );
}
