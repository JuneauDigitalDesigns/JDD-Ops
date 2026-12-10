'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailReviews — two large quotes on dark with a centred aggregate, premium pass (2026-11-09,
// approved mockup). Champagne eyebrow with a short gold bar, then ONE big gold numeral + stars +
// count line centred above a 2-up grid of glass quote cards (one column on a phone); a card lifts
// and its border turns the accent on hover. The stars stay the accent: gold IS this template's
// accent, by design. reviewBadge null -> aggregate omitted, quote cards still render (D5).
// Avatar photo when the client gave one for that review, else the initial avatar. A card with a link to its
// review links there as a whole, and the aggregate (or the eyebrow) is followed by the link to all
// of the business's reviews, each only when there is one (lib/ReviewCardLink.tsx, 2026-11-25).
// The section title sits under the eyebrow, above the aggregate (Xander, 2026-11-26: the header
// must name the section with or without a rating on record).
//
// Every colour is a palette token: glass is ink at 4% / 9%, the quote is ink, the count line is
// ink-soft pulled toward bg, the initial's gold is the accent pulled toward black.
//
// Paging (Xander, 2026-12-09): up to 12 reviews, two glass cards at a time, every pair in one place
// so the section never grows; large round arrows either side of the cards on a desktop (under them
// on a phone), a fade between pairs (lib/ReviewPager.tsx). The link to every review is a button
// under the cards.
// ─────────────────────────────────────────────────────────────────────────────
import { Star } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { CoverImage } from '@/lib/CoverImage';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';
import { chunk, shownReviews } from '@/lib/sectionCaps';
import { PagedStack, PagerArrow, PagerRegion, ReviewAvatar, usePager } from '@/lib/ReviewPager';
import { reviewMeta } from '@/lib/serviceLinks';
import { ReviewDetails } from '@/lib/TownPage';

