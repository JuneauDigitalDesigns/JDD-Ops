'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnPlanBarFaq — Lawn Plan bar (canvas approved 2026-11-28). Two columns split by a thin line: the
// heading (eyebrow, title, the section's own line) and a call button on the left, the questions on
// the right, the first answer open. Native <details>: keyboard accessible with no script. Also on
// /services and /contact. Edit paths keep each question's index in the schema.
// ─────────────────────────────────────────────────────────────────────────────
import { Plus } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'lawn-planbar-faq',
  category: 'faq',
  label: 'Lawn / Plan bar questions',
  consumes: ['faq.eyebrow', 'faq.title', 'faq.sub', 'faq.items', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/fitHeading', '@phosphor-icons/react', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function LawnPlanBarFaq({ content = CONTENT }: { content?: SiteContent }) {
  const { faq, brand } = content;
  const items = faq.items.map((f, i) => ({ f, i })).filter(({ f }) => f.q?.trim());
  if (!items.length) return null;

  return (
    <section className="border-t border-rule bg-bg">
      <div className="mx-auto grid max-w-[1280px] px-5 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:px-12">
        <div className="min-w-0 pt-14 lg:py-24 lg:pr-14">
          {faq.eyebrow && (
            <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-[color:var(--accent-text)]">
              <E p="faq.eyebrow">{faq.eyebrow}</E>
            </p>
          )}
          <h2 className="mt-4 font-heading text-[clamp(34px,3.6vw,52px)] font-extrabold leading-[1] tracking-[-0.025em] text-ink"><Fit ch={14}>
            <E p="faq.title">{faq.title}</E>
          </Fit></h2>
          {faq.sub?.trim() && (
            <p className="mt-5 max-w-[36ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[18px]">
              <E p="faq.sub">{faq.sub}</E>
            </p>
          )}
          {brand.phoneHref && brand.phone && (
            <a
              href={brand.phoneHref}
              className="mt-7 inline-flex items-center justify-center gap-[0.3em] border-2 border-ink px-6 py-3.5 text-[17px] font-bold text-ink transition-colors hover:border-accent hover:text-[color:var(--accent-text)] max-sm:w-full"
            >
              Call <E p="brand.phone">{brand.phone}</E>
            </a>
          )}
        </div>
        <div className="min-w-0 py-10 lg:border-l lg:border-rule lg:py-24 lg:pl-14">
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
      </div>
    </section>
  );
}
