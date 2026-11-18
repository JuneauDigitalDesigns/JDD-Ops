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
  'pressure-washing': 'pressure washing', // W64
};

/**
 * What a result's own description must name for its trade, matched at the start of a word ("mow"
 * covers "mowing"). Recorded searches (test/fixtures/unsplash/, 2026-11-18) showed why: the first 12
 * for "plumber" included "a man wearing a hard hat and holding a gun", "car detailing" was mostly
 * plain cars, and "air conditioner repair" had a solar panel, a phone and a window. Only the trade's
 * words count, never the search's, so a service like "gutter guards" can't let in a security guard.
 * A result with no description is skipped. With nothing on subject, the preview keeps its placeholders.
 */
export const TRADE_SUBJECT: Record<string, string[]> = {
  hvac: ['air condition', 'hvac', 'heat pump', 'furnace', 'condenser', 'thermostat', 'duct'],
  roofing: ['roof', 'shingle', 'gutter'],
  plumbing: ['plumb', 'pipe', 'faucet', 'sink', 'water heater', 'drain', 'toilet', 'valve'],
  'lawn-care': ['lawn', 'mow', 'grass', 'yard', 'turf', 'hedge'],
  'car-detailing': ['wash', 'wax', 'polish', 'detail', 'sponge', 'splash', 'clean', 'foam'],
  // W64 (Xander, 2026-11-18): kept only when the description says pressure, power wash or washing.
  'pressure-washing': ['pressure', 'power wash', 'washing'],
};

/** The lead's subject test: its trade's words, as one case-insensitive pattern. */
export function stockSubject(lead: Pick<QueuedLead, 'trades' | 'trade'>): RegExp {
  const words = TRADE_SUBJECT[stockTrade(lead)] ?? TRADE_SUBJECT.hvac;
  return new RegExp(`\\b(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'i');
}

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
  // A hero photo chosen in the board's Site preview (2026-11-18) replaces the Unsplash pick: no search.
  if (lead.previewPhotos?.hero) return false;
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
  asset_type?: unknown;
  sponsorship?: unknown;
  urls?: { raw?: unknown; regular?: unknown };
  links?: { download_location?: unknown };
  user?: { name?: unknown; links?: { html?: unknown } };
}

const str = (v: unknown) => (typeof v === 'string' ? v : '');
const UNSPLASH_IMAGE_HOST = /^https:\/\/images\.unsplash\.com\//;

/**
 * The results we may use: free photos only, with an id, an image and a photographer to credit.
 * Unsplash+ isn't documented in the API, and the recorded searches carry no `premium` or `plus`
 * field at all, only `asset_type: "photo"` and `sponsorship: null`. So anything flagged premium or
 * plus, sponsored, not a photo, or not served from images.unsplash.com is skipped.
 */
export function usableResults(results: UnsplashResult[]): UnsplashResult[] {
  return results.filter(
    (r) =>
      str(r.id) &&
      r.premium !== true &&
      r.plus !== true &&
      (r.asset_type === undefined || r.asset_type === 'photo') &&
      (r.sponsorship === undefined || r.sponsorship === null) &&
      UNSPLASH_IMAGE_HOST.test(str(r.urls?.raw)) &&
      str(r.user?.name) &&
      /^https:\/\/(www\.)?unsplash\.com\/@/.test(str(r.user?.links?.html).replace(/^http:/, 'https:')),
  );
}

/**
 * A random pick from the first 12 results that are usable and, given a subject, on it. `rand` is
 * Math.random unless a test passes one.
 */
export function pickResult(
  results: UnsplashResult[],
  rand: () => number = Math.random,
  subject?: RegExp,
): UnsplashResult | null {
  const pool = usableResults(results.slice(0, 12)).filter(
    (r) => !subject || subject.test(`${str(r.alt_description)} ${str(r.description)}`),
  );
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

/**
 * The credit's words around the two links, Unsplash's own wording, and the hidden label of the "i"
 * icon that shows them (Xander, 2026-11-18: an icon on the photo, not a visible pill).
 */
export const STOCK_CREDIT = { before: 'Photo by', middle: 'on', site: 'Unsplash', label: 'Photo credit' } as const;

/** The photo's address without its sizing: how the preview finds it on the page at any size. */
export function stockPhotoBase(url: string): string {
  return url.split('?')[0];
}

/** The "i" icon: its size and its inset from the photo's bottom-left corner, in px. */
export const CREDIT_ICON = { size: 22, inset: 10 } as const;

/**
 * Where the icon sits: the photo's bottom-left corner, inset, in the same coordinates as `box`.
 * Not the right: the console's Colors tab is fixed half-way down the right edge, and the hero's
 * bottom-right corner passed under it while scrolling (seen in the browser, 2026-11-18).
 */
export function creditIconSpot(box: { left: number; top: number; width: number; height: number }): { left: number; top: number } {
  return {
    left: Math.max(0, box.left + CREDIT_ICON.inset),
    top: Math.max(0, box.top + box.height - CREDIT_ICON.inset - CREDIT_ICON.size),
  };
}

/** The default UTM source, until UNSPLASH_APP_NAME names the app Xander registers. */
export const DEFAULT_UTM_SOURCE = 'jdd_console';
