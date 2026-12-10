'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnReviews — "seasonal / organic / airy" proof, premium pass (2026-11-09, approved mockup).
// Centred accent eyebrow + heading, the rating PILL (score + gold stars + verified count, only
// from extensions.reviewBadge), then one FEATURED quote (wide, 20–26px, a large green quote mark)
// beside two compact cards. PHOTO avatars (images.testimonials.avatars, the photo the client gave
// for that review; the initial avatar when there is none). Reads
// testimonials.{eyebrow,title,items} + extensions.reviewBadge; returns null with no items and
// drops only the pill when reviewBadge is null.
//
// Visual upgrade (Xander, 2026-11-21, canvas "Lawn care template visual upgrade"): the quote mark
// sits in the featured card's flow, the initial disc is a flat green tint (it was the --accent-bar
// gradient), and under each name the review's town, source and date (lib/TownPage.tsx
// ReviewDetails), each only when given. Edit paths use the ORIGINAL testimonials.items index.
// A card with a link to its review links there as a whole; the pill (or the heading) is followed by
// the link to all of the business's reviews; each only when there is one (lib/ReviewCardLink.tsx).
// Every colour is a palette token; the stars are the fixed --star semantic. Fixed design, no skin.
//
// Paging (Xander, 2026-12-09): up to 12 reviews in sets of three, every set stacked in one place so
// the section never grows; round arrows with a dot per set, centred under them, a fade between sets
// (lib/ReviewPager.tsx). The initial avatar is Google-style (colour steady per name). The link to
// every review is a button under the pager.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { CoverImage } from '@/lib/CoverImage';
import { reviewMeta } from '@/lib/serviceLinks';
import { ReviewDetails } from '@/lib/TownPage';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';
import { chunk, shownReviews } from '@/lib/sectionCaps';
import { PagedStack, PagerArrow, PagerRegion, ReviewAvatar, usePager } from '@/lib/ReviewPager';

