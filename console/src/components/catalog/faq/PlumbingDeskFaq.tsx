'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingDeskFaq — Plumbing Front desk (canvas approved 2026-11-28). The centred column: the short
// accent rule, the eyebrow and the heading, then the questions as native <details> rows split by
// hairlines, the first one open. The same items and edit paths as PlumbingFaq.
// ─────────────────────────────────────────────────────────────────────────────
import { Plus } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';

export const meta = {
  id: 'plumbing-desk-faq',
  category: 'faq',
  label: 'Plumbing / Front desk questions',
  consumes: ['faq.eyebrow', 'faq.title', 'faq.sub', 'faq.items'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function PlumbingDeskFaq({ content = CONTENT }: { content?: SiteContent }) {
  const { faq } = content;
  const items = faq.items.map((f, i) => ({ f, i })).filter(({ f }) => f.q?.trim());
  if (!items.length) return null;

  return (
    <section className="bg-bg px-5 py-[72px] sm:px-6 lg:py-[112px]">
      <div className="mx-auto max-w-[760px]">
        <div className="mb-10 grid justify-items-center gap-4 text-center lg:mb-11">
          <span className="block h-1 w-11 rounded-full bg-accent" aria-hidden="true" />
          {faq.eyebrow && (
            <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
              <E p="faq.eyebrow">{faq.eyebrow}</E>
            </p>
          )}
          <h2 className="text-balance font-heading text-[29px] font-extrabold leading-[1.08] tracking-[-0.025em] text-ink sm:text-[clamp(32px,3.2vw,46px)]">
            <E p="faq.title">{faq.title}</E>
          </h2>
          {faq.sub?.trim() && (
            <p className="max-w-[52ch] text-[17px] leading-[1.55] text-inkSoft sm:text-[19px]">
              <E p="faq.sub">{faq.sub}</E>
            </p>
          )}
        </div>

        <div className="border-t border-rule">
          {items.map(({ f, i }, k) => (
            <details key={f.q || i} open={k === 0} className="group border-b border-rule">
              <summary className="flex cursor-pointer list-none items-start justify-between gap-6 py-6 font-heading text-[17px] font-bold leading-[1.35] tracking-[-0.01em] text-ink transition-colors hover:text-[color:var(--accent-text)] sm:text-[19px] [&::-webkit-details-marker]:hidden">
                <E p={`faq.items.${i}.q`}>{f.q}</E>
                <Plus size={19} weight="bold" className="mt-1 shrink-0 text-[color:var(--accent-text)] transition-transform duration-300 group-open:rotate-45" aria-hidden="true" />
              </summary>
              <p className="pb-6 text-[16.5px] leading-[1.7] text-inkSoft">
                <E p={`faq.items.${i}.a`}>{f.a}</E>
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
