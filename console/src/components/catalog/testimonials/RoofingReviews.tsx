'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingReviews — "structural / weatherproof" proof, premium pass (2026-11-09, approved
// mockup). A dark aggregate panel (6px corners) beside TWO large left-rule pull-quotes — not
// HVAC's three-card grid. Reads testimonials.items + extensions.reviewBadge; the quotes arrive
// one after another (rv-stagger). On a phone the panel stacks above the quotes.
//
// The mockup v1 aggregate panel also showed a per-source breakdown (Google/Facebook/Angi). That
// is NOT rendered here: extensions.reviewBadge has no field for a per-source split, and
// inventing one would be exactly the kind of fabricated number this programme forbids (PLAN
// D4) — only score/count/url are real, client-supplied data. reviewBadge null -> the whole
// aggregate panel is omitted and quotes run full width; quotes still render regardless.
// A quote with a link to its review links there as a whole; the panel (or, without it, the end of
// the quotes) carries the link to all of the business's reviews; each only when there is one
// (lib/ReviewCardLink.tsx, 2026-11-25).
//
// The section opens with the eyebrow (accent-bar tick) and title, as every roofing section does
// (Xander, 2026-11-26: the header must name the section with or without a rating on record). The
// panel's own "Reviews" label went with it: the heading above already says so.
//
// Colours are palette tokens: the band is a bgSoft/rule mix, the panel ink-panel-2, the label
// and rating var(--accent-2) (the editable accent2 slot that replaced the hardcoded amber),
// stars the fixed --star semantic, greys on dark on-ink-soft.
//
// Paging (Xander, 2026-12-09): up to 12 reviews, two pull quotes at a time beside the panel, every
// pair stacked in one place so the band never grows; square arrows and "1-2 of 12" under them, a
// fade between pairs (lib/ReviewPager.tsx); each reviewer has the initial avatar. The link to every
// review moved off the panel to a button beside the pager.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { reviewMeta } from '@/lib/serviceLinks';
import { ReviewDetails } from '@/lib/TownPage';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';
import { profileReviewsLink } from '@/lib/reviewLinks';
import { chunk, shownReviews } from '@/lib/sectionCaps';
import { PagedStack, PagerArrow, PagerRegion, ReviewAvatar, usePager } from '@/lib/ReviewPager';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'roofing-reviews',
  category: 'testimonials',
  label: 'Roofing / Dark aggregate + pull-quotes',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/serviceLinks', '@/lib/TownPage', '@/lib/editable', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/sectionCaps', '@/lib/ReviewPager', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Pull quotes per page (Xander, 2026-12-09): a pair, as the approved design. Up to 12 reviews. */
const PER_PAGE = 2;

