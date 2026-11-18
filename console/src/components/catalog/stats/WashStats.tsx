'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashStats — pressure washing numbers band (Xander approved the mockup 2026-11-18). The client's
// own answers to the stat questions (properties cleaned, quote turnaround, rating) on one ruled
// row, each capped by a short lime clean line. A tile appears only for an answer the client gave:
// reads about.stats, drops a blank one, and returns null when none is left (d5-degradation). The
// onboarding examples are never shown. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';

export const meta = {
  id: 'wash-stats',
  category: 'stats',
  label: 'Pressure Washing / Numbers',
  consumes: ['about.stats'],
  sharedDeps: ['@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function WashStats({ content = CONTENT }: { content?: SiteContent }) {
  const stats = (content.about.stats ?? []).map((s, i) => ({ s, i })).filter(({ s }) => s.n?.trim());
  if (!stats.length) return null;

  return (
    <section className="bg-bgSoft py-12 lg:py-[72px]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className={`grid grid-cols-2 gap-x-6 gap-y-8 ${stats.length >= 4 ? 'lg:grid-cols-4' : stats.length === 3 ? 'lg:grid-cols-3' : ''}`}>
          {stats.map(({ s, i }) => (
            <div key={s.l || i} className="border-t border-rule pt-5">
              <span className="block h-[3px] w-[26px] bg-[color:var(--accent-2)] [transform:skewX(-24deg)]" aria-hidden="true" />
              <div className="mt-4 font-heading text-[40px] font-bold leading-none tracking-[-0.02em] text-ink tabular-nums lg:text-[52px]">
                <E p={`about.stats.${i}.n`}>{s.n}</E>
              </div>
              {s.l?.trim() && (
                <div className="mt-2.5 text-[14px] font-semibold leading-[1.3] text-inkSoft">
                  <E p={`about.stats.${i}.l`}>{s.l}</E>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
