'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashFaq — pressure washing FAQ (Xander approved the mockup 2026-11-18): the clean line, the
// eyebrow, heading and sub (faq.sub) over a hairline list of native <details> (keyboard-accessible,
// no JS), first row open; the open question turns accent and its "+" rotates to a cross.
// Reads faq.{eyebrow,title,sub,items}; returns null with no questions. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Plus } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';

export const meta = {
  id: 'wash-faq',
  category: 'faq',
  label: 'Pressure Washing / FAQ',
  consumes: ['faq.eyebrow', 'faq.title', 'faq.sub', 'faq.items'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function WashFaq({ content = CONTENT }: { content?: SiteContent }) {
  const { faq } = content;
  const items = faq.items.map((f, i) => ({ f, i })).filter(({ f }) => f.q?.trim());
  if (!items.length) return null;

  return (
    <section id="faq" className="border-t border-rule bg-bg py-16 lg:py-24">
      <div className="mx-auto grid max-w-[1120px] gap-9 px-5 sm:px-6 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
        <div>
          <span className="block h-1 w-11 bg-[color:var(--accent-2)] [transform:skewX(-24deg)]" aria-hidden="true" />
          {faq.eyebrow && (
            <p className="mt-4 text-[13px] font-bold uppercase tracking-[0.14em] text-accent">
              <E p="faq.eyebrow">{faq.eyebrow}</E>
            </p>
          )}
          <h2 className="mt-3 font-heading text-[30px] font-bold leading-[1.05] tracking-[-0.02em] text-ink lg:text-[38px]">
            <E p="faq.title">{faq.title}</E>
          </h2>
          {faq.sub?.trim() && (
            <p className="mt-3.5 max-w-[40ch] text-[16.5px] leading-[1.6] text-inkSoft">
              <E p="faq.sub">{faq.sub}</E>
            </p>
          )}
        </div>

        <div className="border-t border-rule">
          {items.map(({ f, i }, k) => (
            <details key={f.q || i} open={k === 0} className="group border-b border-rule">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-1 py-[20px] text-[16.5px] font-semibold leading-[1.35] text-ink transition-colors group-open:text-accent [&::-webkit-details-marker]:hidden">
                <E p={`faq.items.${i}.q`}>{f.q}</E>
                <Plus size={18} weight="bold" className="shrink-0 text-accent transition-transform duration-300 group-open:rotate-45" aria-hidden="true" />
              </summary>
              <p className="max-w-[62ch] px-1 pb-[24px] text-[15.5px] leading-[1.72] text-inkSoft">
                <E p={`faq.items.${i}.a`}>{f.a}</E>
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
