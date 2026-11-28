'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnPlanBarStats — Lawn Plan bar (canvas approved 2026-11-28). The client's own numbers in
// columns split by thin vertical lines, a hairline above and below: four across on a desktop, two by
// two on a phone. Reads about.stats, client-supplied only (D4); none, nothing drawn. Edit paths keep
// each stat's index in the schema, not its place among the ones shown.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';

export const meta = {
  id: 'lawn-planbar-stats',
  category: 'stats',
  label: 'Lawn / Plan bar numbers',
  consumes: ['about.stats'],
  sharedDeps: ['@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function LawnPlanBarStats({ content = CONTENT }: { content?: SiteContent }) {
  const stats = (content.about.stats ?? []).map((s, i) => ({ s, i })).filter(({ s }) => s.n?.trim());
  if (!stats.length) return null;

  return (
    <section className="border-y border-rule bg-bg">
      <div className="mx-auto grid max-w-[1280px] grid-cols-2 px-5 sm:px-8 lg:grid-cols-4 lg:px-12">
        {stats.map(({ s, i }, k) => (
          <div
            key={s.l || i}
            className={`min-w-0 py-8 lg:py-10 ${k % 2 ? 'border-l border-rule pl-5' : 'pr-5'} ${k >= 2 ? 'max-lg:border-t max-lg:border-rule' : ''} lg:border-l lg:px-10 ${k === 0 ? 'lg:border-l-0 lg:pl-0' : ''} ${k === stats.length - 1 ? 'lg:pr-0' : ''}`}
          >
            <div className="font-heading text-[44px] font-extrabold leading-none tracking-[-0.03em] text-ink tabular-nums lg:text-[56px]">
              <E p={`about.stats.${i}.n`}>{s.n}</E>
            </div>
            <div className="mt-2.5 text-[12.5px] font-bold uppercase leading-[1.35] tracking-[0.12em] text-inkSoft lg:text-[13px]">
              <E p={`about.stats.${i}.l`}>{s.l}</E>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
