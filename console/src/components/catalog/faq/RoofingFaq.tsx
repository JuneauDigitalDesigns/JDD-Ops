'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingFaq — "structural / weatherproof" FAQ, premium pass (2026-11-09, approved mockup).
// TWO-COLUMN hairline rows, no cards (one column on a phone), first item open, under a heavy rule
// and a larger heading since the 2026-11-21 visual upgrade. The eyebrow takes the clay tick; an open question turns accent and its plus rotates to a cross. Native
// <details> (keyboard-accessible, no JS). Reads faq.{eyebrow,title,items}. Colours are palette
// tokens (ink, ink-soft, rule, accent).
// ─────────────────────────────────────────────────────────────────────────────
import { Plus } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'roofing-faq',
  category: 'faq',
  label: 'Roofing / Two-column hairline FAQ',
  consumes: ['faq.eyebrow', 'faq.title', 'faq.items'],
  sharedDeps: ['@/lib/fitHeading', '@phosphor-icons/react', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function RoofingFaq({ content = CONTENT }: { content?: SiteContent }) {
  const { faq } = content;
  const items = faq.items.filter((f) => f.q?.trim());
  if (!items.length) return null;

  return (
    <section className="bg-bg py-16 lg:py-[112px]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="max-w-[52ch]">
          {faq.eyebrow && (
            <div className="flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-accent">
              <span className="h-[2px] w-[22px] bg-accent" aria-hidden="true" />
              <E p="faq.eyebrow">{faq.eyebrow}</E>
            </div>
          )}
          <h2 className="mt-4 font-heading text-[clamp(34px,4.6vw,58px)] font-extrabold leading-[0.98] tracking-[-0.024em] text-ink"><Fit ch={14}>
            <E p="faq.title">{faq.title}</E>
          </Fit></h2>
        </div>

        <div className="mt-11 grid gap-x-14 border-t-2 border-ink md:grid-cols-2">
          {items.map((item, i) => (
            <details key={item.q || i} open={i === 0} className="group border-b border-rule">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-[22px] text-[17px] font-bold leading-[1.3] tracking-[-0.01em] text-ink transition-colors hover:text-accent group-open:text-accent [&::-webkit-details-marker]:hidden">
                <E p={`faq.items.${i}.q`}>{item.q}</E>
                <Plus size={17} weight="bold" className="shrink-0 text-accent transition-transform duration-300 group-open:rotate-45" aria-hidden="true" />
              </summary>
              <p className="max-w-[50ch] pb-6 text-[15.5px] leading-[1.7] text-inkSoft">
                <E p={`faq.items.${i}.a`}>{item.a}</E>
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