export const meta = {
  id: 'detail-reviews',
  category: 'testimonials',
  label: 'Car Detailing / Two large quotes',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles', 'images.testimonials.avatars'],
  sharedDeps: ['@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/serviceLinks', '@/lib/TownPage', '@/lib/sectionCaps', '@/lib/ReviewPager'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

// Visual upgrade (Xander, 2026-11-26): the eyebrow bar is SOLID accent and the initial disc a flat
// accent tint (Q2: no fading gold, every colour from the palette); under each name the review's town,
// source and date (lib/TownPage.tsx ReviewDetails), each only when given. Edit paths use the
// ORIGINAL testimonials.items index.

/** Glass cards per page (Xander, 2026-12-09): a pair, as the approved design. Up to 12 reviews. */
const PER_PAGE = 2;

export default function DetailReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions, images } = content;
  const items = shownReviews(testimonials.items);
  const pages = chunk(items, PER_PAGE);
  const pager = usePager(pages.length);
  if (!items.length) return null;
  const review = extensions.reviewBadge;
  // The badge's stars are its real rating, rounded, the rest faded; none without one.
  const badgeStars = ratingStars(review?.rating);
  // A reviewer's own photo is the one the client gave for THAT review (by its items index).
  const avatars = images.testimonials?.avatars ?? [];
  const photoAt = (i: number) => (typeof avatars[i] === 'string' && avatars[i].trim() ? avatars[i] : undefined);
  const from = pager.index * PER_PAGE + 1;
  const to = Math.min(from + PER_PAGE - 1, items.length);
  const arrow =
    'h-12 w-12 rounded-full border border-[color:color-mix(in_srgb,var(--ink)_14%,transparent)] text-ink hover:border-accent hover:text-accent lg:h-14 lg:w-14';

  return (
    <section className="bg-bg py-16 sm:py-[112px]">
      <PagerRegion pager={pager} from={from} to={to} of={items.length} className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="mx-auto max-w-[660px] text-center">
          {testimonials.eyebrow && (
            <div className="flex items-center justify-center gap-2.5 text-[11.5px] font-semibold uppercase leading-none tracking-[0.26em] text-accent">
              <span className="h-[3px] w-7 shrink-0 rounded-sm bg-accent" aria-hidden="true" />
              <E p="testimonials.eyebrow">{testimonials.eyebrow}</E>
            </div>
          )}
          {testimonials.title?.trim() && (
            <h2 className="mt-[18px] text-balance font-heading text-[clamp(34px,4.4vw,56px)] font-extrabold leading-[1.02] tracking-[-0.018em] text-ink">
              <E p="testimonials.title">{testimonials.title}</E>
            </h2>
          )}
          {review && (
            <>
              <div className="mt-6 font-heading text-[60px] font-extrabold leading-none tracking-[-0.016em] text-accent sm:text-[72px]">
                {review.rating}
              </div>
              {badgeStars && (
                <div className="mt-1.5 text-[19px] tracking-[4px] text-accent" aria-hidden="true">{'★'.repeat(badgeStars.filled)}<span className="opacity-25">{'★'.repeat(badgeStars.empty)}</span></div>
)}
              <div
                className="mt-3 text-[12px] font-bold uppercase leading-none tracking-[0.18em]"
                style={{ color: 'color-mix(in srgb, var(--ink-soft) 70%, var(--bg))' }}
              >
                {review.count}+ verified reviews
              </div>
            </>
          )}
        </div>

        {/* Large round arrows either side of the cards on a desktop; under them on a phone. */}
        <div className={`mt-10 grid items-center gap-5 sm:mt-12 ${pager.many ? 'lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:gap-7' : ''}`}>
          {pager.many && <PagerArrow dir="prev" onClick={pager.prev} size={20} className={`max-lg:hidden ${arrow}`} />}
          <PagedStack
            pager={pager}
            pages={pages.map((page) => (
              <div className="grid h-full gap-4 md:grid-cols-2 md:gap-5">
                {page.map(({ t, i: at }) => (
                  <figure
                    key={at}
                    className={`flex flex-col rounded-[12px] border border-[color:color-mix(in_srgb,var(--ink)_9%,transparent)] bg-[color:color-mix(in_srgb,var(--ink)_4%,transparent)] p-6 transition-[border-color,background-color,transform] duration-300 hover:-translate-y-[3px] hover:border-[color:color-mix(in_srgb,var(--accent)_45%,transparent)] hover:bg-[color:color-mix(in_srgb,var(--ink)_6%,transparent)] sm:p-7 ${linkedCard(t)}`}
                  >
                    {reviewStars(t) && (
                      <div className="mb-4 flex gap-0.5 text-accent" aria-hidden="true">
                        {Array.from({ length: reviewStars(t)! }, (_, j) => (
                          <Star key={j} size={15} weight="fill" />
                        ))}
                      </div>
                    )}
                    <blockquote className="flex-1 font-heading text-[18px] font-medium leading-[1.55] tracking-[-0.012em] text-ink sm:text-[19px]">
                      <E p={`testimonials.items.${at}.q`}>{t.q}</E>
                    </blockquote>
                    <figcaption className="mt-6 flex items-center gap-[13px] border-t border-[color:color-mix(in_srgb,var(--ink)_9%,transparent)] pt-5">
                      {photoAt(at) ? (
                        <span className="relative h-11 w-11 shrink-0 rounded-full isolate overflow-hidden">
                          <CoverImage url={photoAt(at)!} alt="" sizes="96px" />
                        </span>
                      ) : (
                        <ReviewAvatar name={t.a} size={44} />
                      )}
                      <span className="min-w-0 text-[13px] leading-[1.45] text-inkSoft">
                        {t.a && <b className="block text-[15px] font-semibold leading-[1.25] text-ink"><E p={`testimonials.items.${at}.a`}>{t.a}</E></b>}
                        {t.r?.trim() && <span className="block"><E p={`testimonials.items.${at}.r`}>{t.r}</E></span>}
                        <ReviewDetails meta={reviewMeta(t)} className={t.a || t.r?.trim() ? 'mt-0.5' : ''} link="text-accent" />
                      </span>
                    </figcaption>
                    <ReviewCardLink review={t} className="mt-4 text-[13px] text-accent" />
                  </figure>
                ))}
              </div>
            ))}
          />
          {pager.many && <PagerArrow dir="next" onClick={pager.next} size={20} className={`max-lg:hidden ${arrow}`} />}
        </div>
        {pager.many && (
          <div className="mt-6 flex items-center justify-center gap-4 lg:hidden">
            <PagerArrow dir="prev" onClick={pager.prev} size={20} className={arrow} />
            <PagerArrow dir="next" onClick={pager.next} size={20} className={arrow} />
          </div>
        )}
        <ProfileReviewsLink
          extensions={extensions}
          button
          wrap="mt-9 flex justify-center"
          className="rounded-[10px] border border-[color:color-mix(in_srgb,var(--accent)_55%,transparent)] px-6 py-3 text-[13px] uppercase tracking-[0.12em] text-accent hover:bg-[color:color-mix(in_srgb,var(--accent)_12%,transparent)]"
        />
      </PagerRegion>
    </section>
  );
}
