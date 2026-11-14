/**
 * Photos from a lead's own website, kept only when they are reliably good (sales tool, 2026-11-14).
 *
 * Two stages:
 *   1. `photoCandidates(html, pageUrl)`: every image a page names (img src/srcset/lazy-load
 *      attributes, picture sources, og:image, inline background images), absolute, deduped, minus
 *      anything whose URL or declared size already says logo, icon, sprite, badge, social button
 *      or thumbnail. Cheap, no network.
 *   2. `checkPhoto(buf, contentType)`: the downloaded bytes must be a real photo:
 *        - served as JPEG, PNG, WebP or AVIF, and the bytes say the same (lib/uploadCheck sniffImage);
 *        - at least MIN_LONG_SIDE px on the long side and MIN_SHORT_SIDE on the short, aspect no
 *          wider than MAX_ASPECT either way, at least MIN_BYTES on disk;
 *        - no transparency (a cut-out or a logo);
 *        - photo-like: many distinct colours and a spread of tones (a logo, an icon, a flat graphic
 *          or a screenshot of text has few);
 *        - sharp somewhere: the sharpest region of the frame has real edge detail (a blurry or an
 *          upscaled-thumbnail image has none).
 *
 * The thresholds were set on synthetic images and the console's own logo (2026-11-14), not yet on
 * a set of real trade-business sites; they err towards refusing. The scan returns NO photos rather
 * than doubtful ones (lib/leadScan.ts).
 *
 * No `server-only`, so the tests call the real functions. Only server code imports it (sharp).
 */
import sharp from 'sharp';
import { MAX_INPUT_PIXELS } from '@/lib/image-encode';
import { sniffImage } from '@/lib/uploadCheck';

export const MIN_LONG_SIDE = 1000;
export const MIN_SHORT_SIDE = 500;
export const MAX_ASPECT = 2.4;
export const MIN_BYTES = 40 * 1024;
export const MAX_BYTES = 15 * 1024 * 1024;
/** Distinct colours (5 bits a channel) in a 64x64 thumbnail. A photo has hundreds. */
export const MIN_COLOURS = 400;
/** Shannon entropy of the grey histogram, bits. Flat graphics sit near 2, photos near 6+. */
export const MIN_ENTROPY = 5;
/** Laplacian standard deviation of the sharpest 1/16 of the frame, measured at 768px. */
export const MIN_SHARPNESS = 6;

const TYPES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/pjpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/avif': '.avif',
};

export interface PhotoCandidate {
  url: string;
  alt: string;
}

export type { PhotoRejectReason } from '@/lib/leadTypes';
import type { PhotoRejectReason } from '@/lib/leadTypes';

export type PhotoCheck =
  | { ok: true; width: number; height: number; contentType: string; ext: string }
  | { ok: false; reason: PhotoRejectReason };

// ── Stage 1: candidates from HTML ───────────────────────────────────────────

/** URL words that mean "not a photo of the work". Matched on the path, as whole-ish words. */
const NOT_A_PHOTO =
  /(^|[\/_.\-])(logos?|icons?|sprites?|favicons?|avatars?|badges?|emojis?|spinners?|loaders?|loading|placeholders?|pixel|tracking|seals?|awards?|buttons?|btn|arrows?|social|facebook|instagram|twitter|linkedin|youtube|pinterest|tiktok|yelp|bbb|google|gravatar|thumbs?|thumbnails?|stars?|ratings?|payment|visa|mastercard|paypal|qr|map|maps|captcha)([\/_.\-]|\d|$)/i;
