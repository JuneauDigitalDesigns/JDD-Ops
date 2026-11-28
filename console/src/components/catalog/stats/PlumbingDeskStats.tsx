'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingDeskStats — Plumbing Front desk (canvas approved 2026-11-28). The client's figures in one
// centred row, split by thin rules, with a hairline under the row; two by two on a phone. Hidden
// when no figure is given. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';

export const meta = {
  id: 'plumbing-desk-stats',
  category: 'stats',
  label: 'Plumbing / Front desk numbers',
  consumes: ['about.stats'],
  sharedDeps: ['@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function PlumbingDeskStats({ content = CONTENT }: { content?: SiteContent }) {
  const stats = (content.about.stats ?? []).map((s, i) => ({ s, i })).filter(({ s }) => s.n?.trim());
  if (!stats.length) return null;

  return (
    <section className="border-b border-rule bg-bg py-12 lg:py-[52px]">
      <div className="mx-auto flex max-w-[1120px] flex-wrap justify-center gap-y-8 px-5 sm:px-6">
        {stats.map(({ s, i }, k) => (
          <div
            key={s.l || i}
            className={`min-w-0 basis-1/2 px-3 text-center sm:basis-auto sm:px-11 ${k > 0 ? 'sm:border-l sm:border-rule' : ''}`}
          >
            <div className="whitespace-nowrap font-heading text-[30px] font-extrabold leading-[1.1] tracking-[-0.02em] text-ink tabular-nums lg:text-[40px]">
              <E p={`about.stats.${i}.n`}>{s.n}</E>
            </div>
            <div className="mt-2 text-[14px] leading-[1.35] text-inkSoft">
              <E p={`about.stats.${i}.l`}>{s.l}</E>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
