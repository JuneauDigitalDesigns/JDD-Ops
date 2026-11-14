/**
 * A review's own star rating: a whole number from 1 to 5, or null when it has none.
 *
 * Never a default. Every review card used to fall back to five stars, so a review the client sent with
 * no rating (the portal wizard asks for none) showed five stars nobody gave (found by the intake
 * session, 2026-11-14). A card with no rating draws no stars row at all.
 *
 * BYTE-IDENTICAL in console/src/lib and template/src/lib (console/test/no-invented-stars.test.mjs).
 * No imports: catalog components use it in the Studio and in every client repo.
 */
export function reviewStars(review: unknown): number | null {
  const v = review && typeof review === 'object' ? (review as { stars?: unknown }).stars : undefined;
  if (typeof v !== 'number' || !Number.isFinite(v)) return null;
  const n = Math.round(v);
  return n >= 1 && n <= 5 ? n : null;
}