export const meta = {
  id: 'lawn-reviews',
  category: 'testimonials',
  label: 'Lawn / Hairline reviews',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles', 'images.testimonials.avatars'],
  sharedDeps: ['@/lib/CoverImage', '@/lib/editable', '@/lib/serviceLinks', '@/lib/TownPage', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/sectionCaps', '@/lib/ReviewPager', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

type Item = SiteContent['testimonials']['items'][number];

/** One review; `i` is its ORIGINAL testimonials.items index, so an edit reaches the right one. */
function Quote({ t, i, avatar, featured }: { t: Item; i: number; avatar: string | undefined; featured: boolean }) {
  const stars = reviewStars(t); // its own rating, or no stars row
  const r = t.r?.trim();
  const size = featured ? 'h-[52px] w-[52px] text-[21px]' : 'h-11 w-11 text-[18px]';
  return (
    <figure
      className={`shadow-brand-1 m-0 flex flex-col rounded-[22px] border border-rule bg-bg transition-[border-color,box-shadow] duration-300 hover:border-[color:color-mix(in_srgb,var(--accent)_35%,var(--rule))] hover:shadow-brand-2 ${
        featured ? 'justify-center p-7 lg:p-11' : 'p-6 lg:p-7'
      } ${linkedCard(t)}`}
    >
      {featured && (
        <span
          className="block font-heading text-[96px] font-black leading-[0.6]"
          style={{ color: 'color-mix(in srgb, var(--accent) 14%, var(--bg))' }}
          aria-hidden="true"
        >
          &ldquo;
        </span>
      )}
      {stars && (
        <div className={`text-[15px] tracking-[2px] text-[color:var(--star)] ${featured ? 'mt-3' : ''}`} aria-hidden="true">
          {'★'.repeat(stars)}
        </div>
      )}
      <blockquote
        className={`m-0 text-ink ${
          featured
            ? 'mt-3 text-[clamp(20px,2vw,26px)] font-medium leading-[1.45] tracking-[-0.01em]'
            : 'mt-2.5 flex-1 text-[16px] leading-[1.6]'
        }`}
      >
        <E p={`testimonials.items.${i}.q`}>{t.q}</E>
      </blockquote>
      <figcaption className={`flex items-center gap-3.5 ${featured ? 'mt-7' : 'mt-[18px] border-t border-rule pt-4'}`}>
        {avatar ? (
          <span className={`relative isolate shrink-0 overflow-hidden rounded-full ${size}`}>
            <CoverImage url={avatar} alt={t.a} sizes="96px" />
          </span>
        ) : (
          <ReviewAvatar name={t.a} size={featured ? 52 : 44} />
        )}
        <span className="min-w-0 text-[13.5px] leading-[1.45] text-inkSoft">
          {t.a && <b className={`block font-bold text-ink ${featured ? 'text-[15.5px]' : 'text-[15px]'}`}><E p={`testimonials.items.${i}.a`}>{t.a}</E></b>}
          {r && <span className="block"><E p={`testimonials.items.${i}.r`}>{r}</E></span>}
          <ReviewDetails meta={reviewMeta(t)} className={t.a || r ? 'mt-0.5' : ''} link="text-accent" />
        </span>
      </figcaption>
      <ReviewCardLink review={t} className={`text-accent ${featured ? 'mt-5 text-[14px]' : 'mt-3 text-[13.5px]'}`} />
    </figure>
  );
}

/** Reviews per page (Xander, 2026-12-09): one featured, two compact. Up to 12 reviews. */
const PER_PAGE = 3;

export default function LawnReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions, images } = content;
  const items = shownReviews(testimonials.items);
  const pages = chunk(items, PER_PAGE);
  const pager = usePager(pages.length);
  if (!items.length) return null;
  const review = extensions.reviewBadge;
  // The badge's stars are its real rating, rounded, the rest faded; none without one.
  const badgeStars = ratingStars(review?.rating);
  // A reviewer's own photo is the one the client gave for THAT review (photo-places.ts indexes
  // avatars by testimonials.items index); without one, the initial avatar. Never cycled.
  const avatars = images.testimonials?.avatars ?? [];
  const avatarAt = (i: number) => (typeof avatars[i] === 'string' && avatars[i].trim() ? avatars[i] : undefined);
  const from = pager.index * PER_PAGE + 1;
  const to = Math.min(from + PER_PAGE - 1, items.length);
  const arrow = 'h-11 w-11 rounded-full border border-rule bg-bg text-ink hover:border-accent hover:text-accent';

  return (
    <section className="bg-bg py-16 lg:py-[112px]">
      <PagerRegion pager={pager} from={from} to={to} of={items.length} className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="mx-auto max-w-[720px] text-center">
          {testimonials.eyebrow && (
            <div className="flex items-center justify-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-accent">
              <span className="h-[2px] w-[22px] rounded-full bg-accent" aria-hidden="true" />
              <E p="testimonials.eyebrow">{testimonials.eyebrow}</E>
            </div>
          )}
          <h2 className="mt-[18px] text-balance font-heading text-[clamp(34px,4.4vw,54px)] font-extrabold leading-[1.02] tracking-[-0.025em] text-ink">
            <E p="testimonials.title">{testimonials.title}</E>
          </h2>
          {review && (
            <div className="mt-6 inline-flex items-center gap-3.5 rounded-full border border-rule bg-bg py-2.5 pl-4 pr-5">
              <span className="font-heading text-[30px] font-extrabold leading-none tracking-[-0.02em] text-accent">{review.rating}</span>
              <span className="flex flex-col items-start gap-0.5">
                {badgeStars && (
                  <span className="text-[14px] tracking-[2px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(badgeStars.filled)}<span className="opacity-25">{'★'.repeat(badgeStars.empty)}</span></span>
                )}
                <span className="text-[13px] font-bold text-inkSoft">Based on {review.count}+ verified reviews</span>
              </span>
            </div>
          )}
        </div>

        <PagedStack
          pager={pager}
          className="mt-10 lg:mt-11"
          pages={pages.map((page) => {
            const [first, ...rest] = page;
            return (
              <div className={`grid h-full gap-6 ${rest.length ? 'lg:grid-cols-[1.5fr_1fr]' : 'mx-auto max-w-[720px]'}`}>
                <Quote t={first.t} i={first.i} avatar={avatarAt(first.i)} featured />
                {rest.length > 0 && (
                  <div className="grid gap-6">
                    {rest.map(({ t, i }) => (
                      <Quote key={i} t={t} i={i} avatar={avatarAt(i)} featured={false} />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        />

        {/* Round arrows with a dot per set between them, centred; then the button to every review. */}
        {pager.many && (
          <div className="mt-9 flex items-center justify-center gap-4">
            <PagerArrow dir="prev" onClick={pager.prev} className={arrow} />
            <div className="flex items-center gap-2" aria-hidden="true">
              {pages.map((_, k) => (
                <span
                  key={k}
                  className={`block h-2 rounded-full transition-all duration-300 motion-reduce:transition-none ${k === pager.index ? 'w-6 bg-accent' : 'w-2 bg-rule'}`}
                />
              ))}
            </div>
            <PagerArrow dir="next" onClick={pager.next} className={arrow} />
          </div>
        )}
        <ProfileReviewsLink
          extensions={extensions}
          button
          wrap={`flex justify-center ${pager.many ? 'mt-6' : 'mt-9'}`}
          className="rounded-full border-[1.5px] border-accent px-6 py-3 text-[14.5px] font-bold text-accent hover:bg-accent hover:text-accentFg"
        />
      </PagerRegion>
    </section>
  );
}
