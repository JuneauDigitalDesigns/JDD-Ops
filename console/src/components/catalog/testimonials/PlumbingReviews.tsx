'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingReviews — the aggregate as a pill in the section header, premium pass (2026-11-09,
// approved mockup). The head sits left (accent eyebrow on its accent-bar → heading) with the score
// pill on the right. One FEATURED quote (wide, 20–26px) beside two compact cards; on a phone they
// stack. Cards lift their border to accent2 on hover. Same items, same fields, same cap of three.
// reviewBadge null -> aggregate omitted, quote cards still render (D5).
//
// Visual upgrade (Xander, 2026-11-21, canvas "Plumbing template visual upgrade"): the big quotation
// mark only on the featured card (it was on every card), no gradient initial disc, and under each
// name the review's town, source and date (lib/TownPage.tsx ReviewDetails), each only when given.
// A card with a link to its review links there as a whole; the pill (or the heading) is followed by
// the link to all of the business's reviews; each only when there is one (lib/ReviewCardLink.tsx).
// Every colour is a palette token; the stars are the fixed --star semantic. Fixed design, no skin.
// ─────────────────────────────────────────────────────────────────────────────
import { Star } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { reviewMeta } from '@/lib/serviceLinks';
import { ReviewDetails } from '@/lib/TownPage';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';

export const meta = {
  id: 'plumbing-reviews',
  category: 'testimonials',
  label: 'Plumbing / Featured-quote reviews',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/TownPage', '@/lib/ReviewCardLink', '@/lib/reviewLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

type Item = SiteContent['testimonials']['items'][number];

/** One review; `i` is its ORIGINAL testimonials.items index, so an edit reaches the right one. */
function Quote({ t, i, featured }: { t: Item; i: number; featured: boolean }) {
  const stars = reviewStars(t); // its own rating, or no stars row
  const r = t.r?.trim();
  return (
    <figure
      className={`shadow-brand-1 m-0 flex flex-col rounded-[20px] border border-rule bg-bg transition-[border-color,box-shadow] duration-300 hover:border-[color:var(--accent-2)] hover:shadow-[0_2px_6px_rgba(16,33,46,0.08),0_14px_30px_-12px_rgba(16,33,46,0.24)] ${
        featured ? 'justify-center p-7 lg:p-11' : 'p-6 lg:px-7'
      } ${linkedCard(t)}`}
    >
      {featured && (
        <span className="block font-heading text-[96px] font-black leading-[0.6] text-[color:var(--accent-2-soft)]" aria-hidden="true">
          &ldquo;
        </span>
      )}
      {stars && (
        <div className={`flex ${featured ? 'mt-3' : ''}`} aria-hidden="true">
          {Array.from({ length: stars }, (_, j) => (
            <Star key={j} size={featured ? 15 : 14} weight="fill" className="text-[color:var(--star)]" />
          ))}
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
      <figcaption className={`text-[13.5px] leading-[1.45] text-inkSoft ${featured ? 'mt-6' : 'mt-4'}`}>
        {t.a && <b className={`block font-bold text-ink ${featured ? 'text-[15.5px]' : 'text-[15px]'}`}><E p={`testimonials.items.${i}.a`}>{t.a}</E></b>}
        {r && <span className="block"><E p={`testimonials.items.${i}.r`}>{r}</E></span>}
        <ReviewDetails meta={reviewMeta(t)} className={t.a || r ? 'mt-0.5' : ''} link="text-accent" />
      </figcaption>
      <ReviewCardLink review={t} className={`text-accent ${featured ? 'mt-5 text-[14px]' : 'mt-3 text-[13.5px]'}`} />
    </figure>
  );
}

export default function PlumbingReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions } = content;
  const items = testimonials.items
    .map((t, i) => ({ t, i }))
    .filter(({ t }) => t.q?.trim());
  if (!items.length) return null;
  const review = extensions.reviewBadge;
  // The badge's stars are its real rating, rounded, the rest faded; none without one.
  const badgeStars = ratingStars(review?.rating);
  const [first, ...rest] = items.slice(0, 3);

  return (
    <section className="bg-bg py-16 lg:py-[112px]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6 lg:gap-12">
          <div>
            {testimonials.eyebrow && (
              <div className="flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-accent">
                <span className="h-[2px] w-[22px] rounded-full bg-accent" aria-hidden="true" />
                <E p="testimonials.eyebrow">{testimonials.eyebrow}</E>
              </div>
            )}
            <h2 className="mt-4 max-w-[16ch] font-heading text-[clamp(34px,4.4vw,54px)] font-extrabold leading-[1.02] tracking-[-0.022em] text-ink">
              <E p="testimonials.title">{testimonials.title}</E>
            </h2>
            {!review && <ProfileReviewsLink extensions={extensions} className="mt-4 text-[14px] text-accent" />}
          </div>
          {review && (
            <div className="flex flex-col items-start gap-3">
              <div className="flex items-center gap-[14px] rounded-full border border-rule bg-bg py-2.5 pl-3 pr-5">
                <span className="grid h-[46px] min-w-[62px] place-items-center rounded-full bg-accent px-3 font-heading text-[22px] font-extrabold leading-none text-accentFg">{review.rating}</span>
                <span>
                  {badgeStars && (
                    <span className="block text-[14px] leading-none tracking-[2px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(badgeStars.filled)}<span className="opacity-25">{'★'.repeat(badgeStars.empty)}</span></span>
                  )}
                  <span className="mt-1 block text-[13px] font-bold leading-none text-inkSoft">{review.count}+ verified reviews</span>
                </span>
              </div>
              <ProfileReviewsLink extensions={extensions} className="pl-3 text-[14px] text-accent" />
            </div>
          )}
        </div>

        <div className={`mt-10 grid gap-6 lg:mt-11 ${rest.length ? 'lg:grid-cols-[1.5fr_1fr]' : 'max-w-[760px]'}`}>
          <Quote t={first.t} i={first.i} featured />
          {rest.length > 0 && (
            <div className="rv-stagger grid gap-6">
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
