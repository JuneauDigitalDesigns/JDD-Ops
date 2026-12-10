'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFrameReviews — the HVAC Full frame reviews (Xander approved the canvas "HVAC Full frame
// template mockup" on 2026-11-28). A solid panel band edge to edge: the rating and "Based on N+
// verified reviews" when the client has a review badge, the first review large, up to two more under
// it, each with the name, then the town, source and date (lib/TownPage.tsx ReviewDetails) and its own
// link (lib/ReviewCardLink.tsx), and the link to all of the business's reviews. Only the client's
// real reviews; no reviews, no band. Edit paths use the ORIGINAL testimonials.items index. Every
// colour is a palette token.
//
// Paging (Xander, 2026-12-09): up to 12 reviews, ONE large review at a time on the band (it was one
// large and two small), every review in one place so the band never grows; numbered tabs 01 to 12
// between arrows pick which shows, a fade between them (lib/ReviewPager.tsx). Each review has the
// reviewer's initial avatar. The link to every review is a button under the tabs.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { ratingStars, reviewStars } from '@/lib/reviewStars';
import { ProfileReviewsLink, ReviewCardLink, linkedCard } from '@/lib/ReviewCardLink';
import { PAGER_WORDS, shownReviews } from '@/lib/sectionCaps';
import { PagedStack, PagerArrow, PagerRegion, ReviewAvatar, usePager } from '@/lib/ReviewPager';
import { reviewMeta } from '@/lib/serviceLinks';
import { ReviewDetails } from '@/lib/TownPage';

export const meta = {
  id: 'hvac-frame-reviews',
  category: 'testimonials',
  label: 'HVAC Full frame / Reviews',
  consumes: ['testimonials.eyebrow', 'testimonials.title', 'testimonials.items', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@/lib/editable', '@/lib/reviewStars', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@/lib/serviceLinks', '@/lib/TownPage', '@/lib/sectionCaps', '@/lib/ReviewPager', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** "Based on N+ verified reviews", as every template words it. */
const basedOn = (n: number | string) => `Based on ${n}+ verified reviews`;

export default function HvacFrameReviews({ content = CONTENT }: { content?: SiteContent }) {
  const { testimonials, extensions } = content;
  // One large review at a time, picked by its number (Xander, 2026-12-09). Up to 12.
  const items = shownReviews(testimonials.items);
  const pager = usePager(items.length);
  if (!items.length) return null;
  const badge = extensions.reviewBadge;
  const badgeStars = ratingStars(badge?.rating);
  const n = pager.index + 1;
  const stars = (t: (typeof items)[number]['t']) => {
    const k = reviewStars(t);
    return k ? <span className="tracking-[2px] text-[color:var(--star)]" aria-hidden="true">{'★'.repeat(k)}</span> : null;
  };
  const arrow = 'h-10 w-10 rounded-full border border-ruleInk text-onInk hover:bg-[color:color-mix(in_srgb,var(--on-ink)_12%,transparent)]';

  return (
    <section id="reviews" data-frame-panel="reviews" className="bg-inkPanel py-16 text-onInk lg:py-[112px]">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-6 xl:px-12">
        <PagerRegion pager={pager} from={n} to={n} of={items.length} className="xl:pr-[420px]">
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

          <PagedStack
            pager={pager}
            className="mt-10"
            pages={items.map(({ t, i }) => (
              <figure className={`relative m-0 flex h-full flex-col justify-center ${linkedCard(t)}`}>
                {stars(t)}
                <blockquote className="mt-3 font-heading text-[clamp(22px,2.4vw,34px)] font-medium leading-[1.3] tracking-[-0.015em]">
                  “<E p={`testimonials.items.${i}.q`}>{t.q}</E>”
                </blockquote>
                <figcaption className="mt-6 flex items-center gap-3.5 text-[14px] text-onInkSoft">
                  <ReviewAvatar name={t.a} size={44} />
                  <span className="min-w-0">
                    {t.a && <b className="block text-[15px] text-onInk"><E p={`testimonials.items.${i}.a`}>{t.a}</E></b>}
                    <ReviewDetails meta={reviewMeta(t)} className={t.a ? 'mt-0.5' : ''} link="text-onInk" />
                  </span>
                </figcaption>
                <ReviewCardLink review={t} className="mt-3 text-[14px] text-onInk" />
              </figure>
            ))}
          />

          {/* Numbered tabs (01, 02 ...) between the arrows; the shown one filled. */}
          {pager.many && (
            <div className="mt-10 flex items-center gap-3 border-t border-ruleInk pt-6">
              <PagerArrow dir="prev" onClick={pager.prev} size={16} className={arrow} />
              <div className="flex flex-1 flex-wrap gap-1.5">
                {items.map(({ t }, k) => (
                  <button
                    key={k}
                    type="button"
                    aria-label={PAGER_WORDS.show(t.a ?? '')}
                    aria-current={k === pager.index ? 'true' : undefined}
                    onClick={() => pager.go(k)}
                    className={`h-9 min-w-[40px] cursor-pointer rounded-[8px] px-2 font-heading text-[13.5px] font-semibold tabular-nums transition-colors duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--accent-2)] ${
                      k === pager.index ? 'bg-onInk text-ink' : 'text-onInkSoft hover:bg-[color:color-mix(in_srgb,var(--on-ink)_12%,transparent)] hover:text-onInk'
                    }`}
                  >
                    {String(k + 1).padStart(2, '0')}
                  </button>
                ))}
              </div>
              <PagerArrow dir="next" onClick={pager.next} size={16} className={arrow} />
            </div>
          )}
          <ProfileReviewsLink
            extensions={extensions}
            button
            wrap={pager.many ? 'mt-7' : 'mt-9'}
            className="rounded-[10px] bg-onInk px-5 py-3 text-[14.5px] text-ink hover:bg-[color:var(--accent-2)] hover:text-onInk"
          />
        </PagerRegion>
      </div>
    </section>
  );
}
