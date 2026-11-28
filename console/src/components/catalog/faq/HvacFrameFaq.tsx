'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFrameFaq — the HVAC Full frame questions (Xander approved the canvas "HVAC Full frame template
// mockup" on 2026-11-28): the eyebrow, heading and line, then the client's questions as ruled rows
// that open in place, the first one open. In the left of a wide desktop, beside the form rail, whose
// panel shows the phone, large, while this is in view. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Plus } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';

export const meta = {
  id: 'hvac-frame-faq',
  category: 'faq',
  label: 'HVAC Full frame / FAQ',
  consumes: ['faq.eyebrow', 'faq.title', 'faq.sub', 'faq.items'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function HvacFrameFaq({ content = CONTENT }: { content?: SiteContent }) {
  const { faq } = content;
  const items = faq.items.map((f, i) => ({ f, i })).filter(({ f }) => f.q?.trim());
  if (!items.length) return null;

  return (
    <section id="faq" data-frame-panel="faq" className="bg-bg py-16 lg:py-[104px]">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-6 xl:px-12">
        <div className="xl:pr-[420px]">
          {faq.eyebrow && <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-accent"><E p="faq.eyebrow">{faq.eyebrow}</E></p>}
          <h2 className="mt-3.5 font-heading text-[clamp(30px,3vw,44px)] font-bold leading-[1.05] tracking-[-0.025em] text-ink"><E p="faq.title">{faq.title}</E></h2>
          {faq.sub?.trim() && <p className="mt-3.5 max-w-[48ch] text-[16.5px] leading-[1.6] text-inkSoft"><E p="faq.sub">{faq.sub}</E></p>}
          <div className="mt-8 border-t border-rule">
            {items.map(({ f, i }, k) => (
              <details key={f.q || i} open={k === 0} className="group border-b border-rule">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-[18px] font-semibold leading-[1.35] text-ink transition-colors group-open:text-accent [&::-webkit-details-marker]:hidden">
                  <E p={`faq.items.${i}.q`}>{f.q}</E>
                  <Plus size={18} weight="bold" className="shrink-0 text-accent transition-transform duration-300 group-open:rotate-45" aria-hidden="true" />
                </summary>
                <p className="max-w-[64ch] pb-6 text-[16px] leading-[1.7] text-inkSoft"><E p={`faq.items.${i}.a`}>{f.a}</E></p>
              </details>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
