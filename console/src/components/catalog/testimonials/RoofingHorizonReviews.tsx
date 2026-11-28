'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingHorizonReviews — Roofing Horizon (canvas approved 2026-11-28). On the soft ground: the
// heading, then the rating set large beside up to three quotes, each under a short rule, with the
// reviewer's name and the review's town, source and date (ReviewDetails). A quote with a link to
// its review links there; the link to all the business's reviews sits under the rating (or after
// the quotes when there is no rating on record). Only real reviews; none, nothing drawn. Edit
// paths keep each review's index in the schema.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { reviewMeta } from '@/lib/serviceLinks';
import { ReviewDetails } from '@/lib/TownPage';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';

export const meta = {
  id: 'roofing-horizon-reviews',
  category: 'testimonials',
  label: 'Roofing / Horizon rating and quotes',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@/lib/serviceLinks', '@/lib/TownPage', '@/lib/editable', '@/lib/ReviewCardLink', '@/lib/reviewLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function RoofingHorizonReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions } = content;
  const items = testimonials.items.map((t, i) => ({ t, i })).filter(({ t }) => t.q?.trim()).slice(0, 3);
  if (!items.length) return null;
  const review = extensions.reviewBadge;
  const badgeStars = ratingStars(review?.rating);
  const cols = items.length === 1 ? '' : items.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3';

  return (
    <section className="bg-bgSoft py-16 lg:py-[120px]">
      <div className={`mx-auto grid max-w-[1280px] gap-12 px-5 sm:px-8 lg:px-12 ${review ? 'lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-[72px]' : ''}`}>
        <div>
          {testimonials.eyebrow?.trim() && (
            <p className="flex items-center gap-3 text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
              <span className="h-[2px] w-[22px] shrink-0 bg-accent" aria-hidden="true" />
              <E p="testimonials.eyebrow">{testimonials.eyebrow}</E>
            </p>
          )}
          {testimonials.title?.trim() && (
            <h2 className="mt-4 max-w-[16ch] font-heading text-[clamp(34px,3.6vw,50px)] font-extrabold leading-[0.98] tracking-[-0.015em] text-ink">
              <E p="testimonials.title">{testimonials.title}</E>
            </h2>
          )}
          {review && (
            <div className="mt-9">
              <div className="font-heading text-[88px] font-extrabold leading-[0.85] tracking-[-0.03em] text-ink tabular-nums lg:text-[120px]">{review.rating}</div>
              {badgeStars && (
                <div className="mt-3 text-[19px] tracking-[3px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(badgeStars.filled)}<span className="opacity-25" aria-hidden="true">{'★'.repeat(badgeStars.empty)}</span></div>
              )}
              <div className="mt-1.5 text-[15px] font-semibold text-inkSoft">Based on {review.count}+ verified reviews</div>
              <ProfileReviewsLink extensions={extensions} className="mt-3 text-[15px] text-[color:var(--accent-text)]" />
            </div>
          )}
        </div>

        <div className={`rv-stagger grid content-start gap-10 ${cols} ${review ? '' : 'mt-0'}`}>
          {items.map(({ t, i }) => (
            <figure key={t.a || i} className={`m-0 border-t-2 border-ink pt-6 ${linkedCard(t)}`}>
              {reviewStars(t) && (
                <div className="text-[17px] tracking-[3px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(reviewStars(t)!)}</div>
              )}
              <blockquote className="mt-3.5 text-[18px] leading-[1.55] text-ink lg:text-[19px]">
                &ldquo;<E p={`testimonials.items.${i}.q`}>{t.q}</E>&rdquo;
              </blockquote>
              <figcaption className="mt-5 text-[15px] leading-[1.45] text-inkSoft">
                <b className="font-bold text-ink"><E p={`testimonials.items.${i}.a`}>{t.a}</E></b>
                {t.r?.trim() && <> · <E p={`testimonials.items.${i}.r`}>{t.r}</E></>}
                <ReviewDetails meta={reviewMeta(t)} className="mt-1" link="text-[color:var(--accent-text)]" />
              </figcaption>
              <ReviewCardLink review={t} className="mt-3 text-[14px] text-[color:var(--accent-text)]" />
            </figure>
          ))}
        </div>
        {!review && <ProfileReviewsLink extensions={extensions} className="text-[15px] text-[color:var(--accent-text)]" wrap="-mt-4" />}
      </div>
    </section>
  );
}
