import type { ReadinessLight, ReadinessTone } from '@jdd/schema';

const TONE: Record<ReadinessTone, string> = {
  ok: 'var(--ok)',
  wait: 'var(--accent)',
  warn: 'var(--warn)',
  bad: 'var(--danger)',
  off: 'var(--rule-strong)',
};

/**
 * The four readiness lights (Payment · Onboarding · SMS brand · SMS campaign) as they fit on a
 * roster card (Xander, 2026-11-27). The close wizard's ReadinessStrip put all four in one row on a
 * card a third of the page wide, so the labels were cut to "SMS ca…" and the values stacked under
 * one another. Here they are two by two, and nothing is ever truncated: a label or value that can't
 * fit wraps inside its own chip. Same tones and words as ReadinessStrip (`readinessFor` in
 * @jdd/schema); colour is never the only signal.
 */
export default function ReadinessChips({ lights }: { lights: ReadinessLight[] }) {
  return (
    <div data-readiness-chips="" className="grid grid-cols-2 gap-1.5">
      {lights.map((l) => (
        <div
          key={l.id}
          data-readiness-chip={l.id}
          className="flex min-w-0 flex-col gap-0.5 rounded-[9px] border border-[var(--rule)] bg-[var(--panel)] px-2.5 py-1.5"
          style={{ borderLeft: `3px solid ${TONE[l.tone]}` }}
        >
          <span className="break-words text-[11px] font-semibold uppercase leading-tight tracking-[0.06em] text-fg3">{l.label}</span>
          <span className="break-words text-[13px] font-semibold leading-snug text-fg">{l.value}</span>
        </div>
      ))}
    </div>
  );
}
