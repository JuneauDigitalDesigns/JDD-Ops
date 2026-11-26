/**
 * The intake's "Rating on record" Stars box (2026-11-26). It used to turn every keystroke into a
 * number and show that number back, so "4." became 4 and a decimal rating could not be typed at
 * all. Now the box keeps what is typed, and the badge stores the number it means.
 *
 * Pure and client-safe: components/wizard/intake/ReviewsStep.tsx draws it.
 */

/**
 * The rating a typed value means: 0 to 5, one decimal place ("4,7" and "4.70" are 4.7, "4.85" is
 * 4.9). A blank is null. Anything else, or out of range, is undefined: not a rating, so nothing
 * is stored and the badge keeps what it had.
 */
export function parseTypedRating(raw: string): number | null | undefined {
  const t = raw.trim().replace(',', '.');
  if (!t) return null;
  if (!/^\d*\.?\d*$/.test(t) || t === '.') return undefined;
  const n = Number(t);
  if (!Number.isFinite(n) || n < 0 || n > 5) return undefined;
  return Math.round(n * 10) / 10;
}

/**
 * What the Stars box shows. While what is typed means the stored rating ("4." for 4, "4.70" for
 * 4.7), it stays as typed; otherwise (the rating changed elsewhere, or after leaving the box) it is
 * the stored rating, or blank when there is none.
 */
export function ratingText(typed: string | null, stored: number | null | undefined): string {
  const shown = typeof stored === 'number' && Number.isFinite(stored) && stored > 0 ? String(stored) : '';
  if (typed === null) return shown;
  const meant = parseTypedRating(typed);
  if (meant === undefined) return typed; // mid-typing something that is not a rating yet
  // A 0 stores no rating (the badge draws none), so "0" on the way to "0.5" keeps too.
  return (meant || null) === (shown ? Number(shown) : null) ? typed : shown;
}
