'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacReviews — Northstar "Home — Standard" reviews, premium pass (2026-11-09, approved mockup).
// A soft band: centred steel eyebrow + heading, the aggregate (56px score + gold stars + verified
// count, only from extensions.reviewBadge), then THREE identical cards became one FEATURED quote
// (wide, 26–30px, a large steel quote mark) beside two compact cards. Same three items, same
// fields. Visual upgrade 2026-11-20 (canvas): the head is left-aligned with the
// aggregate boxed on its right; the featured card carries the accent bar and a square initial.
// Reads testimonials.{eyebrow,title,items}; returns null with no items
// and drops only the aggregate when reviewBadge is null (d5-degradation). A card with a link to its
// review links there as a whole; the aggregate (or the heading) is followed by the link to all of
// the business's reviews; each only when there is one (lib/ReviewCardLink.tsx, 2026-11-25).
// Every colour is a palette token; the stars are the fixed --star semantic.
//
// Paging (Xander, 2026-12-09): up to 12 reviews in sets of three (one featured, two compact), all
// sets stacked in one place so the band never grows; square arrows and "1 / 4" under them, a fade
// between sets (lib/ReviewPager.tsx). Each reviewer has the initial avatar. The link to every
// review is a button beside the pager.
// ─────────────────────────────────────────────────────────────────────────────
import { Star } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';
import { profileReviewsLink } from '@/lib/reviewLinks';
import { chunk, shownReviews } from '@/lib/sectionCaps';
import { PagedStack, PagerArrow, PagerRegion, ReviewAvatar, usePager } from '@/lib/ReviewPager';

/** Reviews per page: one featured, two compact (Xander, 2026-12-09). Up to 12 reviews, four pages. */
const PER_PAGE = 3;

export const meta = {
  id: 'hvac-reviews',
  category: 'testimonials',
  label: 'HVAC / Reviews',
  consumes: ['testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/sectionCaps', '@/lib/ReviewPager'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

type Item = SiteContent['testimonials']['items'][number];

function Stars({ count, size }: { count: number; size: number }) {
  return (
    <span className="flex text-[color:var(--star)]" aria-hidden="true">
      {Array.from({ length: 5 }, (_, j) => (
        <Star key={j} size={size} weight="fill" className={j < count ? '' : 'opacity-25'} />
      ))}
    </span>
  );
}

/** One review as a plain quote under a rule (2026-12-20): no card and no shadow; its own stars when it has a rating, the
 *  reviewer's initial, name and role, and the link to the review itself when there is one. */
function Quote({ t, i }: { t: Item; i: number }) {
  const stars = reviewStars(t); // its own rating, or no stars
  return (
    <figure className={`m-0 flex flex-col border-t border-ruleInk pt-5 ${linkedCard(t)}`}>
      {stars && <span className="mb-3"><Stars count={stars} size={14} /></span>}
      <blockquote className="flex-1 text-[16.5px] leading-[1.6] text-onInk">
        <E p={`testimonials.items.${i}.q`}>{t.q}</E>
      </blockquote>
      <figcaption className="mt-4 flex items-center gap-3 text-[13.5px] text-onInkSoft">
        <ReviewAvatar name={t.a} size={36} className="!rounded-[4px]" />
        <span className="min-w-0 leading-[1.35]">
          <b className="block text-onInk"><E p={`testimonials.items.${i}.a`}>{t.a}</E></b>
          {t.r && <E p={`testimonials.items.${i}.r`}>{t.r}</E>}
        </span>
      </figcaption>
      <ReviewCardLink review={t} className="mt-3 text-[13.5px] text-onInk" />
    </figure>
  );
}

export default function HvacReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions } = content;
  const items = shownReviews(testimonials.items);
  const pages = chunk(items, PER_PAGE);
  const pager = usePager(pages.length);
  if (!items.length) return null;
  const review = extensions.reviewBadge;
  // The badge's stars are its real rating, rounded, the rest faded; none without one.
  const badgeStars = ratingStars(review?.rating);
  const from = pager.index * PER_PAGE + 1;
  const to = Math.min(from + PER_PAGE - 1, items.length);
  const arrow = 'h-11 w-11 rounded-[4px] border border-ruleInk text-onInk hover:border-onInk';

  return (
    <section id="reviews" className="bg-inkPanel py-16 text-onInk lg:py-[100px]">
      <PagerRegion pager={pager} from={from} to={to} of={items.length} className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
          <h2 className="min-w-0 flex-[1_1_360px] font-heading text-[34px] font-semibold leading-[1.02] text-onInk lg:text-[50px]">
            <E p="testimonials.title">{testimonials.title}</E>
          </h2>
          {review && (
            <div className="flex flex-col items-start gap-1 lg:items-end">
              <span className="flex items-center gap-3">
                <span className="font-heading text-[48px] font-semibold leading-none text-onInk">{review.rating}</span>
                {badgeStars && <Stars count={badgeStars.filled} size={18} />}
              </span>
              <span className="text-[13.5px] font-semibold text-onInkSoft">Based on {review.count}+ verified reviews</span>
            </div>
          )}
        </div>

        <PagedStack
          pager={pager}
          className="mt-9 lg:mt-11"
          pages={pages.map((page) => (
            <div className="grid h-full gap-x-12 gap-y-10 lg:grid-cols-3">
              {page.map(({ t, i }) => <Quote key={i} t={t} i={i} />)}
            </div>
          ))}
        />

        {/* The pager (square arrows and "1 / 4") and the button to every review, each only when there is one. */}
        {(pager.many || profileReviewsLink(extensions)) && (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4">
            {pager.many ? (
              <div className="flex items-center gap-2.5">
                <PagerArrow dir="prev" onClick={pager.prev} className={arrow} />
                <span className="min-w-[52px] text-center font-heading text-[15px] font-semibold tabular-nums text-onInkSoft" aria-hidden="true">
                  {pager.index + 1} / {pager.count}
                </span>
                <PagerArrow dir="next" onClick={pager.next} className={arrow} />
              </div>
            ) : <span />}
            <ProfileReviewsLink
              extensions={extensions}
              button
              className="rounded-[4px] border-[1.5px] border-onInk px-5 py-3 text-[14.5px] text-onInk hover:bg-onInk hover:text-ink"
            />
          </div>
        )}
      </PagerRegion>
    </section>
  );
}
