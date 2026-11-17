/**
 * Stock photos for a lead's site preview (Xander, 2026-11-18): when a lead has no photos of its own,
 * the preview shows an Unsplash photo of its trade instead of the template's generic placeholder.
 *
 * Unsplash's rules, followed here (unsplash.com/documentation and its API guidelines, read 2026-11-18):
 *   - hotlink the URLs the API returns (`urls.*`); resizing `urls.raw` with w/q/fit/auto is the
 *     documented way, and the `ixid` parameter on it must be kept;
 *   - call the photo's download endpoint when one is picked (lib/unsplash.ts);
 *   - credit "Photo by {name} on Unsplash", the name linked to the photographer's profile and
 *     "Unsplash" to its home page, each with `?utm_source={app}&utm_medium=referral`.
 *
 * One search per pick: the pick is stored on the lead (`stockPhoto`), and a new search runs only
 * when the search term changes (the lead's services or trade). PREVIEW ONLY: a stock photo is never
 * a client's image, never in an export, the close carryover or the Studio.
 *
 * Pure and client-safe.
 */

import type { LeadStockPhoto, QueuedLead } from './leadTypes';
import { leadFacts } from './leadFacts';
import { LEAD_TRADE_VERTICALS } from './leadTypes';

/** A search term per trade, tuned for Unsplash: "hvac" finds mostly electricians there. */
export const TRADE_QUERY: Record<string, string> = {
  hvac: 'air conditioner repair',
  roofing: 'roof repair',
  plumbing: 'plumber',
  'lawn-care': 'lawn mowing',
  'car-detailing': 'car detailing',
};

/** Words that search badly on Unsplash, spelled out. */
const TUNE: [RegExp, string][] = [
  [/\b(a\/c|ac|hvac)\b/gi, 'air conditioner'],
];

/**
 * The lead's trade, by the preview's own rule (the first trade chip with a template, else HVAC). Kept
 * here rather than imported: the API route reads this file, and nothing that saves or exports may
 * import the preview builder (test/lead-sales-ui.test.mjs). test/preview-stock-photos.test.mjs holds
 * the two to the same answer.
 */
export function stockTrade(lead: Pick<QueuedLead, 'trades' | 'trade'>): string {
  for (const t of lead.trades ?? []) {
    if (t?.kind === 'vertical' && (LEAD_TRADE_VERTICALS as readonly string[]).includes(t.id)) return t.id;
  }
  if (!lead.trades) {
    const raw = (lead.trade ?? '').trim().toLowerCase().replace(/\s+/g, '-');
    if ((LEAD_TRADE_VERTICALS as readonly string[]).includes(raw)) return raw;
  }
  return 'hvac';
}

/** The search for a lead: its first service, tuned, else its trade's term. */
export function stockQuery(lead: QueuedLead): string {
  const first = leadFacts(lead).services[0]?.value?.trim();
  if (first) {
    let q = first.toLowerCase();
    for (const [re, to] of TUNE) q = q.replace(re, to);
    return q.replace(/[^a-z0-9 '-]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  return TRADE_QUERY[stockTrade(lead)] ?? 'home repair';
}

/** A lead whose preview wants a stock photo: none of its own, and no pick for today's search. */
export function needsStockPhoto(lead: QueuedLead): boolean {
  if (leadFacts(lead).photos.length > 0) return false;
  return !lead.stockPhoto || lead.stockPhoto.query !== stockQuery(lead);
}

/** One Unsplash search result, as far as this file reads it. */
export interface UnsplashResult {
  id?: unknown;
  width?: unknown;
  height?: unknown;
  alt_description?: unknown;
  description?: unknown;
  premium?: unknown;
  plus?: unknown;
  urls?: { raw?: unknown; regular?: unknown };
  links?: { download_location?: unknown };
  user?: { name?: unknown; links?: { html?: unknown } };
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const UNSPLASH_IMAGE_HOST = /^https:\/\/images\.unsplash\.com\//;

/**
 * The results we may use: free photos only (Unsplash+ / premium are paid, and aren't documented in
 * the API, so anything flagged or not served from images.unsplash.com is skipped), with an id, an
 * image and a photographer to credit.
 */
export function usableResults(results: UnsplashResult[]): UnsplashResult[] {
  return results.filter(
    (r) =>
      str(r.id) &&
      r.premium !== true &&
      r.plus !== true &&
      UNSPLASH_IMAGE_HOST.test(str(r.urls?.raw)) &&
      str(r.user?.name) &&
      /^https:\/\/(www\.)?unsplash\.com\/@/.test(str(r.user?.links?.html).replace(/^http:/, 'https:')),
  );
}

/** A random pick from the first 12 usable results. `rand` is Math.random unless a test passes one. */
export function pickResult(results: UnsplashResult[], rand: () => number = Math.random): UnsplashResult | null {
  const pool = usableResults(results).slice(0, 12);
  if (!pool.length) return null;
  return pool[Math.min(pool.length - 1, Math.floor(rand() * pool.length))];
}

/** urls.raw sized for a hero; the ixid on it is kept, as Unsplash requires. */
export function heroUrl(raw: string): string {
  return `${raw}${raw.includes('?') ? '&' : '?'}w=1600&q=80&fit=crop&auto=format`;
}

/** The photo's download event endpoint: its own link, else the documented /photos/{id}/download. */
export function downloadLocation(r: UnsplashResult): string {
  const own = str(r.links?.download_location);
  if (/^https:\/\/api\.unsplash\.com\//.test(own)) return own;
  return `https://api.unsplash.com/photos/${encodeURIComponent(str(r.id))}/download`;
}

/** What the lead stores for a pick. */
export function toStockPhoto(r: UnsplashResult, query: string, utmSource: string, now = Date.now()): LeadStockPhoto {
  return {
    source: 'unsplash',
    id: str(r.id),
    url: heroUrl(str(r.urls?.raw)),
    alt: str(r.alt_description) || str(r.description) || query,
    width: Number(r.width) || 0,
    height: Number(r.height) || 0,
    photographer: str(r.user?.name),
    photographerUrl: str(r.user?.links?.html).replace(/^http:/, 'https:'),
    utmSource,
    query,
    pickedAt: now,
  };
}

const utm = (url: string, source: string) =>
  `${url}${url.includes('?') ? '&' : '?'}utm_source=${encodeURIComponent(source)}&utm_medium=referral`;

/** The credit's two links, each with Unsplash's UTM parameters. */
export function creditLinks(p: Pick<LeadStockPhoto, 'photographerUrl' | 'utmSource'>): { photographer: string; unsplash: string } {
  return { photographer: utm(p.photographerUrl, p.utmSource), unsplash: utm('https://unsplash.com/', p.utmSource) };
}

/** NEW 2026-11-18, for Xander's read: the credit's words around the two links. */
export const STOCK_CREDIT = { before: 'Photo by', middle: 'on', site: 'Unsplash' } as const;

/** The default UTM source, until UNSPLASH_APP_NAME names the app Xander registers. */
export const DEFAULT_UTM_SOURCE = 'jdd_console';
