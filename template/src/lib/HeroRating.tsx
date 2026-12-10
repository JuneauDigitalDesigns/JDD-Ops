'use client';
// The Google rating line every hero carries (Xander, 2026-12-09: "every hero should mention the
// Google rating and reviews and have a link to the Google business profile ... small, but
// noticeable and not too big").
//
//   <HeroRating extensions={...} tone="onInk" />    the stars, the rating and the count, as one line
//   <RatingLink extensions={...} className="...">   a hero's own rating pill (HVAC, Lawn, Lawn Plan
//     ...the pill's own words...                    bar), kept as it was approved, made the link
//   </RatingLink>
//
// It draws only the business's real rating (`extensions.reviewBadge.rating`, 1 to 5 after rounding):
// no rating, nothing at all, never a default (lib/reviewStars.ts). It links where the reviews
// section's "See all reviews" links (lib/reviewLinks.ts `profileReviewsLink`: the badge's own link,
// else the Google Business Profile), in a new tab. With no real link it is the same line as text.
// In the Studio's editing preview (useEditing) it is never a link, as lib/ReviewCardLink.tsx.
//
// Words (HERO_RATING_WORDS) are a DRAFT for Xander. "Google" is said only when the link is
// Google's, the rule R1 already follows ("See all reviews on Google").
//
// No drawn graphics: the stars are the ★ glyph in the fixed --star semantic, the arrow is the icon
// set's. Colours come from the hero (`tone` picks on-ink or ink greys).
//
// BYTE-IDENTICAL in console/src/lib and template/src/lib (console/test/hero-rating.test.mjs).
import type { CSSProperties, ReactNode } from 'react';
import { ArrowUpRight } from '@phosphor-icons/react';
import { useEditing } from '@/lib/editable';
import { isGoogleUrl, profileReviewsLink } from '@/lib/reviewLinks';
import { ratingStars } from '@/lib/reviewStars';

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {});

/** DRAFT wording, awaiting Xander's sign-off. */
export const HERO_RATING_WORDS = {
  /** After the rating: "from 340+ Google reviews", or "from 340+ reviews" when the link isn't Google's. */
  count: (n: number, google: boolean) => `from ${n}+ ${google ? 'Google reviews' : 'reviews'}`,
  /** Read after the rating by a screen reader, which skips the stars. */
  outOf: 'out of 5',
} as const;

export type HeroRatingFacts = {
  /** "4.9", "5.0". */
  rating: string;
  /** A whole number above zero, or null when the badge has none. */
  count: number | null;
  stars: { filled: number; empty: number };
  /** Where the line links, or null: then it is text. */
  href: string | null;
  google: boolean;
};

/** What the line shows, or null when the business has no real rating. */
export function heroRating(extensions: unknown): HeroRatingFacts | null {
  const badge = obj(obj(extensions).reviewBadge);
  const rating = badge.rating;
  const stars = ratingStars(rating);
  if (!stars || typeof rating !== 'number' || rating > 5) return null;
  const n = badge.count;
  const count = typeof n === 'number' && Number.isFinite(n) && n >= 1 ? Math.floor(n) : null;
  const href = profileReviewsLink(extensions);
  return { rating: rating.toFixed(1), count, stars, href, google: href ? isGoogleUrl(href) : false };
}

const LINK = 'group/rating';

/**
 * A hero's rating, as a link to the reviews when there is one. Draws nothing without a real
 * rating, so a hero can drop it in unguarded. The arrow shows only with a link (also in the editor,
 * which shows the line as it will look, minus the link).
 */
export function RatingLink({ extensions, className = '', style, children }: { extensions: unknown; className?: string; style?: CSSProperties; children: ReactNode }) {
  const editing = useEditing();
  const facts = heroRating(extensions);
  if (!facts) return null;
  const arrow = facts.href ? <ArrowUpRight size={13} weight="bold" className="shrink-0 opacity-80" aria-hidden="true" /> : null;
  if (!facts.href || editing) {
    return <span data-hero-rating="" className={className} style={style}>{children}{arrow}</span>;
  }
  return (
    <a data-hero-rating="" href={facts.href} target="_blank" rel="noopener nofollow" className={`${LINK} ${className}`} style={style}>
      {children}
      {arrow}
    </a>
  );
}

/** The rating's stars: the real rating rounded, the rest of five faded. */
export function RatingStars({ extensions, className = '' }: { extensions: unknown; className?: string }) {
  const facts = heroRating(extensions);
  if (!facts) return null;
  return (
    <span className={`tracking-[1.5px] text-[color:var(--star)] ${className}`} aria-hidden="true">
      {'★'.repeat(facts.stars.filled)}
      <span className="opacity-25">{'★'.repeat(facts.stars.empty)}</span>
    </span>
  );
}

/**
 * The one-line rating for a hero that had none: stars, 4.9, from 340+ Google reviews, then the link arrow.
 * `tone` is the ground it sits on: "onInk" (a dark band or photo) or "onLight".
 */
export function HeroRating({ extensions, tone, className = '' }: { extensions: unknown; tone: 'onInk' | 'onLight'; className?: string }) {
  const facts = heroRating(extensions);
  if (!facts) return null;
  const strong = tone === 'onInk' ? 'text-onInk' : 'text-ink';
  const soft = tone === 'onInk' ? 'text-onInkSoft' : 'text-inkSoft';
  return (
    <RatingLink
      extensions={extensions}
      className={`inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] font-semibold leading-[1.3] ${soft} ${className}`}
    >
      <RatingStars extensions={extensions} className="text-[15px]" />
      <span className={`font-bold ${strong}`}>
        {facts.rating}
        <span className="sr-only"> {HERO_RATING_WORDS.outOf}</span>
      </span>
      {facts.count !== null && (
        <span className="underline-offset-[3px] group-hover/rating:underline group-focus-visible/rating:underline">
          {HERO_RATING_WORDS.count(facts.count, facts.google)}
        </span>
      )}
    </RatingLink>
  );
}
