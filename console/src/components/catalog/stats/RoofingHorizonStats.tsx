'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingHorizonStats — Roofing Horizon (canvas approved 2026-11-28). The client's own numbers as
// plain numerals on white: no band, no dividers, no tiles. Four across on a desktop, two by two on a
// phone. Reads about.stats, client-supplied only (D4); none, nothing drawn. Edit paths keep each
// stat's index in the schema, not its place among the ones shown.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';

export const meta = {
  id: 'roofing-horizon-stats',
  category: 'stats',
  label: 'Roofing / Horizon numbers',
  consumes: ['about.stats'],
  sharedDeps: ['@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function RoofingHorizonStats({ content = CONTENT }: { content?: SiteContent }) {
  const stats = (content.about.stats ?? []).map((s, i) => ({ s, i })).filter(({ s }) => s.n?.trim());
  if (!stats.length) return null;

  return (
    <section className="bg-bg pt-14 lg:pt-20">
      <div className="mx-auto grid max-w-[1280px] grid-cols-2 gap-x-6 gap-y-9 px-5 sm:px-8 lg:grid-cols-4 lg:gap-8 lg:px-12">
        {stats.map(({ s, i }) => (
          <div key={s.l || i} className="min-w-0">
            <div className="font-heading text-[46px] font-extrabold leading-none tracking-[-0.02em] text-ink tabular-nums lg:text-[64px]">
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
