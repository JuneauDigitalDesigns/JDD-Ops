/**
 * The colours in a logo, measured from its pixels ("Colors from a logo", approved 2026-11-28). The
 * Studio runs it in the browser on a small copy of the image; the test runs it on a committed fixture.
 *
 * Pixels are counted in 5-bit-per-channel buckets, then the buckets are merged, biggest first, into
 * clusters of colours an eye would call the same (OKLab distance under MERGE). Anti-aliased edges are
 * tiny clusters and fall under MIN_SHARE. Transparent pixels are not counted. A near-white or
 * near-black cluster covering most of the image is marked as the background: it is left out of the
 * shares and off by default, since a white ground says nothing about the brand.
 *
 * Pure and CLIENT-SAFE.
 */
import { rgbToHex, rgbToOklab } from './oklch';

export const MERGE = 0.08;
export const MIN_SHARE = 0.012;
export const MAX_COLORS = 8;
/** At most this many pixels are read; a larger image is sampled on a grid. */
const MAX_SAMPLES = 40_000;

export type ExtractedColor = {
  hex: string;
  /** Share of the non-background pixels, 0–1; null for the background itself. */
  share: number | null;
  background: boolean;
};

type Cluster = { r: number; g: number; b: number; n: number; lab: { L: number; a: number; b: number } };

export function extractColors(data: ArrayLike<number>, width: number, height: number): ExtractedColor[] {
  const step = Math.max(1, Math.floor(Math.sqrt((width * height) / MAX_SAMPLES)));
  const buckets = new Map<number, [number, number, number, number]>();
  let total = 0;
  for (let y = 0; y < height; y += step) {
    for (let x = 0; x < width; x += step) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 128) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
      const e = buckets.get(key) ?? [0, 0, 0, 0];
      e[0] += r; e[1] += g; e[2] += b; e[3]++;
      buckets.set(key, e);
      total++;
    }
  }
  if (total === 0) return [];

  const clusters: Cluster[] = [];
  for (const [r, g, b, n] of [...buckets.values()].sort((p, q) => q[3] - p[3])) {
    const c = [r / n, g / n, b / n] as [number, number, number];
    const lab = rgbToOklab(c);
    const hit = clusters.find((k) => Math.hypot(k.lab.L - lab.L, k.lab.a - lab.a, k.lab.b - lab.b) < MERGE);
    if (hit) {
      const m = hit.n + n;
      hit.r = (hit.r * hit.n + c[0] * n) / m;
      hit.g = (hit.g * hit.n + c[1] * n) / m;
      hit.b = (hit.b * hit.n + c[2] * n) / m;
      hit.n = m;
      hit.lab = rgbToOklab([hit.r, hit.g, hit.b]);
    } else {
      clusters.push({ r: c[0], g: c[1], b: c[2], n, lab });
    }
  }

  const kept = clusters.filter((k) => k.n / total >= MIN_SHARE).sort((p, q) => q.n - p.n).slice(0, MAX_COLORS);
  const top = kept[0];
  const bgIndex = top && top.n / total > 0.3 && (top.lab.L > 0.93 || top.lab.L < 0.18) ? 0 : -1;
  const brandPixels = kept.reduce((s, k, i) => s + (i === bgIndex ? 0 : k.n), 0) || 1;
  return kept.map((k, i) => ({
    hex: rgbToHex([k.r, k.g, k.b]),
    share: i === bgIndex ? null : k.n / brandPixels,
    background: i === bgIndex,
  }));
}
