/**
 * The lead card's Google rating and review count, drawn like Google's (2026-11-16): five stars that
 * set the rating, the number beside them to type a precise one, then "· 128 reviews" with arrows to
 * step the count. Pure and client-safe: components/leads/GoogleRatingField.tsx draws it.
 *
 * The save rules are the card's, unchanged (lib/cold-call-script.ts, lib/leadSalesInput.ts):
 *   - a blank never saves: the stored value comes back;
 *   - an invalid value is refused, never saved;
 *   - only a value that differs from the stored one is sent.
 * The Script tab fills from the same two fields.
 */

import { isGoogleRating, isGoogleReviewCount, parseGoogleRating, parseGoogleReviewCount } from './cold-call-script';

/** NEW UI strings (2026-11-16). */
export const RATING_UI = {
  label: 'Google rating and reviews',
  group: 'Google rating',
  setStars: (n: number) => `Set rating to ${n} ${n === 1 ? 'star' : 'stars'}`,
  ratingInput: 'Google rating, 1 to 5',
  countInput: 'Google reviews',
  more: 'One more review',
  fewer: 'One fewer review',
  reviews: (n: number | null) => (n === 1 ? 'review' : 'reviews'),
  badRating: 'A rating is 1 to 5, like 4.7.',
  badCount: 'A whole number, 0 or more.',
} as const;

/** How much of star `i` (1 to 5) is filled for a rating: 0, 1, or the fraction for 4.7's fifth star. */
export function starFill(rating: number | null | undefined, i: number): number {
  if (typeof rating !== 'number' || !Number.isFinite(rating)) return 0;
  return Math.max(0, Math.min(1, Math.round((rating - (i - 1)) * 100) / 100));
}

/** The value arrow keys move to from `current` on the star group: whole stars, 1 to 5. */
export function stepStars(current: number | null | undefined, key: string): number | null {
  const base = typeof current === 'number' && isGoogleRating(current) ? current : 0;
  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return Math.min(5, Math.floor(base) + 1);
    case 'ArrowLeft':
    case 'ArrowDown':
      return Math.max(1, Math.ceil(base) - 1);
    case 'Home':
      return 1;
    case 'End':
      return 5;
    default:
      return null;
  }
}

/** One step of the review count's arrows: whole numbers, never below 0. A blank starts at 0. */
export function stepReviewCount(current: number | null | undefined, delta: 1 | -1): number {
  const base = typeof current === 'number' && isGoogleReviewCount(current) ? current : 0;
  return Math.max(0, base + delta);
}

export type Commit = { kind: 'save'; value: number } | { kind: 'keep' } | { kind: 'refuse' };

/** What leaving the rating box does with what was typed. */
export function commitRating(draft: string, stored: number | null | undefined): Commit {
  if (!draft.trim()) return { kind: 'keep' };
  const v = parseGoogleRating(draft);
  if (v === null) return { kind: 'refuse' };
  return v === stored ? { kind: 'keep' } : { kind: 'save', value: v };
}

/** What leaving the review count box (or an arrow) does with what was typed. */
export function commitReviewCount(draft: string, stored: number | null | undefined): Commit {
  if (!draft.trim()) return { kind: 'keep' };
  const v = parseGoogleReviewCount(draft);
  if (v === null) return { kind: 'refuse' };
  return v === stored ? { kind: 'keep' } : { kind: 'save', value: v };
}
