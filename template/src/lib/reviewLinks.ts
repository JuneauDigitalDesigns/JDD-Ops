/**
 * Where a review section links: each review to the review itself, and the section to the
 * business's own reviews (its Google Business Profile). Xander approved the wording word for word:
 *
 *   R1  the section link:  "See all reviews on Google" when the link is Google's, else "See all reviews"
 *   R2  a card's cue:      "Read on Google" / "Read on Yelp" / "Read on Facebook" by the review's
 *                          source; "Read the review" for the client's own, "other" or none
 *   R3  a card's name:     "Read {author}'s review on Google" (Yelp, Facebook), or "Read {author}'s
 *                          review"; with no author, the R2 cue
 *
 * A link is only a real web address that points at something: http or https with a path. A bare
 * host ("https://maps.app.goo.gl/") is no link, because it opens Google Maps' front page, not the
 * review. A review or section without a link draws exactly what it drew before.
 *
 * BYTE-IDENTICAL in console/src/lib and template/src/lib (console/test/review-links.test.mjs).
 * No imports: catalog components use it in the Studio and in every client repo, and so do
 * lib/serviceLinks.ts (reviewMeta) and lib/ReviewCardLink.tsx (the link and the cue).
 */

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {});
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** The platforms a review can name. The client's own review and "other" name none. */
const SOURCE_NAMES: Record<string, string> = { google: 'Google', yelp: 'Yelp', facebook: 'Facebook' };

/** `url` when it is http(s) with a host and a path beyond "/", else null. */
function webLink(v: unknown): string | null {
  const url = str(v);
  if (!url || /\s/.test(url)) return null;
  let u: URL;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  if (!u.hostname.includes('.')) return null;
  if (u.pathname === '' || u.pathname === '/') return null;
  return url;
}

/** The link to the review itself: its `sourceUrl` when that is a real link, else null. */
export function reviewLinkFor(review: unknown): string | null {
  return webLink(obj(review).sourceUrl);
}

/** True for a Google address: google.com and its subdomains, and Google's short links. */
export function isGoogleUrl(url: unknown): boolean {
  let host = '';
  try { host = new URL(str(url)).hostname.toLowerCase().replace(/\.$/, ''); } catch { return false; }
  return host === 'google.com' || host.endsWith('.google.com') || ['maps.app.goo.gl', 'goo.gl', 'g.page', 'g.co'].includes(host);
}

/**
 * The link to all of the business's reviews: the rating badge's own link first, else the Google
 * Business Profile in `extensions.profiles` (never a Google search page, which the footers refuse
 * too). Null when neither is a real link; the section then draws no link.
 */
export function profileReviewsLink(extensions: unknown): string | null {
  const x = obj(extensions);
  const badge = webLink(obj(x.reviewBadge).url);
  if (badge) return badge;
  const profiles = Array.isArray(x.profiles) ? x.profiles : [];
  for (const raw of profiles) {
    const p = obj(raw);
    if (str(p.kind) !== 'google') continue;
    const url = webLink(p.url);
    if (!url) continue;
    const u = new URL(url);
    if (/(^|\.)google\.[a-z.]+$/i.test(u.hostname) && u.pathname.startsWith('/search')) continue;
    return url;
  }
  return null;
}

/** R1: the section link's words. */
export function profileLinkText(url: unknown): string {
  return isGoogleUrl(url) ? 'See all reviews on Google' : 'See all reviews';
}

/** The platform's name for a review's `source` ("Google"), or '' for the client's own, "other" or none. */
function sourceName(review: unknown): string {
  return SOURCE_NAMES[str(obj(review).source).toLowerCase()] ?? '';
}

/** R2: the cue on a review card. */
export function reviewCue(review: unknown): string {
  const name = sourceName(review);
  return name ? `Read on ${name}` : 'Read the review';
}

/** R3: the card link's accessible name. */
export function reviewLinkLabel(review: unknown): string {
  const author = str(obj(review).a);
  if (!author) return reviewCue(review);
  const name = sourceName(review);
  return name ? `Read ${author}'s review on ${name}` : `Read ${author}'s review`;
}
