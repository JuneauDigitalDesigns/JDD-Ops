'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingHorizonReviews — Roofing Horizon (canvas approved 2026-11-28). On the soft ground: the
// heading, then the rating set large beside up to three quotes, each under a short rule, with the
// reviewer's name and the review's town, source and date (ReviewDetails). A quote with a link to
// its review links there; the link to all the business's reviews sits under the rating (or after
// the quotes when there is no rating on record). Only real reviews; none, nothing drawn. Edit
// paths keep each review's index in the schema.
//
// Paging (Xander, 2026-12-09): up to 12 reviews, three columns at a time, every set stacked in one
// place so the band never grows; arrows and a segmented line (one segment per set) under them, a
// fade between sets (lib/ReviewPager.tsx); each reviewer has the initial avatar. The link to every
// review is a button under the rating (or beside the pager when there is no rating).
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { reviewMeta } from '@/lib/serviceLinks';
import { ReviewDetails } from '@/lib/TownPage';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';
import { chunk, shownReviews } from '@/lib/sectionCaps';
import { PagedStack, PagerArrow, PagerRegion, ReviewAvatar, usePager } from '@/lib/ReviewPager';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'roofing-horizon-reviews',
  category: 'testimonials',
  label: 'Roofing / Horizon rating and quotes',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/serviceLinks', '@/lib/TownPage', '@/lib/editable', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/sectionCaps', '@/lib/ReviewPager', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Columns per page (Xander, 2026-12-09): three, as the approved design. Up to 12 reviews. */
const PER_PAGE = 3;

export default function RoofingHorizonReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions } = content;
  const items = shownReviews(testimonials.items);
  const pages = chunk(items, PER_PAGE);
  const pager = usePager(pages.length);
  if (!items.length) return null;
  const review = extensions.reviewBadge;
  const badgeStars = ratingStars(review?.rating);
  const cols = items.length === 1 ? '' : items.length === 2 ? 'md:grid-cols-2' : 'md:grid-cols-3';
  const from = pager.index * PER_PAGE + 1;
  const to = Math.min(from + PER_PAGE - 1, items.length);
  const arrow = 'h-11 w-11 rounded-[4px] border-2 border-ink text-ink hover:bg-ink hover:text-bg';

  return (
    <section className="bg-bgSoft py-16 lg:py-[120px]">
      <PagerRegion
        pager={pager}
        from={from}
        to={to}
        of={items.length}
        className={`mx-auto grid max-w-[1280px] gap-12 px-5 sm:px-8 lg:px-12 ${review ? 'lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-[72px]' : ''}`}
      >
        <div>
          {testimonials.eyebrow?.trim() && (
            <p className="flex items-center gap-3 text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
              <span className="h-[2px] w-[22px] shrink-0 bg-accent" aria-hidden="true" />
              <E p="testimonials.eyebrow">{testimonials.eyebrow}</E>
            </p>
          )}
          {testimonials.title?.trim() && (
            <h2 className="mt-4 font-heading text-[clamp(34px,3.6vw,50px)] font-extrabold leading-[0.98] tracking-[-0.015em] text-ink"><Fit ch={16}>
              <E p="testimonials.title">{testimonials.title}</E>
            </Fit></h2>
          )}
          {review && (
            <div className="mt-9">
              <div className="font-heading text-[88px] font-extrabold leading-[0.85] tracking-[-0.03em] text-ink tabular-nums lg:text-[120px]">{review.rating}</div>
              {badgeStars && (
                <div className="mt-3 text-[19px] tracking-[3px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(badgeStars.filled)}<span className="opacity-25" aria-hidden="true">{'★'.repeat(badgeStars.empty)}</span></div>
              )}
              <div className="mt-1.5 text-[15px] font-semibold text-inkSoft">Based on {review.count}+ verified reviews</div>
              <ProfileReviewsLink extensions={extensions} button className="mt-6 rounded-[4px] bg-ink px-5 py-3 text-[14.5px] font-bold text-bg hover:bg-accent hover:text-accentFg" />
            </div>
          )}
        </div>

        <div className="min-w-0">
          <PagedStack
            pager={pager}
            pages={pages.map((page) => (
              <div className={`grid content-start gap-10 ${cols}`}>
                {page.map(({ t, i }) => (
                  <figure key={i} className={`m-0 border-t-2 border-ink pt-6 ${linkedCard(t)}`}>
                    {reviewStars(t) && (
                      <div className="text-[17px] tracking-[3px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(reviewStars(t)!)}</div>
                    )}
                    <blockquote className="mt-3.5 text-[18px] leading-[1.55] text-ink lg:text-[19px]">
                      &ldquo;<E p={`testimonials.items.${i}.q`}>{t.q}</E>&rdquo;
                    </blockquote>
                    <figcaption className="mt-5 flex items-start gap-3 text-[15px] leading-[1.45] text-inkSoft">
                      <ReviewAvatar name={t.a} size={38} />
                      <span className="min-w-0">
                        <b className="font-bold text-ink"><E p={`testimonials.items.${i}.a`}>{t.a}</E></b>
                        {t.r?.trim() && <> · <E p={`testimonials.items.${i}.r`}>{t.r}</E></>}
                        <ReviewDetails meta={reviewMeta(t)} className="mt-1" link="text-[color:var(--accent-text)]" />
                      </span>
                    </figcaption>
                    <ReviewCardLink review={t} className="mt-3 text-[14px] text-[color:var(--accent-text)]" />
                  </figure>
                ))}
              </div>
            ))}
          />

          {/* Arrows and the segmented progress line (one segment per page); the line is the pager's
              state, not decoration. Without a rating, the button to every review sits here too. */}
          {(pager.many || !review) && (
            <div className="mt-12 flex flex-wrap items-center gap-x-6 gap-y-5">
              {pager.many && (
                <div className="flex min-w-[220px] flex-1 items-center gap-5">
                  <div className="flex gap-2">
                    <PagerArrow dir="prev" onClick={pager.prev} className={arrow} />
                    <PagerArrow dir="next" onClick={pager.next} className={arrow} />
                  </div>
                  <div className="flex flex-1 gap-1.5" aria-hidden="true">
                    {pages.map((_, k) => (
                      <span key={k} className={`h-[3px] flex-1 transition-colors duration-300 motion-reduce:transition-none ${k === pager.index ? 'bg-ink' : 'bg-rule'}`} />
                    ))}
                  </div>
                </div>
              )}
              {!review && <ProfileReviewsLink extensions={extensions} button className="rounded-[4px] bg-ink px-5 py-3 text-[14.5px] font-bold text-bg hover:bg-accent hover:text-accentFg" />}
            </div>
          )}
        </div>
      </PagerRegion>
    </section>
  );
}