export default function RoofingReviews({ content = CONTENT }: { content?: SiteContent }) {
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
  const arrow = 'h-11 w-11 rounded-[4px] border-2 border-ink text-ink hover:bg-ink hover:text-bg';
  const allReviews = (
    <ProfileReviewsLink
      extensions={extensions}
      button
      className="rounded-[4px] bg-accent px-5 py-3 text-[14px] font-bold text-accentFg hover:brightness-95"
    />
  );

  return (
    <section className="py-16 lg:py-[104px]" style={{ background: 'color-mix(in srgb, var(--bg-soft) 70%, var(--rule))' }}>
      <PagerRegion pager={pager} from={from} to={to} of={items.length} className="mx-auto max-w-[1120px] px-5 sm:px-6">
        {(testimonials.eyebrow?.trim() || testimonials.title?.trim()) && (
          <div className="mb-10 lg:mb-14">
            {testimonials.eyebrow?.trim() && (
              <div className="flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-accent">
                <span className="h-[2px] w-[22px] bg-accent" aria-hidden="true" />
                <E p="testimonials.eyebrow">{testimonials.eyebrow}</E>
              </div>
            )}
            {testimonials.title?.trim() && (
              <h2 className="mt-4 font-heading text-[clamp(32px,4.2vw,52px)] font-extrabold leading-[0.98] tracking-[-0.024em] text-ink"><Fit ch={18}>
                <E p="testimonials.title">{testimonials.title}</E>
              </Fit></h2>
            )}
          </div>
        )}
        <div className={review ? 'grid gap-10 lg:grid-cols-[minmax(0,340px)_1fr] lg:gap-16' : ''}>
          {review && (
            <div className="flex flex-col justify-center rounded-[4px_4px_6px_6px] bg-inkPanel2 p-7 text-onInk sm:p-9">
              <div>
                <div className="flex items-baseline gap-3">
                  <span className="font-heading text-[64px] font-extrabold leading-[0.9] tracking-[-0.04em] text-[color:var(--accent-2)] tabular-nums lg:text-[80px]">
                    {review.rating}
                  </span>
                  {badgeStars && (
                    <span className="text-[19px] tracking-[2px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(badgeStars.filled)}<span className="opacity-25">{'★'.repeat(badgeStars.empty)}</span></span>
                  )}
                </div>
                <div className="mt-2 text-[14px] font-semibold text-onInkSoft">Based on {review.count}+ verified reviews</div>
              </div>
            </div>
          )}

          <div className="min-w-0">
            <PagedStack
              pager={pager}
              pages={pages.map((page) => (
                <div className="flex h-full flex-col justify-center gap-10">
                  {page.map(({ t, i }, k) => (
                    <figure key={i} className={`m-0 border-l-[3px] py-1 pl-5 sm:pl-7 ${k === 0 ? 'border-accent' : 'border-rule'} ${linkedCard(t)}`}>
                      {reviewStars(t) && (
                        <div className="mb-3 text-[14px] tracking-[2px] text-[color:var(--star)]" aria-hidden="true">
                          {'★'.repeat(reviewStars(t)!)}
                        </div>
                      )}
                      <blockquote className={`font-heading font-semibold tracking-[-0.012em] text-ink ${k === 0 ? 'text-[clamp(20px,2.1vw,27px)] leading-[1.42]' : 'text-[18px] leading-[1.5]'}`}>
                        &ldquo;<E p={`testimonials.items.${i}.q`}>{t.q}</E>&rdquo;
                      </blockquote>
                      <figcaption className="mt-4 flex items-center gap-3 text-[14px] leading-[1.4] text-inkSoft">
                        <ReviewAvatar name={t.a} size={38} />
                        <span className="min-w-0">
                          <b className="font-bold text-ink"><E p={`testimonials.items.${i}.a`}>{t.a}</E></b>
                          {/* The second line only when there is one: never a dangling " · " (seen live, 2026-11-20). */}
                          {t.r?.trim() && <> · <E p={`testimonials.items.${i}.r`}>{t.r}</E></>}
                          <ReviewDetails meta={reviewMeta(t)} className="mt-1" link="text-accent" />
                        </span>
                      </figcaption>
                      <ReviewCardLink review={t} className="mt-3 text-[13.5px] text-accent" />
                    </figure>
                  ))}
                </div>
              ))}
            />
          </div>
        </div>

        {/* Square arrows and "1-2 of 12" under the quotes; the button to every review beside them. */}
        {(pager.many || profileReviewsLink(extensions)) && (
          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 lg:mt-12">
            {pager.many ? (
              <div className="flex items-center gap-3">
                <PagerArrow dir="prev" onClick={pager.prev} className={arrow} />
                <PagerArrow dir="next" onClick={pager.next} className={arrow} />
                <span className="ml-1 text-[14px] font-bold tabular-nums text-inkSoft" aria-hidden="true">
                  {from === to ? from : `${from}-${to}`} of {items.length}
                </span>
              </div>
            ) : <span />}
            {allReviews}
          </div>
        )}
      </PagerRegion>
    </section>
  );
}
