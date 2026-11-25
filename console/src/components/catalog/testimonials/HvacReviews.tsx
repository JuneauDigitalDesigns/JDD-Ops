'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacReviews — Northstar "Home — Standard" reviews, premium pass (2026-11-09, approved mockup).
// A soft band: centred steel eyebrow + heading, the aggregate (56px score + gold stars + verified
// count, only from extensions.reviewBadge), then THREE identical cards became one FEATURED quote
// (wide, 26–30px, a large steel quote mark) beside two compact cards. Same three items, same
// fields, same cap of three. Visual upgrade 2026-11-20 (canvas): the head is left-aligned with the
// aggregate boxed on its right; the featured card carries the accent bar and a square initial.
// Reads testimonials.{eyebrow,title,items}; returns null with no items
// and drops only the aggregate when reviewBadge is null (d5-degradation). A card with a link to its
// review links there as a whole; the aggregate (or the heading) is followed by the link to all of
// the business's reviews; each only when there is one (lib/ReviewCardLink.tsx, 2026-11-25).
// Every colour is a palette token; the stars are the fixed --star semantic.
// ─────────────────────────────────────────────────────────────────────────────
import { Star } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';

export const meta = {
  id: 'hvac-reviews',
  category: 'testimonials',
  label: 'HVAC / Reviews',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/ReviewCardLink', '@/lib/reviewLinks'],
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
  const initial = (t.a || '?').trim().charAt(0).toUpperCase();
  if (featured) {
    return (
      <figure className="shadow-brand-1 relative m-0 flex flex-col overflow-hidden rounded-[14px] border border-rule bg-bg p-7 lg:p-11">
        <span className="accent-bar absolute inset-x-0 top-0 !h-1 !w-auto !rounded-none" aria-hidden="true" />
        <span className="font-heading text-[88px] font-semibold leading-[0.6] text-[color:var(--accent-2-soft)]" aria-hidden="true">
          &ldquo;
        </span>
        <blockquote className="mt-4 flex-1 text-[clamp(19px,1.9vw,24px)] font-medium leading-[1.5] text-ink">
          <E p={`testimonials.items.${i}.q`}>{t.q}</E>
        </blockquote>
        <figcaption className="mt-7 flex items-center gap-3.5 border-t border-rule pt-[22px]">
          <span className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-[10px] bg-inkPanel font-heading text-[19px] font-semibold text-onInk" aria-hidden="true">
            {initial}
          </span>
          <span className="min-w-0 leading-[1.3]">
            <b className="block text-[15.5px] text-ink"><E p={`testimonials.items.${i}.a`}>{t.a}</E></b>
            {t.r && <small className="text-[13.5px] text-inkSoft"><E p={`testimonials.items.${i}.r`}>{t.r}</E></small>}
          </span>
          {stars && <span className="ml-auto"><Stars count={stars} size={15} /></span>}
        </figcaption>
        <ReviewCardLink review={t} className="mt-5 text-[14px] text-[color:var(--accent-2)]" />
      </figure>
    );
  }
  return (
    <figure className={`shadow-brand-1 m-0 flex flex-col rounded-[14px] border border-rule bg-bg p-6 transition-[border-color] duration-300 hover:border-[color:var(--accent-2-strong)] lg:px-7 lg:py-[26px] ${linkedCard(t)}`}>
      {stars && <Stars count={stars} size={14} />}
      <blockquote className={`flex-1 text-[15.5px] leading-[1.6] text-ink ${stars ? 'mt-2.5' : ''}`}>
        <E p={`testimonials.items.${i}.q`}>{t.q}</E>
      </blockquote>
      <figcaption className="mt-4 text-[13.5px] text-inkSoft">
        <b className="text-ink"><E p={`testimonials.items.${i}.a`}>{t.a}</E></b>
        {t.r && <> · <E p={`testimonials.items.${i}.r`}>{t.r}</E></>}
      </figcaption>
      <ReviewCardLink review={t} className="mt-3 text-[13.5px] text-[color:var(--accent-2)]" />
    </figure>
  );
}

export default function HvacReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions } = content;
  const items = testimonials.items.filter((t) => t.q?.trim()).slice(0, 3);
  if (!items.length) return null;
  const review = extensions.reviewBadge;
  // The badge's stars are its real rating, rounded, the rest faded; none without one.
  const badgeStars = ratingStars(review?.rating);
  const [first, ...rest] = items;

  return (
    <section id="reviews" className="bg-bgSoft py-16 lg:py-[100px]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
          <div className="min-w-0 flex-[1_1_360px]">
            {testimonials.eyebrow && (
              <div className="flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-2)]">
                <span className="accent-bar !h-[3px] !w-[34px]" aria-hidden="true" />
                <E p="testimonials.eyebrow">{testimonials.eyebrow}</E>
              </div>
            )}
            <h2 className="mt-4 font-heading text-[34px] font-semibold leading-[1.02] text-ink lg:text-[54px]">
              <E p="testimonials.title">{testimonials.title}</E>
            </h2>
            {!review && <ProfileReviewsLink extensions={extensions} className="mt-4 text-[14px] text-[color:var(--accent-2)]" />}
          </div>
          {review && (
            <div className="flex flex-col items-start gap-3">
              <div className="flex items-center gap-[18px] rounded-[12px] border border-rule bg-bg px-[22px] py-3.5">
                <span className="font-heading text-[48px] font-semibold leading-none text-ink lg:text-[54px]">{review.rating}</span>
                <span className="flex flex-col items-start gap-1">
                  {badgeStars && <Stars count={badgeStars.filled} size={18} />}
                  <span className="text-[13.5px] font-semibold text-inkSoft">Based on {review.count}+ verified reviews</span>
                </span>
              </div>
              <ProfileReviewsLink extensions={extensions} className="text-[14px] text-[color:var(--accent-2)]" />
            </div>
          )}
        </div>

        <div className={`mt-9 grid gap-6 lg:mt-11 ${rest.length ? 'lg:grid-cols-[1.5fr_1fr]' : 'max-w-[760px]'}`}>
          <Quote t={first} i={0} featured />
          {rest.length > 0 && (
            <div className="rv-stagger grid gap-6">
              {rest.map((t, k) => (
                <Quote key={t.a || k} t={t} i={k + 1} featured={false} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
