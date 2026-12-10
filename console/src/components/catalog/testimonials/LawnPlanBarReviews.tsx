'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnPlanBarReviews — Lawn Plan bar (canvas approved 2026-11-28). The rating set large in a soft
// square panel on the left, its colour running out to the left edge of the screen to break up the
// white page (Xander, 2026-11-28); beside it the heading and up to three reviews as rows split by thin
// lines, each with the reviewer's name and the review's town, source and date (ReviewDetails). A
// review with a link to its source links there; the link to all the business's reviews sits under
// the rating (or under the reviews when there is no rating on record, and then there is no panel).
// Only real reviews; none, nothing drawn. Edit paths keep each review's index in the schema.
//
// Paging (Xander, 2026-12-09): up to 12 reviews, three rows at a time, every set stacked in one
// place so the section never grows; "Previous", "Page 1 of 4" and "Next" in words under the rows, a
// fade between sets (lib/ReviewPager.tsx). Each row opens with the reviewer's initial avatar and
// name, Google-style. The link to every review is a button under the rating (or under the rows).
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { reviewMeta } from '@/lib/serviceLinks';
import { ReviewDetails } from '@/lib/TownPage';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';
import { ArrowLeft, ArrowRight } from '@phosphor-icons/react';
import { PAGER_WORDS, chunk, shownReviews } from '@/lib/sectionCaps';
import { PagedStack, PagerRegion, ReviewAvatar, usePager } from '@/lib/ReviewPager';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'lawn-planbar-reviews',
  category: 'testimonials',
  label: 'Lawn / Plan bar rating panel and reviews',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/serviceLinks', '@/lib/TownPage', '@/lib/editable', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/sectionCaps', '@/lib/ReviewPager', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Review rows per page (Xander, 2026-12-09). Up to 12 reviews, four pages. */
const PER_PAGE = 3;

export default function LawnPlanBarReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions } = content;
  const items = shownReviews(testimonials.items);
  const pages = chunk(items, PER_PAGE);
  const pager = usePager(pages.length);
  if (!items.length) return null;
  const review = extensions.reviewBadge;
  const badgeStars = ratingStars(review?.rating);
  const from = pager.index * PER_PAGE + 1;
  const to = Math.min(from + PER_PAGE - 1, items.length);
  const W = PAGER_WORDS;
  const textBtn = 'inline-flex cursor-pointer items-center gap-2 py-2 text-[15px] font-bold text-ink transition-colors hover:text-[color:var(--accent-text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)]';
  const allReviews = 'rounded-none border-2 border-ink px-5 py-3 text-[15px] font-bold text-ink hover:bg-ink hover:text-bg';
  const eyebrow = testimonials.eyebrow?.trim() ? (
    <p className={`text-[13px] font-bold uppercase tracking-[0.14em] ${review ? 'text-inkSoft' : 'text-[color:var(--accent-text)]'}`}>
      <E p="testimonials.eyebrow">{testimonials.eyebrow}</E>
    </p>
  ) : null;

  return (
    <section className="overflow-hidden border-t border-rule bg-bg">
      <PagerRegion
        pager={pager}
        from={from}
        to={to}
        of={items.length}
        className={`mx-auto grid max-w-[1280px] px-5 sm:px-8 lg:px-12 ${review ? 'lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]' : ''}`}
      >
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
            <ProfileReviewsLink extensions={extensions} button wrap="mt-6" className={allReviews} />
          </div>
        )}

        <div className={`min-w-0 py-14 lg:py-[72px] ${review ? 'lg:pl-14' : ''}`}>
          {!review && eyebrow}
          {testimonials.title?.trim() && (
            <h2 className={`${review ? '' : 'mt-4'} font-heading text-[clamp(32px,3.4vw,48px)] font-extrabold leading-[1] tracking-[-0.025em] text-ink`}><Fit ch={18}>
              <E p="testimonials.title">{testimonials.title}</E>
            </Fit></h2>
          )}
          <PagedStack
            pager={pager}
            className="mt-8"
            pages={pages.map((page) => (
              <div className="border-t border-rule">
                {page.map(({ t, i }) => (
                  <figure key={i} className={`m-0 border-b border-rule py-7 ${linkedCard(t)}`}>
                    <figcaption className="flex items-center gap-3 text-[15px] leading-[1.45] text-inkSoft">
                      <ReviewAvatar name={t.a} size={40} />
                      <span className="min-w-0">
                        <b className="font-bold text-ink"><E p={`testimonials.items.${i}.a`}>{t.a}</E></b>
                        {t.r?.trim() && <> · <E p={`testimonials.items.${i}.r`}>{t.r}</E></>}
                        <ReviewDetails meta={reviewMeta(t)} className="mt-0.5" link="text-[color:var(--accent-text)]" />
                      </span>
                    </figcaption>
                    {reviewStars(t) && (
                      <div className="mt-4 text-[17px] tracking-[3px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(reviewStars(t)!)}</div>
                    )}
                    <blockquote className={`${reviewStars(t) ? 'mt-2' : 'mt-4'} text-[19px] leading-[1.5] tracking-[-0.005em] text-ink lg:text-[21px]`}>
                      &ldquo;<E p={`testimonials.items.${i}.q`}>{t.q}</E>&rdquo;
                    </blockquote>
                    <ReviewCardLink review={t} className="mt-3 text-[14px] text-[color:var(--accent-text)]" />
                  </figure>
                ))}
              </div>
            ))}
          />
          {/* "Previous" / "Page 1 of 4" / "Next" in words; without a rating panel, the button to every review. */}
          {pager.many && (
            <div className="mt-6 flex items-center justify-between gap-4">
              <button type="button" aria-label={W.previous} onClick={pager.prev} className={textBtn}>
                <ArrowLeft size={16} weight="bold" aria-hidden="true" />
                {W.previousShort}
              </button>
              <span className="text-[14px] font-semibold tabular-nums text-inkSoft" aria-hidden="true">{W.page(pager.index + 1, pager.count)}</span>
              <button type="button" aria-label={W.next} onClick={pager.next} className={textBtn}>
                {W.nextShort}
                <ArrowRight size={16} weight="bold" aria-hidden="true" />
              </button>
            </div>
          )}
          {!review && <ProfileReviewsLink extensions={extensions} button wrap="mt-8" className={allReviews} />}
        </div>
      </PagerRegion>
    </section>
  );
}
