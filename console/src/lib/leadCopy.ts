/**
 * One-click copies on the lead card (Xander, 2026-11-18): what each copy button puts on the
 * clipboard. Like the phone's copy, they change nothing and send nothing, so they are not in the
 * lead's activity (test/lead-activity-coverage.test.mjs names them).
 *
 * Pure and client-safe.
 */
import { formatRating } from './cold-call-script';

/** NEW UI strings (2026-11-18): each copy button's name, for its tooltip and screen readers. */
export const COPY_UI = {
  business: 'Copy business name',
  email: 'Copy email',
  rating: 'Copy rating',
  reviews: 'Copy review count',
  value: (shown: string) => `Copy ${shown}`,
} as const;

/** The rating as its box shows it: "4.8", or "5" for a whole one; null when there is none. */
export const ratingCopy = (r: number | undefined | null): string | null => formatRating(r);

/** The review count as a bare whole number: "127", no separators and no word. */
export function reviewCountCopy(n: number | undefined | null): string | null {
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? String(Math.trunc(n)) : null;
}

/** A town without its comma and two-letter state: "Kissimmee, FL" → "Kissimmee". Anything else as it is. */
export function townCopy(town: string): string {
  return town.trim().replace(/\s*,\s*[A-Za-z]{2}$/, '').trim();
}

/** A trade chip copies its label as shown. */
export const tradeCopy = (label: string): string => label.trim();
