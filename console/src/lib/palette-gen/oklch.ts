/**
 * sRGB ↔ OKLab / OKLCH, for moving a colour lighter or darker without changing its hue (fix.ts) and for
 * telling colours apart the way an eye does (extract.ts). Björn Ottosson's published matrices.
 *
 * Pure and CLIENT-SAFE.
 */
export type Lab = { L: number; a: number; b: number };
export type Lch = { L: number; C: number; h: number };

const toLin = (c: number) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const fromLin = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

export function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

export function rgbToHex([r, g, b]: [number, number, number]): string {
  return '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function rgbToOklab([r, g, b]: [number, number, number]): Lab {
  const lr = toLin(r), lg = toLin(g), lb = toLin(b);
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return {
    L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

/** Linear sRGB for an OKLab colour; may fall outside [0, 1] when the colour is out of gamut. */
function oklabToLinear({ L, a, b }: Lab): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

export const hexToOklab = (hex: string) => rgbToOklab(hexToRgb(hex));

export function hexToOklch(hex: string): Lch {
  const { L, a, b } = hexToOklab(hex);
  const C = Math.hypot(a, b);
  return { L, C, h: C < 1e-4 ? 0 : ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
}

const inGamut = (c: [number, number, number]) => c.every((x) => x >= -1e-4 && x <= 1 + 1e-4);

/** An OKLCH colour as hex, keeping L and h and lowering chroma until it fits sRGB. */
export function oklchToHex({ L, C, h }: Lch): string {
  const rad = (h * Math.PI) / 180;
  const at = (c: number) => oklabToLinear({ L, a: c * Math.cos(rad), b: c * Math.sin(rad) });
  let lin = at(C);
  if (!inGamut(lin)) {
    let lo = 0, hi = C;
    for (let i = 0; i < 24; i++) { const mid = (lo + hi) / 2; if (inGamut(at(mid))) lo = mid; else hi = mid; }
    lin = at(lo);
  }
  return rgbToHex(lin.map((x) => fromLin(Math.max(0, Math.min(1, x)))) as [number, number, number]);
}

/** Distance between two colours in OKLab (0 the same, about 1 black to white). */
export function deltaE(a: string, b: string): number {
  const x = hexToOklab(a), y = hexToOklab(b);
  return Math.hypot(x.L - y.L, x.a - y.a, x.b - y.b);
}

/** The smaller angle between two hues, in degrees. */
export function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}
