'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashReviews — pressure washing reviews (Xander approved the mockup 2026-11-18): "Customer
// Reviews" / "What Our Customers Say". Real reviews only, the customer's own words from the
// client; hidden until there are some. The aggregate (score, stars, count) shows only from
// extensions.reviewBadge and drops alone when that is null (d5-degradation). Up to three quotes:
// one featured beside two compact cards. A review draws its own stars, or none. A card with a link
// to its review links there as a whole; the aggregate (or the heading) is followed by the link to
// all of the business's reviews; each only when there is one (lib/ReviewCardLink.tsx, 2026-11-25).
// Every colour is a palette token; the stars are the fixed --star semantic.
// ─────────────────────────────────────────────────────────────────────────────
import { Star } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { ProfileReviewsLink, ReviewCardLink } from '@/lib/ReviewCardLink';
import { reviewMeta } from '@/lib/serviceLinks';
import { ReviewDetails } from '@/lib/TownPage';

export const meta = {
  id: 'wash-reviews',
  category: 'testimonials',
  label: 'Pressure Washing / Reviews',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/serviceLinks', '@/lib/TownPage'],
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

function Quote({ t, i, featured }: { t: Item; i: number; featured: boolean }) {
  const stars = reviewStars(t); // its own rating, or no stars row
  return (
    <figure
      className={`shadow-brand-1 relative flex flex-col rounded-[14px] border border-rule bg-bg ${
        featured ? 'justify-center p-7 lg:p-10' : 'p-6 lg:p-7'
      }`}
    >
      {stars && <Stars count={stars} size={15} />}
      <blockquote
        className={`text-ink ${stars ? '' : '!mt-0 '}${
          featured
            ? 'mt-5 max-w-[28ch] text-[22px] font-medium leading-[1.35] tracking-[-0.012em] lg:text-[clamp(22px,2.2vw,28px)]'
            : 'mt-3.5 flex-1 text-[15.5px] leading-[1.6]'
        }`}
      >
        <E p={`testimonials.items.${i}.q`}>{t.q}</E>
      </blockquote>
      <figcaption className={`flex items-center gap-3 ${featured ? 'mt-8' : 'mt-[22px] border-t border-rule pt-[18px]'}`}>
        <span
          className={`grid shrink-0 place-items-center rounded-full bg-accent font-heading font-bold text-accentFg ${
            featured ? 'h-[50px] w-[50px] text-[20px]' : 'h-[42px] w-[42px] text-[17px]'
          }`}
        >
          {(t.a || '?').trim().charAt(0).toUpperCase()}
        </span>
        <span className="min-w-0 text-[13px] leading-[1.45] text-inkSoft">
          <b className="block text-[15px] text-ink"><E p={`testimonials.items.${i}.a`}>{t.a}</E></b>
          {t.r?.trim() && <small className="block text-[13px] text-inkSoft"><E p={`testimonials.items.${i}.r`}>{t.r}</E></small>}
          {/* The town, then where and when it was posted, each only when given (lib/TownPage.tsx). */}
          <ReviewDetails meta={reviewMeta(t)} className={t.a || t.r?.trim() ? 'mt-0.5' : ''} link="text-accent" />
        </span>
      </figcaption>
      {/* The card is already `relative`, so its link fills it. */}
      <ReviewCardLink review={t} className={`text-accent ${featured ? 'mt-5 text-[14px]' : 'mt-3 text-[13.5px]'}`} />
    </figure>
  );
}

export default function WashReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions } = content;
  // Edit paths use the ORIGINAL testimonials.items index, so a blank item never shifts them.
  const items = testimonials.items.map((t, i) => ({ t, i })).filter(({ t }) => t.q?.trim()).slice(0, 3);
  if (!items.length) return null;
  const review = extensions.reviewBadge;
  // The badge's stars are its real rating, rounded, the rest faded; none without one.
  const badgeStars = ratingStars(review?.rating);
  const [first, ...rest] = items;

  return (
    <section id="reviews" className="bg-bgSoft py-16 lg:py-24">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="max-w-[640px]">
          <span className="block h-1 w-11 bg-[color:var(--accent-2)]" aria-hidden="true" />
          {testimonials.eyebrow && (
            <p className="mt-4 text-[13px] font-bold uppercase tracking-[0.14em] text-accent">
              <E p="testimonials.eyebrow">{testimonials.eyebrow}</E>
            </p>
          )}
          <h2 className="mt-3 font-heading text-[32px] font-bold leading-[1.05] tracking-[-0.02em] text-ink lg:text-[44px]">
            <E p="testimonials.title">{testimonials.title}</E>
          </h2>
          {review && (
            <div className="mt-6 flex items-center gap-4">
              <span className="font-heading text-[52px] font-bold leading-none text-ink">{review.rating}</span>
              <span className="flex flex-col items-start gap-1">
                {badgeStars && <Stars count={badgeStars.filled} size={20} />}
                <span className="text-[13.5px] font-semibold text-inkSoft">Based on {review.count}+ verified reviews</span>
              </span>
            </div>
          )}
          {/* Under the rating, or under the heading when there is none. */}
          <ProfileReviewsLink extensions={extensions} className="text-[14px] text-accent" wrap="mt-4" />
        </div>

        <div className={`mt-8 grid gap-4 lg:mt-11 lg:gap-5 ${rest.length ? 'lg:grid-cols-[1.5fr_1fr]' : 'max-w-[720px]'}`}>
          <Quote t={first.t} i={first.i} featured />
          {rest.length > 0 && (
            <div className="rv-stagger grid gap-4 lg:gap-5">
              {rest.map(({ t, i }) => (
                <Quote key={i} t={t} i={i} featured={false} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
