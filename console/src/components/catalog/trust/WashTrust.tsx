'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashTrust — the pressure washing proof strip under the hero (Xander approved the mockup
// 2026-11-18). One white row: the label (trust.label, the preset's "Why customers choose us"),
// then only what the client gave in onboarding: the review rating and count
// (extensions.reviewBadge), the credentials they picked (extensions.trustBadges) and their service
// radius (extensions.serviceRadiusMiles, "{n} miles"). Each piece hides when absent, and the whole
// strip is gone when all three are. Nothing here is ever a sample or a default.
// The stars are the badge's real rating, rounded, the rest faded (lib/reviewStars.ts).
// ─────────────────────────────────────────────────────────────────────────────
import { MapPin, SealCheck } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars } from '@/lib/reviewStars';

export const meta = {
  id: 'wash-trust',
  category: 'trust',
  label: 'Pressure Washing / Proof strip',
  consumes: ['trust.label', 'extensions.reviewBadge', 'extensions.trustBadges', 'extensions.serviceRadiusMiles'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function WashTrust({ content = CONTENT }: { content?: SiteContent }) {
  const { trust, extensions } = content;
  const review = extensions.reviewBadge;
  const stars = ratingStars(review?.rating);
  const badges = (extensions.trustBadges ?? []).filter((b) => b?.trim());
  const radius = extensions.serviceRadiusMiles?.trim();
  if (!review && !badges.length && !radius) return null;

  return (
    <section aria-label={trust.label || undefined} className="border-b border-rule bg-bg">
      <div className="mx-auto flex max-w-[1120px] flex-wrap items-center gap-x-8 gap-y-4 px-5 py-6 sm:px-6">
        {trust.label && (
          <b className="text-[12.5px] font-bold uppercase tracking-[0.12em] text-inkSoft">
            <E p="trust.label">{trust.label}</E>
          </b>
        )}
        {review && (
          <span className="flex items-center gap-2 text-[15px] font-semibold text-ink">
            {stars && (
              <span className="tracking-[2px] text-[color:var(--star)]" aria-hidden="true">
                {'★'.repeat(stars.filled)}<span className="opacity-25">{'★'.repeat(stars.empty)}</span>
              </span>
            )}
            {review.rating}
            <span className="font-medium text-inkSoft">from {review.count}+ verified reviews</span>
          </span>
        )}
        {badges.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {badges.map((b, i) => (
              <li key={b} className="flex items-center gap-1.5 rounded-full bg-bgSoft px-3 py-1.5 text-[13px] font-semibold text-ink">
                <SealCheck size={14} weight="fill" className="text-accent" aria-hidden="true" />
                <E p={`extensions.trustBadges.${i}`}>{b}</E>
              </li>
            ))}
          </ul>
        )}
        {radius && (
          <span className="flex items-center gap-1.5 text-[15px] font-semibold text-ink">
            <MapPin size={16} weight="fill" className="text-accent" aria-hidden="true" />
            <E p="extensions.serviceRadiusMiles">{radius}</E> miles
          </span>
        )}
      </div>
    </section>
  );
}
