'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnReviews — "seasonal / organic / airy" proof, premium pass (2026-11-09, approved mockup).
// Centred accent eyebrow + heading, the rating PILL (score + gold stars + verified count, only
// from extensions.reviewBadge), then one FEATURED quote (wide, 20–26px, a large green quote mark)
// beside two compact cards. Same items, same fields, same cap of three. PHOTO avatars
// (images.testimonials.avatars, cycled in display order — an initial when none are set). Reads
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
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { CoverImage } from '@/lib/CoverImage';
import { reviewMeta } from '@/lib/serviceLinks';
import { ReviewDetails } from '@/lib/TownPage';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';

export const meta = {
  id: 'lawn-reviews',
  category: 'testimonials',
  label: 'Lawn / Hairline reviews',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles', 'images.testimonials.avatars'],
  sharedDeps: ['@/lib/CoverImage', '@/lib/editable', '@/lib/serviceLinks', '@/lib/TownPage', '@/lib/ReviewCardLink', '@/lib/reviewLinks'],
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
          <span
            className={`grid shrink-0 place-items-center rounded-full font-heading font-extrabold text-accent ${size}`}
            style={{ background: 'color-mix(in srgb, var(--accent) 14%, var(--bg))' }}
            aria-hidden="true"
          >
            {(t.a || '?').trim().charAt(0).toUpperCase()}
          </span>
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

export default function LawnReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions, images } = content;
  const items = testimonials.items
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => t.q?.trim())
    .slice(0, 3);
  if (!items.length) return null;
  const review = extensions.reviewBadge;
  // The badge's stars are its real rating, rounded, the rest faded; none without one.
  const badgeStars = ratingStars(review?.rating);
  const avatars = images.testimonials?.avatars ?? [];
  const avatarAt = (k: number) => avatars[k % Math.max(avatars.length, 1)];
  const [first, ...rest] = items;

  return (
    <section className="bg-bg py-16 lg:py-[112px]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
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
          {/* Under the rating pill, or under the heading when there is none. */}
          <ProfileReviewsLink extensions={extensions} className="text-[14px] text-accent" wrap={review ? 'mt-3.5' : 'mt-5'} />
        </div>

        <div className={`mt-10 grid gap-6 lg:mt-11 ${rest.length ? 'lg:grid-cols-[1.5fr_1fr]' : 'mx-auto max-w-[720px]'}`}>
          <Quote t={first.t} i={first.i} avatar={avatarAt(0)} featured />
          {rest.length > 0 && (
            <div className="rv-stagger grid gap-6">
              {rest.map(({ t, i }, k) => (
                <Quote key={i} t={t} i={i} avatar={avatarAt(k + 1)} featured={false} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
