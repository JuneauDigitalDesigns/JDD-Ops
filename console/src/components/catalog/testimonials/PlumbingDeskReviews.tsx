'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingDeskReviews — Plumbing Front desk (canvas approved 2026-11-28). The centred column: the
// short accent rule, the eyebrow and heading, then the rating set large and centred with its stars,
// Plumbing Standard's "{count}+ verified reviews" and the link to all the business's reviews; then
// one review per row, centred, split by hairlines: its stars, the quote, the name, the review's town,
// source and date (lib/TownPage.tsx ReviewDetails) and its own link, each only when given. Same
// items, cap of three and edit paths as PlumbingReviews; no rating, no rating block (D5).
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { reviewMeta } from '@/lib/serviceLinks';
import { ReviewDetails } from '@/lib/TownPage';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';

export const meta = {
  id: 'plumbing-desk-reviews',
  category: 'testimonials',
  label: 'Plumbing / Front desk rating and reviews',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@/lib/serviceLinks', '@/lib/TownPage', '@/lib/editable', '@/lib/ReviewCardLink', '@/lib/reviewLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function PlumbingDeskReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions } = content;
  const items = testimonials.items.map((t, i) => ({ t, i })).filter(({ t }) => t.q?.trim()).slice(0, 3);
  if (!items.length) return null;
  const review = extensions.reviewBadge;
  const badgeStars = ratingStars(review?.rating);

  return (
    <section className="bg-bg px-5 pt-[72px] sm:px-6 lg:pt-[112px]">
      <div className="mx-auto max-w-[760px]">
        <div className="mb-9 grid justify-items-center gap-4 text-center">
          <span className="block h-1 w-11 rounded-full bg-accent" aria-hidden="true" />
          {testimonials.eyebrow?.trim() && (
            <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
              <E p="testimonials.eyebrow">{testimonials.eyebrow}</E>
            </p>
          )}
          {testimonials.title?.trim() && (
            <h2 className="text-balance font-heading text-[29px] font-extrabold leading-[1.08] tracking-[-0.025em] text-ink sm:text-[clamp(32px,3.2vw,46px)]">
              <E p="testimonials.title">{testimonials.title}</E>
            </h2>
          )}
          {review ? (
            <div className="mt-4 grid justify-items-center gap-2">
              <div className="font-heading text-[72px] font-extrabold leading-[0.9] tracking-[-0.045em] text-ink tabular-nums sm:text-[112px]">{review.rating}</div>
              {badgeStars && (
                <div className="text-[22px] tracking-[3px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(badgeStars.filled)}<span className="opacity-25">{'★'.repeat(badgeStars.empty)}</span></div>
              )}
              <div className="text-[16px] text-inkSoft">{review.count}+ verified reviews</div>
              <ProfileReviewsLink extensions={extensions} className="text-[16px] text-[color:var(--accent-text)]" />
            </div>
          ) : (
            <ProfileReviewsLink extensions={extensions} className="text-[16px] text-[color:var(--accent-text)]" />
          )}
        </div>

        <div className="rv-stagger border-b border-rule">
          {items.map(({ t, i }) => {
            const stars = reviewStars(t);
            const r = t.r?.trim();
            return (
              <figure key={t.a || i} className={`m-0 grid justify-items-center gap-3.5 border-t border-rule py-9 text-center lg:py-10 ${linkedCard(t)}`}>
                {stars && <div className="text-[17px] tracking-[3px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(stars)}</div>}
                <blockquote className="m-0 max-w-[40ch] text-[19px] leading-[1.5] tracking-[-0.005em] text-ink sm:text-[22px]">
                  &ldquo;<E p={`testimonials.items.${i}.q`}>{t.q}</E>&rdquo;
                </blockquote>
                <figcaption className="text-[15px] leading-[1.45] text-inkSoft">
                  {t.a && <b className="block font-bold text-ink"><E p={`testimonials.items.${i}.a`}>{t.a}</E></b>}
                  {r && <span className="block"><E p={`testimonials.items.${i}.r`}>{r}</E></span>}
                  <ReviewDetails meta={reviewMeta(t)} className="mt-0.5" link="text-[color:var(--accent-text)]" />
                </figcaption>
                <ReviewCardLink review={t} className="text-[14px] text-[color:var(--accent-text)]" />
              </figure>
            );
          })}
        </div>
      </div>
    </section>
  );
}
