'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFaq — Northstar "Home — Standard" FAQ, premium pass (2026-11-09, approved mockup).
// Visual upgrade 2026-11-20 (canvas): the head on the left (steel eyebrow, display heading) and the
// questions on the right under a heavy rule, numbered 01, 02 and on; the open question turns accent
// and its boxed "+" fills and turns to x.
// Reads faq.{eyebrow,title,items}. Native <details> (keyboard-accessible, no JS), first row open,
// as before. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Plus } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';

export const meta = {
  id: 'hvac-faq',
  category: 'faq',
  label: 'HVAC / FAQ accordion',
  consumes: ['faq.eyebrow', 'faq.title', 'faq.items'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function HvacFaq({ content = CONTENT }: { content?: SiteContent }) {
  const { faq } = content;
  const items = faq.items.filter((f) => f.q?.trim());
  if (!items.length) return null;

  return (
    <section id="faq" className="bg-bg py-16 lg:py-[104px]">
      <div className="mx-auto grid max-w-[1120px] gap-9 px-5 sm:px-6 lg:grid-cols-[minmax(0,380px)_1fr] lg:gap-[72px]">
        <div>
          {faq.eyebrow && (
            <div className="flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-2)]">
              <span className="accent-bar !h-[3px] !w-[34px]" aria-hidden="true" />
              <E p="faq.eyebrow">{faq.eyebrow}</E>
            </div>
          )}
          <h2 className="mt-4 font-heading text-[34px] font-semibold leading-[1.02] text-ink lg:text-[54px]">
            <E p="faq.title">{faq.title}</E>
          </h2>
        </div>

        <div className="border-t-2 border-ink">
          {items.map((item, i) => (
            <details key={item.q || i} open={i === 0} className="group border-b border-rule">
              <summary className="flex cursor-pointer list-none items-center gap-[18px] py-5 [&::-webkit-details-marker]:hidden">
                <span className="w-[34px] shrink-0 font-heading text-[17px] font-semibold tabular-nums text-inkSoft" aria-hidden="true">
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span className="flex-1 text-[17px] font-bold leading-[1.35] text-ink transition-colors group-open:text-accent">
                  <E p={`faq.items.${i}.q`}>{item.q}</E>
                </span>
                <span className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-[8px] border-[1.5px] border-rule text-ink transition-[transform,background-color,border-color,color] duration-300 group-open:rotate-45 group-open:border-accent group-open:bg-accent group-open:text-accentFg" aria-hidden="true">
                  <Plus size={16} weight="bold" />
                </span>
              </summary>
              <p className="max-w-[62ch] pb-[22px] pl-[52px] pr-[52px] text-[15.5px] leading-[1.7] text-inkSoft">
                <E p={`faq.items.${i}.a`}>{item.a}</E>
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
