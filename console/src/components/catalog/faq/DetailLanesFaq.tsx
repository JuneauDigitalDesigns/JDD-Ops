'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailLanesFaq — the Car detailing Lanes questions (Xander approved the canvas "Car detailing Lanes
// template mockup" on 2026-11-28): the eyebrow and title on the left, the sub on the right, then one
// question per full-width row in the heading face, split by hairlines; the first open, the plus
// turning to a cross. Native <details>. Reads faq.{eyebrow,title,sub,items}; hidden with no
// questions. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Plus } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';

export const meta = {
  id: 'detail-lanes-faq',
  category: 'faq',
  label: 'Car Detailing Lanes / Question rows',
  consumes: ['faq.eyebrow', 'faq.title', 'faq.sub', 'faq.items'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function DetailLanesFaq({ content = CONTENT }: { content?: SiteContent }) {
  const { faq } = content;
  const items = faq.items.map((f, i) => ({ f, i })).filter(({ f }) => f.q?.trim());
  if (!items.length) return null;

  return (
    <section className="bg-bg py-16 sm:py-[112px]">
      <div className="mx-auto max-w-[1248px] px-5 sm:px-8 lg:px-12">
        <div className="grid items-end gap-5 lg:grid-cols-[7fr_5fr] lg:gap-16">
          <div>
            {faq.eyebrow && (
              <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
                <E p="faq.eyebrow">{faq.eyebrow}</E>
              </p>
            )}
            <h2 className="mt-4 text-balance font-heading text-[clamp(32px,3.2vw,46px)] font-bold leading-[1.06] tracking-[-0.03em] text-ink">
              <E p="faq.title">{faq.title}</E>
            </h2>
          </div>
          {faq.sub?.trim() && (
            <p className="max-w-[52ch] text-[18px] leading-[1.6] text-inkSoft">
              <E p="faq.sub">{faq.sub}</E>
            </p>
          )}
        </div>

        <div className="mt-10 border-b border-rule sm:mt-12">
          {items.map(({ f, i }, k) => (
            <details key={f.q || i} open={k === 0} className="group border-t border-rule">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 py-6 font-heading text-[18px] font-semibold leading-[1.3] tracking-[-0.015em] text-ink transition-colors hover:text-[color:var(--accent-text)] sm:text-[21px] [&::-webkit-details-marker]:hidden">
                <E p={`faq.items.${i}.q`}>{f.q}</E>
                <Plus size={20} weight="bold" className="shrink-0 text-[color:var(--accent-text)] transition-transform duration-300 group-open:rotate-45" aria-hidden="true" />
              </summary>
              <p className="max-w-[68ch] pb-7 text-[16.5px] leading-[1.7] text-inkSoft">
                <E p={`faq.items.${i}.a`}>{f.a}</E>
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
