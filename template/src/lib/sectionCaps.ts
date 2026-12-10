/**
 * How much of a long list a section shows, so the home page never grows with the client's data
 * (Xander, 2026-12-09, per-template plan approved the same day):
 *
 *   - Reviews: at most REVIEWS_MAX real reviews, paged in place (lib/ReviewPager.tsx). A section
 *     is as tall as its tallest page whatever the count.
 *   - Services on the HOME page: at most HOME_SERVICES[component] of them, then a button to
 *     /services (lib/SeeAllServices.tsx). The Services page itself lists every service; only the
 *     home page's section is handed `home` (wirePages and the Studio, via sectionSlugAttrs).
 *   - Avatars: a circle with the reviewer's first initial, its colour picked steadily from the
 *     name (one of AVATAR_HUES hues turned from the palette's accent at a fixed darkness, so the
 *     letter on it always passes contrast and the colours follow the palette).
 *
 * Words marked DRAFT are new and wait for Xander's sign-off.
 *
 * BYTE-IDENTICAL in console/src/lib and template/src/lib (console/test/section-caps.test.mjs).
 * No imports: catalog components use it in the Studio and in every client repo.
 */

/** The most reviews any review section shows. */
export const REVIEWS_MAX = 12;

/** The most services each template's services section shows on the home page. */
export const HOME_SERVICES: Readonly<Record<string, number>> = {
  HvacServices: 6,
  HvacFrameServices: 6,
  RoofingServices: 6,
  RoofingHorizonServices: 6,
  LawnServices: 6,
  LawnPlanBarServices: 6,
  PlumbingServices: 6,
  PlumbingDeskServices: 6,
  DetailServices: 6,
  DetailLanesServices: 4,
  WashServices: 8,
};

/** DRAFT words (Xander to approve). The aria words are heard, not seen. */
export const PAGER_WORDS = {
  region: 'Reviews',
  previous: 'Previous reviews',
  next: 'Next reviews',
  /** "Reviews 4 to 6 of 12" (heard), or "Review 2 of 12" for a one-review page. */
  heard: (from: number, to: number, of: number) => (from === to ? `Review ${from} of ${of}` : `Reviews ${from} to ${to} of ${of}`),
  /** Seen on a template whose pager buttons carry words (Lawn Plan bar). */
  previousShort: 'Previous',
  nextShort: 'Next',
  /** "Page 1 of 4" (seen) */
  page: (n: number, of: number) => `Page ${n} of ${of}`,
  /** A reviewer tab: "Show Dana P.'s review". */
  show: (name: string) => (name.trim() ? `Show ${name.trim()}'s review` : 'Show this review'),
  /** "See all 15 services" */
  allServices: (n: number) => `See all ${n} services`,
} as const;

type Json = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** One shown review with its ORIGINAL testimonials.items index (for `<E p>` edit paths). */
export type ShownReview<T> = { t: T; i: number };

/** The reviews a section shows: the real ones (with words), in order, at most REVIEWS_MAX. */
export function shownReviews<T>(items: readonly T[] | null | undefined): ShownReview<T>[] {
  const out: ShownReview<T>[] = [];
  (Array.isArray(items) ? items : []).forEach((t, i) => {
    if (out.length < REVIEWS_MAX && str((t as Json | null)?.q)) out.push({ t, i });
  });
  return out;
}

/** `list` cut into pages of `size` (at least 1), in order. */
export function chunk<T>(list: readonly T[], size: number): T[][] {
  const n = Math.max(1, Math.floor(size));
  const out: T[][] = [];
  for (let k = 0; k < list.length; k += n) out.push(list.slice(k, k + n));
  return out;
}

/** The services a services section shows: all of them, or on the home page the first `cap`;
 *  `more` is the full count when some are left for /services, else 0. */
export function homeServices<T>(refs: readonly T[], cap: number, home: boolean): { shown: T[]; more: number } {
  if (!home || refs.length <= cap) return { shown: refs.slice(), more: 0 };
  return { shown: refs.slice(0, cap), more: refs.length };
}

/** The colours an avatar can take. */
export const AVATAR_HUES = 8;

/** The reviewer's first name, lowercased: what picks the colour. */
function firstName(name: unknown): string {
  return str(name).split(/\s+/)[0]?.toLowerCase() ?? '';
}

/** The first letter of the reviewer's name, upper case; '?' when the name has no letter. */
export function avatarInitial(name: unknown): string {
  const m = str(name).match(/\p{L}|\p{N}/u);
  return m ? m[0].toLocaleUpperCase() : '?';
}

/** Which of the AVATAR_HUES colours a name gets: the same name always the same one. */
export function avatarSlot(name: unknown): number {
  let h = 7;
  for (const ch of firstName(name)) h = (h * 31 + (ch.codePointAt(0) ?? 0)) % 100003;
  return h % AVATAR_HUES;
}

/**
 * The avatar's colour: the palette accent's hue turned by the name's slot, at a fixed darkness
 * (OKLCH lightness 0.48, so a light letter on it is above 4.5:1 for every hue) and a modest
 * chroma. A palette token by derivation, never a fixed hex; it follows the palette picker.
 */
export function avatarColor(name: unknown): string {
  const turn = avatarSlot(name) * (360 / AVATAR_HUES);
  return `oklch(from var(--accent) 0.48 0.11 calc(h + ${turn}))`;
}
