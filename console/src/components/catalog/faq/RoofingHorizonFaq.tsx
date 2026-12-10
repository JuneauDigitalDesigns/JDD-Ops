'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingHorizonFaq — Roofing Horizon (canvas approved 2026-11-28). The heading (eyebrow, title and
// the section's own line) on the left, the questions in one column on the right, the first answer
// open. Native <details>: keyboard accessible with no script. Also on /services and /contact.
// Edit paths keep each question's index in the schema.
// ─────────────────────────────────────────────────────────────────────────────
import { Plus } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'roofing-horizon-faq',
  category: 'faq',
  label: 'Roofing / Horizon questions',
  consumes: ['faq.eyebrow', 'faq.title', 'faq.sub', 'faq.items'],
  sharedDeps: ['@/lib/fitHeading', '@phosphor-icons/react', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function RoofingHorizonFaq({ content = CONTENT }: { content?: SiteContent }) {
  const { faq } = content;
  const items = faq.items.map((f, i) => ({ f, i })).filter(({ f }) => f.q?.trim());
  if (!items.length) return null;

  return (
    <section className="bg-bg py-16 lg:py-[120px]">
      <div className="mx-auto grid max-w-[1280px] gap-10 px-5 sm:px-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-[72px] lg:px-12">
        <div>
          {faq.eyebrow && (
            <p className="flex items-center gap-3 text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
              <span className="h-[2px] w-[22px] shrink-0 bg-accent" aria-hidden="true" />
              <E p="faq.eyebrow">{faq.eyebrow}</E>
            </p>
          )}
          <h2 className="mt-4 font-heading text-[clamp(34px,3.6vw,50px)] font-extrabold leading-[0.98] tracking-[-0.015em] text-ink"><Fit ch={14}>
            <E p="faq.title">{faq.title}</E>
          </Fit></h2>
          {faq.sub?.trim() && (
            <p className="mt-5 max-w-[36ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[18px]">
              <E p="faq.sub">{faq.sub}</E>
            </p>
          )}
        </div>

        <div className="border-t border-rule">
          {items.map(({ f, i }, k) => (
            <details key={f.q || i} open={k === 0} className="group border-b border-rule">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-[22px] text-[18px] font-bold leading-[1.35] text-ink transition-colors hover:text-[color:var(--accent-text)] group-open:text-[color:var(--accent-text)] lg:text-[20px] [&::-webkit-details-marker]:hidden">
                <E p={`faq.items.${i}.q`}>{f.q}</E>
                <Plus size={19} weight="bold" className="mt-1 shrink-0 text-[color:var(--accent-text)] transition-transform duration-300 group-open:rotate-45" aria-hidden="true" />
              </summary>
              <p className="max-w-[62ch] pb-6 text-[16.5px] leading-[1.7] text-inkSoft">
                <E p={`faq.items.${i}.a`}>{f.a}</E>
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
