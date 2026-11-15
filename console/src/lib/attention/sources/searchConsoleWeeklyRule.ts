import { SC } from '../../searchConsoleCopy';
import type { AttentionRow, AttentionSource } from '../types';

/**
 * The Search Console missed-run rule (Xander, 2026-11-15): per scheduled slot, not a rolling window.
 *
 * The agency runs the job weekly on a Vercel cron, Monday 08:00 UTC (juneau-digital-designs
 * vercel.json `0 8 * * 1`; its `weeklySlot` is this same rule, and each side's suite pins the
 * numbers). Every completed run writes `jdd:seo:completed:v1` with the slot it belongs to. Once a
 * slot is GRACE_MS past and no completed run carries it (or a later slot), the slot is missed and
 * Needs attention shows one amber row in the agency group. It clears when that slot's run, or a
 * later one, completes. A missing marker counts as no run at all, which is how "the cron never
 * fired" shows up.
 *
 * Pure: no KV, no clock of its own, so the suite runs it. The source that reads KV is
 * ./searchConsoleWeekly.ts.
 */

export const SLOT_WEEKDAY = 1; // Monday, as Date#getUTCDay counts
export const SLOT_HOUR_UTC = 8;
export const GRACE_MS = 2 * 60 * 60 * 1000;
/** The first Monday after the job moved to Vercel (#133 merged 2026-11-15): earlier slots had no cron. */
export const FIRST_SLOT = '2026-11-16T08:00:00.000Z';

/** The agency's completed-run marker, as far as this rule reads it. */
export interface CompletedRun {
  slot?: string;
  completedAt?: string;
}

/** The latest Monday 08:00 UTC at or before `now`. */
export function latestSlot(now: Date): Date {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), SLOT_HOUR_UTC));
  let back = (d.getUTCDay() - SLOT_WEEKDAY + 7) % 7;
  if (back === 0 && now.getTime() < d.getTime()) back = 7;
  return new Date(d.getTime() - back * 86_400_000);
}

/** The slot whose run is missed right now, as an ISO time, or null if none is. */
export function missedSlot(now: Date, completed: CompletedRun | null): string | null {
  let slot = latestSlot(now);
  // Inside the grace after the latest slot, the one being judged is the slot before it.
  if (now.getTime() < slot.getTime() + GRACE_MS) slot = new Date(slot.getTime() - 7 * 86_400_000);
  if (slot.getTime() < Date.parse(FIRST_SLOT)) return null;
  const done = completed?.slot ? Date.parse(completed.slot) : NaN;
  if (Number.isFinite(done) && done >= slot.getTime()) return null;
  return slot.toISOString();
}

export function missedRunRow(now: Date, completed: CompletedRun | null): AttentionRow | null {
  const slot = missedSlot(now, completed);
  if (!slot) return null;
  return {
    id: `searchConsole.weeklyRunMissed:${slot}`,
    group: { kind: 'agency' },
    severity: 'amber',
    area: 'search-console',
    title: SC.missedRunTitle,
    detail: SC.missedRunDetail(slot),
  };
}

/**
 * The Needs attention source, given how to read the marker. A read that throws is passed on, so
 * the registry shows "Couldn't check …" rather than an all-clear.
 */
export function makeSearchConsoleWeekly(
  readCompleted: () => Promise<CompletedRun | null>,
  clock: () => Date = () => new Date(),
): AttentionSource {
  return {
    name: SC.missedRunSource,
    read: async () => {
      const row = missedRunRow(clock(), await readCompleted());
      return row ? [row] : [];
    },
  };
}
