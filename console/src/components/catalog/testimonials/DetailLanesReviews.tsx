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
//
// Paging (Xander, 2026-12-09): up to 12 reviews, three rows at a time (it was six rows, no paging),
// every set in one place so the section never grows; numbered page buttons with arrows at the right,
// a fade between sets (lib/ReviewPager.tsx). Each row's caption opens with the reviewer's initial
// avatar. The link to every review is a button on the pager's left.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';
import { profileReviewsLink } from '@/lib/reviewLinks';
import { PAGER_WORDS, chunk, shownReviews } from '@/lib/sectionCaps';
import { PagedStack, PagerArrow, PagerRegion, ReviewAvatar, usePager } from '@/lib/ReviewPager';
import { reviewMeta } from '@/lib/serviceLinks';
import { ReviewDetails } from '@/lib/TownPage';

export const meta = {
  id: 'detail-lanes-reviews',
  category: 'testimonials',
  label: 'Car Detailing Lanes / Review rows',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@/lib/editable', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/serviceLinks', '@/lib/TownPage', '@/lib/sectionCaps', '@/lib/ReviewPager', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Rows per page (Xander, 2026-12-09). Up to 12 reviews, four numbered pages. */
const PER_PAGE = 3;

export default function DetailLanesReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions } = content;
  const items = shownReviews(testimonials.items);
  const pages = chunk(items, PER_PAGE);
  const pager = usePager(pages.length);
  if (!items.length) return null;
  const review = extensions.reviewBadge;
  const badgeStars = ratingStars(review?.rating);
  const from = pager.index * PER_PAGE + 1;
  const to = Math.min(from + PER_PAGE - 1, items.length);
  const square = 'h-10 min-w-[40px] rounded-full px-1 text-[15px] font-semibold tabular-nums';
  const allReviews = 'rounded-full border border-ink px-6 py-3 text-[15px] text-ink hover:bg-ink hover:text-bg';

  return (
    <section className="bg-bg py-16 sm:py-[112px]">
      <PagerRegion pager={pager} from={from} to={to} of={items.length} className="mx-auto max-w-[1248px] px-5 sm:px-8 lg:px-12">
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
              </div>
            </div>
          )}
        </div>

        <PagedStack
          pager={pager}
          className="mt-10 sm:mt-12"
          pages={pages.map((page) => (
            <div className="border-b border-rule">
              {page.map(({ t, i: at }) => (
                <figure key={at} className={`m-0 grid gap-x-14 gap-y-4 border-t border-rule py-8 md:grid-cols-[8fr_4fr] ${linkedCard(t)}`}>
                  <blockquote className="text-[20px] leading-[1.5] tracking-[-0.005em] text-ink sm:text-[23px]">
                    <E p={`testimonials.items.${at}.q`}>{t.q}</E>
                  </blockquote>
                  <figcaption className="flex items-start gap-3.5 text-[15px] leading-[1.5] text-inkSoft">
                    <ReviewAvatar name={t.a} size={42} />
                    <span className="min-w-0">
                      {reviewStars(t) && (
                        <p className="text-[16px] tracking-[3px] text-[color:var(--accent-text)]" aria-hidden="true">{'★'.repeat(reviewStars(t)!)}</p>
                      )}
                      {t.a && <b className={`${reviewStars(t) ? 'mt-1' : ''} block font-semibold text-ink`}><E p={`testimonials.items.${at}.a`}>{t.a}</E></b>}
                      {t.r?.trim() && <span className="block"><E p={`testimonials.items.${at}.r`}>{t.r}</E></span>}
                      <ReviewDetails meta={reviewMeta(t)} className="mt-0.5" link="text-[color:var(--accent-text)]" />
                      <ReviewCardLink review={t} className="mt-3 text-[color:var(--accent-text)]" />
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          ))}
        />

        {/* The button to every review on the left; numbered pages and arrows on the right. */}
        {(pager.many || profileReviewsLink(extensions)) && (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-5">
            <ProfileReviewsLink extensions={extensions} button className={allReviews} />
            {pager.many && (
              <div className="ml-auto flex items-center gap-1">
                <PagerArrow dir="prev" onClick={pager.prev} icon="caret" className={`${square} text-ink hover:bg-bgSoft`} />
                {pages.map((_, k) => (
                  <button
                    key={k}
                    type="button"
                    aria-label={PAGER_WORDS.page(k + 1, pager.count)}
                    aria-current={k === pager.index ? 'true' : undefined}
                    onClick={() => pager.go(k)}
                    className={`${square} cursor-pointer transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)] ${
                      k === pager.index ? 'bg-ink text-bg' : 'text-inkSoft hover:bg-bgSoft hover:text-ink'
                    }`}
                  >
                    {k + 1}
                  </button>
                ))}
                <PagerArrow dir="next" onClick={pager.next} icon="caret" className={`${square} text-ink hover:bg-bgSoft`} />
              </div>
            )}
          </div>
        )}
      </PagerRegion>
    </section>
  );
}
