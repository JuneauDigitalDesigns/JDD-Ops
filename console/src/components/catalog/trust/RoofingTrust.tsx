'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingTrust — "structural / weatherproof" coverage section, premium pass (2026-11-09,
// approved mockup). A 4-column RULED town index (not HVAC's chip wrap; 2 columns on a phone)
// with the two-column head (eyebrow with the accent-bar
// tick + heading / lede). A town turns accent on hover. Reads extensions.serviceArea; empty ->
// section omitted (same as HvacServiceArea). Copy here is fixed, not schema.
//
// Visual upgrade (2026-11-21, canvas): the pitched-roof watermark is gone (no forced graphics), the
// phone sits under "Outside the list? Call and ask.", and the index hangs from a heavy rule.
//
// Colours are palette tokens: the band is bgSoft, the square bullets and the phone accent.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';

export const meta = {
  id: 'roofing-trust',
  category: 'trust',
  label: 'Roofing / Coverage index',
  consumes: ['extensions.serviceArea', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function RoofingTrust({ content = CONTENT }: { content?: SiteContent }) {
  const towns = content.extensions.serviceArea ?? [];
  if (!towns.length) return null;
  const { brand } = content;

  return (
    <section className="bg-bgSoft py-16 lg:py-[100px]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-2 lg:items-end lg:gap-12">
          <div>
            <div className="flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-accent">
              <span className="h-[2px] w-[22px] bg-accent" aria-hidden="true" />
              Coverage
            </div>
            <h2 className="mt-4 font-heading text-[clamp(34px,4.6vw,58px)] font-extrabold leading-[0.98] tracking-[-0.024em] text-ink">
              Where our crews work.
            </h2>
          </div>
          <div className="lg:justify-self-end">
            <p className="text-[17px] leading-[1.65] text-inkSoft">Outside the list? Call and ask.</p>
            {brand.phoneHref && (
              <a href={brand.phoneHref} className="mt-1.5 inline-block font-heading text-[26px] font-extrabold tracking-[-0.02em] text-accent lg:text-[28px]">
                <E p="brand.phone">{brand.phone}</E>
              </a>
            )}
          </div>
        </div>

        <div className="mt-11 grid grid-cols-2 gap-x-5 border-t-2 border-ink md:grid-cols-4 md:gap-x-8">
          {towns.map((town, i) => (
            <span
              key={town}
              className="flex min-w-0 items-center gap-3 border-b border-rule py-4 text-[15.5px] font-bold leading-[1.2] text-ink transition-colors duration-200 hover:text-accent md:text-[16px]"
            >
              <span className="h-[7px] w-[7px] shrink-0 bg-accent" aria-hidden="true" />
              <E p={`extensions.serviceArea.${i}`}>{town}</E>
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
