'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailLanesReviews — the Car detailing Lanes reviews (Xander approved the canvas "Car detailing
// Lanes template mockup" on 2026-11-28): the eyebrow and title on the left, the rating set very large
// on the right with its stars, "{count}+ verified reviews" and the link to every review; then one
// review per full-width row, split by hairlines: the words large on the left, and on the right the
// stars, the name, the town, source and date (lib/TownPage.tsx ReviewDetails) and the link to the
// review (lib/ReviewCardLink.tsx), each only when there is one.
//
// Real reviews only (testimonials.items, never a sample); hidden when there are none. No rating on
// record: no figure, the link to all reviews sits under the title. Edit paths keep the ORIGINAL
// testimonials.items index. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';
import { reviewMeta } from '@/lib/serviceLinks';
import { ReviewDetails } from '@/lib/TownPage';

export const meta = {
  id: 'detail-lanes-reviews',
  category: 'testimonials',
  label: 'Car Detailing Lanes / Review rows',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@/lib/editable', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/serviceLinks', '@/lib/TownPage'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** At most this many rows; the link to all of the business's reviews carries the rest. */
const MAX_ROWS = 6;

export default function DetailLanesReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions } = content;
  const items = testimonials.items.map((t, i) => ({ t, i })).filter(({ t }) => t.q?.trim()).slice(0, MAX_ROWS);
  if (!items.length) return null;
  const review = extensions.reviewBadge;
  const badgeStars = ratingStars(review?.rating);

  return (
    <section className="bg-bg py-16 sm:py-[112px]">
      <div className="mx-auto max-w-[1248px] px-5 sm:px-8 lg:px-12">
        <div className="grid items-end gap-8 lg:grid-cols-[7fr_5fr] lg:gap-16">
          <div>
            {testimonials.eyebrow && (
              <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
                <E p="testimonials.eyebrow">{testimonials.eyebrow}</E>
              </p>
            )}
            {testimonials.title?.trim() && (
              <h2 className="mt-4 text-balance font-heading text-[clamp(32px,3.2vw,46px)] font-bold leading-[1.06] tracking-[-0.03em] text-ink">
                <E p="testimonials.title">{testimonials.title}</E>
              </h2>
            )}
            {!review && <ProfileReviewsLink extensions={extensions} className="mt-4 text-[15px] text-[color:var(--accent-text)]" />}
          </div>
          {review && (
            <div className="flex items-end gap-6">
              <p className="font-heading text-[88px] font-bold leading-[0.82] tracking-[-0.04em] text-ink sm:text-[120px]">{review.rating}</p>
              <div className="pb-1 text-[15px]">
                {badgeStars && (
                  <p className="text-[18px] tracking-[3px] text-[color:var(--accent-text)]" aria-hidden="true">
                    {'★'.repeat(badgeStars.filled)}<span className="opacity-25">{'★'.repeat(badgeStars.empty)}</span>
                  </p>
                )}
                <p className="mt-1 text-inkSoft">{review.count}+ verified reviews</p>
                <ProfileReviewsLink extensions={extensions} className="mt-1.5 text-[color:var(--accent-text)]" />
              </div>
            </div>
          )}
        </div>

        <div className="mt-10 border-b border-rule sm:mt-12">
          {items.map(({ t, i: at }) => (
            <figure key={at} className={`m-0 grid gap-x-14 gap-y-4 border-t border-rule py-8 md:grid-cols-[8fr_4fr] ${linkedCard(t)}`}>
              <blockquote className="text-[20px] leading-[1.5] tracking-[-0.005em] text-ink sm:text-[23px]">
                <E p={`testimonials.items.${at}.q`}>{t.q}</E>
              </blockquote>
              <figcaption className="text-[15px] leading-[1.5] text-inkSoft">
                {reviewStars(t) && (
                  <p className="text-[16px] tracking-[3px] text-[color:var(--accent-text)]" aria-hidden="true">{'★'.repeat(reviewStars(t)!)}</p>
                )}
                {t.a && <b className="mt-2 block font-semibold text-ink"><E p={`testimonials.items.${at}.a`}>{t.a}</E></b>}
                {t.r?.trim() && <span className="block"><E p={`testimonials.items.${at}.r`}>{t.r}</E></span>}
                <ReviewDetails meta={reviewMeta(t)} className="mt-0.5" link="text-[color:var(--accent-text)]" />
                <ReviewCardLink review={t} className="mt-3 text-[color:var(--accent-text)]" />
              </figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}
