'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailTrust — centred mobile-radius statement, premium pass (2026-11-09, approved mockup).
// Champagne eyebrow with a short bar, the radius headline, the lede, and the towns as an
// accent-dotted inline run, not chips (every other vertical's treatment).
// `extensions.serviceRadiusMiles` absent -> the radius-specific eyebrow, headline and lede drop to
// a generic coverage statement; the town run still renders (PLAN D5/D15 — we never invent a
// mileage figure the client didn't give us). Reads extensions.serviceArea.
//
// Visual upgrade (Xander, 2026-11-26, canvas "Car detailing template visual upgrade"): the
// concentric-ring watermark is gone (RULE-templates-no-forced-graphics.md), the eyebrow bar is SOLID
// accent (Q2), the heading is at the site's section size, and the phone sits under the towns.
// Below 640px the separator dots hide and the run spaces itself (the mobile alignment pass,
// 2026-11-26, kept word for word). Every colour is a palette token (bg-soft, ink, accent, rule).
// ─────────────────────────────────────────────────────────────────────────────
import { Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';

export const meta = {
  id: 'detail-trust',
  category: 'trust',
  label: 'Car Detailing / Mobile radius',
  consumes: ['extensions.serviceArea', 'extensions.serviceRadiusMiles', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function DetailTrust({ content = CONTENT }: { content?: SiteContent }) {
  const towns = content.extensions.serviceArea ?? [];
  const radius = content.extensions.serviceRadiusMiles?.trim();
  const { brand } = content;
  if (!towns.length) return null;

  return (
    <section className="border-y border-rule bg-bgSoft py-16 text-center sm:py-[112px]">
      <div className="mx-auto max-w-[820px] px-5 sm:px-6">
        <div className="flex items-center justify-center gap-2.5 text-[11.5px] font-semibold uppercase leading-none tracking-[0.26em] text-accent">
          <span className="h-[3px] w-7 shrink-0 rounded-sm bg-accent" aria-hidden="true" />
          {radius ? 'Mobile radius' : 'Service area'}
        </div>
        <h2 className="mt-[18px] text-balance font-heading text-[clamp(34px,4.4vw,56px)] font-extrabold leading-[1.02] tracking-[-0.018em] text-ink">
          {radius ? (
            <>
              We come to you, <E p="extensions.serviceRadiusMiles">{radius}</E> miles out from the studio.
            </>
          ) : (
            'Serving the whole area, studio or mobile.'
          )}
        </h2>
        <p className="mx-auto mt-4 max-w-[52ch] text-[17px] leading-[1.65] text-inkSoft">
          {radius
            ? 'Outside the ring? Call and ask.'
            : "Not on the list? Call and ask. We'll tell you straight whether we can get to you."}
        </p>
        <div className="mt-[30px] flex flex-wrap items-center justify-center gap-y-2.5 max-sm:gap-x-5">
          {towns.map((town, i) => (
            <span key={town} className="flex items-center">
              {i > 0 && <span className="mx-4 h-[5px] w-[5px] shrink-0 rounded-full bg-accent max-sm:hidden" aria-hidden="true" />}
              <span className="text-[15px] font-semibold leading-none text-inkSoft">
                <E p={`extensions.serviceArea.${i}`}>{town}</E>
              </span>
            </span>
          ))}
        </div>
        {brand.phoneHref && brand.phone && (
          <a
            href={brand.phoneHref}
            className="mt-[30px] inline-flex items-center gap-2.5 font-heading text-[24px] font-extrabold tracking-[-0.02em] text-accent transition-opacity hover:opacity-80 sm:text-[26px]"
          >
            <Phone size={20} weight="fill" aria-hidden="true" />
            <E p="brand.phone">{brand.phone}</E>
          </a>
        )}
      </div>
    </section>
  );
}
