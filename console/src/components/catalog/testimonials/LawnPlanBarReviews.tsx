'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnPlanBarReviews — Lawn Plan bar (canvas approved 2026-11-28). The rating set large in a soft
// square panel on the left, its colour running out to the left edge of the screen to break up the
// white page (Xander, 2026-11-28); beside it the heading and up to three reviews as rows split by thin
// lines, each with the reviewer's name and the review's town, source and date (ReviewDetails). A
// review with a link to its source links there; the link to all the business's reviews sits under
// the rating (or under the reviews when there is no rating on record, and then there is no panel).
// Only real reviews; none, nothing drawn. Edit paths keep each review's index in the schema.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { reviewMeta } from '@/lib/serviceLinks';
import { ReviewDetails } from '@/lib/TownPage';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';

export const meta = {
  id: 'lawn-planbar-reviews',
  category: 'testimonials',
  label: 'Lawn / Plan bar rating panel and reviews',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@/lib/serviceLinks', '@/lib/TownPage', '@/lib/editable', '@/lib/ReviewCardLink', '@/lib/reviewLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function LawnPlanBarReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions } = content;
  const items = testimonials.items.map((t, i) => ({ t, i })).filter(({ t }) => t.q?.trim()).slice(0, 3);
  if (!items.length) return null;
  const review = extensions.reviewBadge;
  const badgeStars = ratingStars(review?.rating);
  const eyebrow = testimonials.eyebrow?.trim() ? (
    <p className={`text-[13px] font-bold uppercase tracking-[0.14em] ${review ? 'text-inkSoft' : 'text-[color:var(--accent-text)]'}`}>
      <E p="testimonials.eyebrow">{testimonials.eyebrow}</E>
    </p>
  ) : null;

  return (
    <section className="overflow-hidden border-t border-rule bg-bg">
      <div className={`mx-auto grid max-w-[1280px] px-5 sm:px-8 lg:px-12 ${review ? 'lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]' : ''}`}>
        {review && (
          // The soft panel: its colour reaches the screen's left edge (and both edges on a phone),
          // while the rating stays on the page's own column.
          <div
            data-planbar-panel=""
            className="relative isolate min-w-0 py-14 before:absolute before:inset-y-0 before:left-[-100vw] before:right-0 before:-z-10 before:bg-bgSoft before:content-[''] max-lg:before:right-[-100vw] lg:py-[72px] lg:pr-14"
          >
            {eyebrow}
            <div className="mt-6 font-heading text-[96px] font-extrabold leading-[0.85] tracking-[-0.04em] text-ink tabular-nums lg:text-[136px]">{review.rating}</div>
            {badgeStars && (
              <div className="mt-3 text-[21px] tracking-[3px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(badgeStars.filled)}<span className="opacity-25" aria-hidden="true">{'★'.repeat(badgeStars.empty)}</span></div>
            )}
            <div className="mt-1.5 text-[15px] font-semibold text-inkSoft">Based on {review.count}+ verified reviews</div>
            <ProfileReviewsLink extensions={extensions} className="mt-3 text-[15px] text-ink" />
          </div>
        )}

        <div className={`min-w-0 py-14 lg:py-[72px] ${review ? 'lg:pl-14' : ''}`}>
          {!review && eyebrow}
          {testimonials.title?.trim() && (
            <h2 className={`${review ? '' : 'mt-4'} max-w-[18ch] font-heading text-[clamp(32px,3.4vw,48px)] font-extrabold leading-[1] tracking-[-0.025em] text-ink`}>
              <E p="testimonials.title">{testimonials.title}</E>
            </h2>
          )}
          <div className="rv-stagger mt-8 border-t border-rule">
            {items.map(({ t, i }) => (
              <figure key={t.a || i} className={`m-0 border-b border-rule py-7 ${linkedCard(t)}`}>
                {reviewStars(t) && (
                  <div className="text-[17px] tracking-[3px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(reviewStars(t)!)}</div>
                )}
                <blockquote className="mt-3 text-[19px] leading-[1.5] tracking-[-0.005em] text-ink lg:text-[21px]">
                  &ldquo;<E p={`testimonials.items.${i}.q`}>{t.q}</E>&rdquo;
                </blockquote>
                <figcaption className="mt-4 text-[15px] leading-[1.45] text-inkSoft">
                  <b className="font-bold text-ink"><E p={`testimonials.items.${i}.a`}>{t.a}</E></b>
                  {t.r?.trim() && <> · <E p={`testimonials.items.${i}.r`}>{t.r}</E></>}
                  <ReviewDetails meta={reviewMeta(t)} className="mt-1" link="text-[color:var(--accent-text)]" />
                </figcaption>
                <ReviewCardLink review={t} className="mt-3 text-[14px] text-[color:var(--accent-text)]" />
              </figure>
            ))}
          </div>
          {!review && <ProfileReviewsLink extensions={extensions} className="text-[15px] text-[color:var(--accent-text)]" wrap="mt-6" />}
        </div>
      </div>
    </section>
  );
}
