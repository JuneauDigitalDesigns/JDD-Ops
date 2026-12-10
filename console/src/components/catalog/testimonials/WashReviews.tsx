'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashReviews — pressure washing reviews (Xander approved the mockup 2026-11-18): "Customer
// Reviews" / "What Our Customers Say". Real reviews only, the customer's own words from the
// client; hidden until there are some. The aggregate (score, stars, count) shows only from
// extensions.reviewBadge and drops alone when that is null (d5-degradation). A review draws its own stars, or none. A card with a link
// to its review links there as a whole; the aggregate (or the heading) is followed by the link to
// all of the business's reviews; each only when there is one (lib/ReviewCardLink.tsx, 2026-11-25).
// Every colour is a palette token; the stars are the fixed --star semantic.
//
// Paging (Xander, 2026-12-09): up to 12 reviews on a swipe rail: equal cards side by side that
// snap (CSS scroll snap: swipe, trackpad, or the keyboard on the focused rail), arrows at the head's
// right move it one card, dimmed at either end. No fade: the rail slides, and under reduced motion
// it jumps. One review: a single wide card, no rail. Each card has the reviewer's initial avatar.
// The link to every review is a button under the rail.
// ─────────────────────────────────────────────────────────────────────────────
import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Star } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { ProfileReviewsLink, ReviewCardLink } from '@/lib/ReviewCardLink';
import { PAGER_WORDS, shownReviews } from '@/lib/sectionCaps';
import { ReviewAvatar } from '@/lib/ReviewPager';
import { reviewMeta } from '@/lib/serviceLinks';
import { ReviewDetails } from '@/lib/TownPage';

export const meta = {
  id: 'wash-reviews',
  category: 'testimonials',
  label: 'Pressure Washing / Reviews',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/serviceLinks', '@/lib/TownPage', '@/lib/sectionCaps', '@/lib/ReviewPager'],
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
      className={`shadow-brand-1 relative flex h-full flex-col rounded-[14px] border border-rule bg-bg ${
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
        <ReviewAvatar name={t.a} size={featured ? 50 : 42} />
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

const stillPreferred = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

export default function WashReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions } = content;
  // Edit paths use the ORIGINAL testimonials.items index, so a blank item never shifts them.
  const items = shownReviews(testimonials.items);
  const track = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  // Which ends of the rail are showing, so an arrow with nowhere to go is dimmed. Read from the
  // rail's own onScroll, not a listener added once: the Studio can re-mount the rail, and a
  // listener left on the old element never updates the arrows again.
  const readEdge = () => {
    const el = track.current;
    if (!el) return;
    const start = el.scrollLeft <= 2;
    const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
    // Same values keep the same object, so the effect below that runs after every render settles.
    setEdge((e) => (e.start === start && e.end === end ? e : { start, end }));
  };
  useEffect(() => {
    readEdge();
    window.addEventListener('resize', readEdge);
    return () => window.removeEventListener('resize', readEdge);
  });
  if (!items.length) return null;
  const review = extensions.reviewBadge;
  // The badge's stars are its real rating, rounded, the rest faded; none without one.
  const badgeStars = ratingStars(review?.rating);
  const many = items.length > 1;
  // One card's width plus the gap: an arrow moves the rail by exactly one card.
  const move = (dir: 1 | -1) => {
    const el = track.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    el.scrollBy({ left: dir * (card.offsetWidth + gap), behavior: stillPreferred() ? 'auto' : 'smooth' });
  };
  const arrow = 'h-11 w-11 rounded-full border border-rule bg-bg text-ink hover:border-accent hover:text-accent disabled:cursor-default disabled:opacity-40 disabled:hover:border-rule disabled:hover:text-ink';

  return (
    <section id="reviews" className="bg-bgSoft py-16 lg:py-24">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6">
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
          </div>
          {/* The rail's arrows, at the head's right: each moves it one card. */}
          {many && (
            <div className="flex gap-2.5">
              <button type="button" aria-label={PAGER_WORDS.previous} disabled={edge.start} onClick={() => move(-1)} className={`grid place-items-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)] ${arrow}`}>
                <ArrowLeft size={18} weight="bold" aria-hidden="true" />
              </button>
              <button type="button" aria-label={PAGER_WORDS.next} disabled={edge.end} onClick={() => move(1)} className={`grid place-items-center transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent)] ${arrow}`}>
                <ArrowRight size={18} weight="bold" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>

        {/* The swipe rail: cards side by side, snapping to a card; touch, trackpad and the keyboard
            (the rail takes focus; left/right arrows) scroll it with no script. Three across on a
            desktop, two on a tablet, one with the next peeking on a phone. Never taller than its
            tallest card, whatever the count. */}
        <div
          ref={track}
          onScroll={readEdge}
          role="region"
          aria-roledescription="carousel"
          aria-label={PAGER_WORDS.region}
          tabIndex={many ? 0 : undefined}
          className={`mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--accent)] motion-safe:scroll-smooth lg:mt-11 lg:gap-5 [&::-webkit-scrollbar]:hidden ${many ? '' : 'max-w-[720px]'}`}
        >
          {items.map(({ t, i }) => (
            <div key={i} className={`shrink-0 snap-start ${many ? 'w-[86%] sm:w-[calc((100%-16px)/2)] lg:w-[calc((100%-40px)/3)]' : 'w-full'}`}>
              <Quote t={t} i={i} featured={!many} />
            </div>
          ))}
        </div>
        <ProfileReviewsLink
          extensions={extensions}
          button
          wrap="mt-8"
          className="rounded-[10px] bg-accent px-5 py-3 text-[14.5px] font-bold text-accentFg hover:brightness-95"
        />
      </div>
    </section>
  );
}
