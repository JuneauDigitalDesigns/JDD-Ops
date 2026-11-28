'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFrameReviews — the HVAC Full frame reviews (Xander approved the canvas "HVAC Full frame
// template mockup" on 2026-11-28). A solid panel band edge to edge: the rating and "Based on N+
// verified reviews" when the client has a review badge, the first review large, up to two more under
// it, each with the name, then the town, source and date (lib/TownPage.tsx ReviewDetails) and its own
// link (lib/ReviewCardLink.tsx), and the link to all of the business's reviews. Only the client's
// real reviews; no reviews, no band. Edit paths use the ORIGINAL testimonials.items index. Every
// colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';
import { reviewMeta } from '@/lib/serviceLinks';
import { ReviewDetails } from '@/lib/TownPage';

export const meta = {
  id: 'hvac-frame-reviews',
  category: 'testimonials',
  label: 'HVAC Full frame / Reviews',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@/lib/editable', '@/lib/reviewStars', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/serviceLinks', '@/lib/TownPage'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** "Based on N+ verified reviews", as every template words it. */
const basedOn = (n: number | string) => `Based on ${n}+ verified reviews`;

export default function HvacFrameReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions } = content;
  const items = testimonials.items.map((t, i) => ({ t, i })).filter(({ t }) => t.q?.trim()).slice(0, 3);
  if (!items.length) return null;
  const badge = extensions.reviewBadge;
  const [first, ...rest] = items;
  const badgeStars = ratingStars(badge?.rating);
  const stars = (t: (typeof items)[number]['t']) => {
    const n = reviewStars(t);
    return n ? <span className="tracking-[2px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(n)}</span> : null;
  };

  return (
    <section id="reviews" data-frame-panel="reviews" className="bg-inkPanel py-16 text-onInk lg:py-[112px]">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-6 xl:px-12">
        <div className="xl:pr-[420px]">
          {testimonials.eyebrow && (
            <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-[color:var(--accent-2)]"><E p="testimonials.eyebrow">{testimonials.eyebrow}</E></p>
          )}
          <h2 className="mt-3.5 font-heading text-[clamp(30px,3vw,44px)] font-bold leading-[1.05] tracking-[-0.025em] text-onInk"><E p="testimonials.title">{testimonials.title}</E></h2>
          {badge?.rating ? (
            <div className="mt-5 flex items-center gap-3.5">
              <b className="font-heading text-[44px] leading-none tracking-[-0.03em]">{badge.rating}</b>
              <span className="text-[13.5px] text-onInkSoft">
                {badgeStars && (
                  <span className="block tracking-[2px] text-[color:var(--star)]" aria-hidden="true">
                    {'★'.repeat(badgeStars.filled)}<span className="opacity-25">{'★'.repeat(badgeStars.empty)}</span>
                  </span>
                )}
                {badge.count ? basedOn(badge.count) : null}
              </span>
            </div>
          ) : null}

          <figure className={`relative mt-10 ${linkedCard(first.t)}`}>
            {stars(first.t)}
            <blockquote className="mt-3 font-heading text-[clamp(24px,2.6vw,36px)] font-medium leading-[1.3] tracking-[-0.015em]">
              “<E p={`testimonials.items.${first.i}.q`}>{first.t.q}</E>”
            </blockquote>
            <figcaption className="mt-5 text-[14px] text-onInkSoft">
              {first.t.a && <b className="block text-[15px] text-onInk"><E p={`testimonials.items.${first.i}.a`}>{first.t.a}</E></b>}
              <ReviewDetails meta={reviewMeta(first.t)} className={first.t.a ? 'mt-0.5' : ''} link="text-onInk" />
            </figcaption>
            <ReviewCardLink review={first.t} className="mt-3 text-[14px] text-onInk" />
          </figure>

          {rest.length > 0 && (
            <div className="mt-11 grid gap-6 sm:grid-cols-2">
              {rest.map(({ t, i }) => (
                <figure key={i} className={`relative border-t border-ruleInk pt-[18px] ${linkedCard(t)}`}>
                  {stars(t)}
                  <blockquote className="mt-2 text-[16px] leading-[1.6] text-onInk"><E p={`testimonials.items.${i}.q`}>{t.q}</E></blockquote>
                  <figcaption className="mt-3 text-[13px] text-onInkSoft">
                    {t.a && <b className="block text-onInk"><E p={`testimonials.items.${i}.a`}>{t.a}</E></b>}
                    <ReviewDetails meta={reviewMeta(t)} className={t.a ? 'mt-0.5' : ''} link="text-onInk" />
                  </figcaption>
                  <ReviewCardLink review={t} className="mt-2.5 text-[13.5px] text-onInk" />
                </figure>
              ))}
            </div>
          )}
          <ProfileReviewsLink extensions={extensions} className="text-[14.5px] text-onInk" wrap="mt-9" />
        </div>
      </div>
    </section>
  );
}
