'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailLanesStats — the Car detailing Lanes numbers (Xander approved the canvas "Car detailing Lanes
// template mockup" on 2026-11-28): the soft band, the client's figures large in the heading face over
// small uppercase labels, no dividers and no tiles. Four across, two by two on a phone. Reads
// about.stats; hidden when there are none (client-supplied, never invented). Every colour is a token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';

export const meta = {
  id: 'detail-lanes-stats',
  category: 'stats',
  label: 'Car Detailing Lanes / Numbers on the soft band',
  consumes: ['about.stats'],
  sharedDeps: ['@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function DetailLanesStats({ content = CONTENT }: { content?: SiteContent }) {
  const stats = (content.about.stats ?? []).map((s, i) => ({ s, i })).filter(({ s }) => s.n?.trim());
  if (!stats.length) return null;

  return (
    <section className="bg-bgSoft py-12 sm:py-16">
      <div className="mx-auto grid max-w-[1248px] grid-cols-2 gap-x-6 gap-y-9 px-5 sm:grid-cols-4 sm:gap-8 sm:px-8 lg:px-12">
        {stats.map(({ s, i }) => (
          <div key={s.l || i}>
            <p className="font-heading text-[40px] font-bold leading-none tracking-[-0.03em] text-ink sm:text-[54px]">
              <E p={`about.stats.${i}.n`}>{s.n}</E>
            </p>
            <p className="mt-3 text-[12.5px] font-semibold uppercase leading-[1.35] tracking-[0.12em] text-inkSoft">
              <E p={`about.stats.${i}.l`}>{s.l}</E>
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