const BAD_EXT = /\.(svg|gif|ico|bmp|tiff?)(\?|#|$)/i;
/** WordPress-style size suffix, "-150x150.jpg". */
const WP_SIZE = /-(\d{2,4})x(\d{2,4})\.(jpe?g|png|webp|avif)(\?|#|$)/i;

function attr(tag: string, name: string): string {
  const m = new RegExp(`\\s${name}\\s*=\\s*("([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag);
  return decodeEntities((m?.[2] ?? m?.[3] ?? m?.[4] ?? '').trim());
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

/** The largest candidate in a srcset ("a.jpg 640w, b.jpg 1600w" or "1x/2x"), or ''. */
export function largestInSrcset(srcset: string): string {
  let best = '';
  let bestScore = -1;
  for (const part of srcset.split(/,\s+(?=\S)/)) {
    const [url, desc = ''] = part.trim().split(/\s+/);
    if (!url) continue;
    const m = /^(\d+(?:\.\d+)?)([wx])$/.exec(desc);
    const score = m ? Number(m[1]) * (m[2] === 'x' ? 1000 : 1) : 0;
    if (score > bestScore) { best = url; bestScore = score; }
  }
  return best;
}

/**
 * The absolute http(s) URL an image source names, or null to skip it entirely: inline (data:),
 * blob: and any other scheme. A skipped source is neither a candidate nor refused, so it never
 * shows as left out.
 *
 * CSS in a style attribute quotes its url() with &quot; or &#39;, so after decoding a source can
 * arrive wrapped in quotes (sometimes backslash-escaped). Those are stripped first, so `new URL`
 * reads the real scheme and the http(s) check skips everything else. Left on, `"data:…` resolved
 * as a relative path on the site, was fetched, and showed as a photo that wouldn't load (found in
 * the UI click-through, 2026-11-14).
 */
function absolute(raw: string, base: string): string | null {
  const s = raw.trim().replace(/^(?:\\?["'])+|(?:\\?["'])+$/g, '').trim();
  if (!s) return null;
  try {
    const u = new URL(s, base);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
    u.hash = '';
    return u.toString();
  } catch {
    return null;
  }
}

/** False when the URL alone says this is not a usable photo. */
export function plausiblePhotoUrl(url: string): boolean {
  let path: string;
  try {
    path = decodeURIComponent(new URL(url).pathname);
  } catch {
    return false;
  }
  if (BAD_EXT.test(path)) return false;
  if (NOT_A_PHOTO.test(path)) return false;
  const wp = WP_SIZE.exec(path);
  if (wp && Math.max(Number(wp[1]), Number(wp[2])) < MIN_LONG_SIDE) return false;
  return true;
}

/** Every plausible photo a page names, in page order, deduped. */
export function photoCandidates(html: string, pageUrl: string): PhotoCandidate[] {
  return scanImages(html, pageUrl).candidates;
}

/** The plausible photos, and the image URLs refused on sight (logo, icon, badge, thumbnail, SVG). */
export function scanImages(html: string, pageUrl: string): { candidates: PhotoCandidate[]; refused: string[] } {
  const out: PhotoCandidate[] = [];
  const refused: string[] = [];
  const seen = new Set<string>();
  const add = (raw: string, alt: string) => {
    const url = absolute(raw, pageUrl);
    if (!url || seen.has(url)) return;
    seen.add(url);
    if (!plausiblePhotoUrl(url)) {
      refused.push(url);
      return;
    }
    out.push({ url, alt: alt.replace(/\s+/g, ' ').trim().slice(0, 200) });
  };

  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0];
    const prop = (attr(tag, 'property') || attr(tag, 'name')).toLowerCase();
    if (prop === 'og:image' || prop === 'og:image:url' || prop === 'twitter:image') add(attr(tag, 'content'), '');
  }
  for (const m of html.matchAll(/<(img|source)\b[^>]*>/gi)) {
    const tag = m[0];
    const alt = m[1].toLowerCase() === 'img' ? attr(tag, 'alt') : '';
    // Declared tiny on both sides: an icon, whatever its file says.
    const w = Number(attr(tag, 'width'));
    const h = Number(attr(tag, 'height'));
    const declaredSmall = w > 0 && h > 0 && Math.max(w, h) < 200;
    const srcset = attr(tag, 'srcset') || attr(tag, 'data-srcset') || attr(tag, 'data-lazy-srcset');
    const fromSet = srcset ? largestInSrcset(srcset) : '';
    if (fromSet) add(fromSet, alt);
    if (declaredSmall) {
      const src = absolute(attr(tag, 'src'), pageUrl);
      if (src && !seen.has(src)) {
        seen.add(src);
        refused.push(src);
      }
      continue;
    }
    for (const name of ['data-src', 'data-lazy-src', 'data-original', 'data-full', 'src']) {
      const v = attr(tag, name);
      if (v) add(v, alt);
    }
  }
  for (const m of html.matchAll(/background(?:-image)?\s*:\s*[^;"']*url\(\s*(['"]?)([^'")]+)\1\s*\)/gi)) add(decodeEntities(m[2]), '');
  return { candidates: out, refused };
}

// ── Stage 2: the bytes ──────────────────────────────────────────────────────

const SIDE = 768;

function laplacianStd(data: Buffer, w: number, x0: number, y0: number, x1: number, y1: number): number {
  let s = 0;
  let s2 = 0;
  let n = 0;
  for (let y = Math.max(1, y0); y < Math.min(y1, data.length / w - 1); y++) {
    for (let x = Math.max(1, x0); x < Math.min(x1, w - 1); x++) {
      const i = y * w + x;
      const l = 4 * data[i] - data[i - 1] - data[i + 1] - data[i - w] - data[i + w];
      s += l;
      s2 += l * l;
      n++;
    }
  }
  if (!n) return 0;
  const m = s / n;
  return Math.sqrt(Math.max(0, s2 / n - m * m));
}

/** Detail in the sharpest of a 4x4 grid of regions, so a sharp subject on a soft background passes. */
export async function sharpness(buf: Buffer): Promise<number> {
  const { data, info } = await sharp(buf, { limitInputPixels: MAX_INPUT_PIXELS })
    .rotate()
    .flatten({ background: '#ffffff' })
    .resize(SIDE, SIDE, { fit: 'inside' })
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  let best = 0;
  for (let ty = 0; ty < 4; ty++) {
    for (let tx = 0; tx < 4; tx++) {
      const v = laplacianStd(data, w, Math.floor((tx * w) / 4), Math.floor((ty * h) / 4), Math.floor(((tx + 1) * w) / 4), Math.floor(((ty + 1) * h) / 4));
      if (v > best) best = v;
    }
  }
  return best;
}

/** Distinct colours and grey-tone entropy, on small thumbnails. */
export async function tonality(buf: Buffer): Promise<{ colours: number; entropy: number }> {
  const base = sharp(buf, { limitInputPixels: MAX_INPUT_PIXELS }).rotate().flatten({ background: '#ffffff' });
  const rgb = await base.clone().resize(64, 64, { fit: 'fill' }).raw().toBuffer();
  const set = new Set<number>();
  for (let i = 0; i + 2 < rgb.length; i += 3) set.add(((rgb[i] >> 3) << 10) | ((rgb[i + 1] >> 3) << 5) | (rgb[i + 2] >> 3));
  const grey = await base.clone().resize(256, 256, { fit: 'inside' }).greyscale().raw().toBuffer();
  const hist = new Array<number>(256).fill(0);
  for (const v of grey) hist[v]++;
  let entropy = 0;
  for (const c of hist) {
    if (!c) continue;
    const p = c / grey.length;
    entropy -= p * Math.log2(p);
  }
  return { colours: set.size, entropy };
}

/** Is this download a real, usable photo? `contentType` is the response's header. */
export async function checkPhoto(buf: Buffer, contentType: string): Promise<PhotoCheck> {
  const type = (contentType ?? '').split(';')[0].trim().toLowerCase();
  const ext = TYPES[type];
  if (!ext) return { ok: false, reason: 'wrong-type' };
  if (buf.length < MIN_BYTES) return { ok: false, reason: 'too-small' };
  if (buf.length > MAX_BYTES) return { ok: false, reason: 'too-large' };
  const sniffed = sniffImage(buf);
  if (sniffed !== ext) return { ok: false, reason: 'wrong-type' };

  let meta: sharp.Metadata;
  try {
    meta = await sharp(buf, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  // EXIF orientations 5-8 swap the sides as shown.
  const swap = (meta.orientation ?? 1) >= 5;
  const width = (swap ? meta.height : meta.width) ?? 0;
  const height = (swap ? meta.width : meta.height) ?? 0;
  const long = Math.max(width, height);
  const short = Math.min(width, height);
  if (long < MIN_LONG_SIDE || short < MIN_SHORT_SIDE) return { ok: false, reason: 'too-small' };
  if (long / short > MAX_ASPECT) return { ok: false, reason: 'aspect' };

  try {
    if (meta.hasAlpha) {
      const stats = await sharp(buf, { limitInputPixels: MAX_INPUT_PIXELS }).stats();
      if (!stats.isOpaque) return { ok: false, reason: 'transparent' };
    }
    const { colours, entropy } = await tonality(buf);
    if (colours < MIN_COLOURS || entropy < MIN_ENTROPY) return { ok: false, reason: 'not-a-photo' };
    if ((await sharpness(buf)) < MIN_SHARPNESS) return { ok: false, reason: 'blurry' };
  } catch {
    return { ok: false, reason: 'unreadable' };
  }
  return { ok: true, width, height, contentType: type === 'image/jpg' || type === 'image/pjpeg' ? 'image/jpeg' : type, ext };
}
