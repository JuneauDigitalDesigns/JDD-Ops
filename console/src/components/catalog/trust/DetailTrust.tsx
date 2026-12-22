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
//
// Own-proof restyle (Xander approved the canvas "Glass template mockup: built on the business's own
// proof", 2026-12-20): no section label, the towns joined by quiet separators instead of gold
// dots, a town with its own page links to it, and no icon beside the phone. The radius rule, the
// headings and lines, the towns and the phone are unchanged.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { AREA_WORDS, areaRefs, areaHref, isOwnTrade } from '@/lib/townLinks';
import { TravelDistance } from '@/lib/ClientFacts';

export const meta = {
  id: 'detail-trust',
  category: 'trust',
  label: 'Car Detailing / Mobile radius',
  consumes: ['extensions.serviceArea', 'extensions.serviceRadiusMiles', 'brand.phone', 'brand.phoneHref', 'areaPages'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/editable', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function DetailTrust({ content = CONTENT }: { content?: SiteContent }) {
  const towns = content.extensions.serviceArea ?? [];
  const radius = content.extensions.serviceRadiusMiles?.trim();
  // The studio and its ring are a detailer's words. Any other trade gets the plain heading and the
  // distance every template shows (2026-12-22, when the miles question went to every trade).
  const own = isOwnTrade(content, 'Car Detailing');
  const { brand } = content;
  if (!towns.length) return null;
  // A town with its own page links to it (2026-12-20); the rest stay plain.
  const pages = new Map(areaRefs(content).map((a) => [a.town.toLowerCase(), a.slug]));

  return (
    <section id="areas" className="border-y border-rule bg-bgSoft py-16 text-center sm:py-[112px]">
      <div className="mx-auto max-w-[820px] px-5 sm:px-6">
        <h2 className="text-balance font-heading text-[clamp(34px,4.4vw,56px)] font-extrabold leading-[1.02] tracking-[-0.018em] text-ink">
          {!own ? AREA_WORDS.areasWeServe : radius ? (
            <>
              We come to you, <E p="extensions.serviceRadiusMiles">{radius}</E> miles out from the studio.
            </>
          ) : (
            'Serving the whole area, studio or mobile.'
          )}
        </h2>
        {!own && <TravelDistance content={content} className="mt-4" />}
        <p className="mx-auto mt-4 max-w-[52ch] text-[17px] leading-[1.65] text-inkSoft">
          {own && radius
            ? 'Outside the ring? Call and ask.'
            : "Not on the list? Call and ask. We'll tell you straight whether we can get to you."}
        </p>
        <div className="mt-[30px] flex flex-wrap items-center justify-center gap-y-2.5 max-sm:gap-x-5">
          {towns.map((town, i) => {
            const slug = pages.get(town.trim().toLowerCase());
            const label = <E p={`extensions.serviceArea.${i}`}>{town}</E>;
            return (
              <span key={town} className="flex items-center">
                {i > 0 && <span className="mx-4 h-[5px] w-[5px] shrink-0 rounded-full bg-rule max-sm:hidden" aria-hidden="true" />}
                {slug ? (
                  <a href={areaHref(slug)} className="text-[15px] font-semibold leading-none text-ink underline-offset-4 hover:underline">{label}</a>
                ) : (
                  <span className="text-[15px] font-semibold leading-none text-inkSoft">{label}</span>
                )}
              </span>
            );
          })}
        </div>
        {brand.phoneHref && brand.phone && (
          <a
            href={brand.phoneHref}
            className="mt-[30px] inline-block font-heading text-[24px] font-extrabold tracking-[-0.02em] text-accent hover:underline sm:text-[26px]"
          >
            <E p="brand.phone">{brand.phone}</E>
          </a>
        )}
      </div>
    </section>
  );
}
