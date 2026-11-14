// Deterministic test images for the lead photo filter (lib/photoCheck.ts). No real photos are
// committed to this repo, so a "photo" here is a seeded scene: a graded sky-to-ground background,
// soft overlapping shapes and fine grain, which is what separates a photo from a logo or a flat
// graphic in the checks (many colours, a spread of tones, edge detail somewhere in the frame).
import sharp from 'sharp';

function rng(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

/** A photo-like JPEG (or `format`) of w x h. */
export async function photoLike(w = 1600, h = 1067, { seed = 7, grain = 40, format = 'jpeg' } = {}) {
  const r = rng(seed);
  const buf = Buffer.alloc(w * h * 3);
  const blobs = Array.from({ length: 24 }, () => ({ x: r() * w, y: r() * h, rad: 40 + r() * 260, c: [r() * 255, r() * 255, r() * 255] }));
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let c0 = 60 + (120 * y) / h, c1 = 90 + (60 * x) / w, c2 = 140 - (80 * y) / h;
      for (const b of blobs) {
        const d = Math.hypot(x - b.x, y - b.y);
        if (d < b.rad) {
          const t = (1 - d / b.rad) * 0.7;
          c0 = c0 * (1 - t) + b.c[0] * t; c1 = c1 * (1 - t) + b.c[1] * t; c2 = c2 * (1 - t) + b.c[2] * t;
        }
      }
      const n = (r() - 0.5) * grain;
      const i = (y * w + x) * 3;
      buf[i] = Math.max(0, Math.min(255, c0 + n));
      buf[i + 1] = Math.max(0, Math.min(255, c1 + n));
      buf[i + 2] = Math.max(0, Math.min(255, c2 + n));
    }
  }
  const img = sharp(buf, { raw: { width: w, height: h, channels: 3 } });
  return format === 'png' ? img.png().toBuffer() : img.jpeg({ quality: 85 }).toBuffer();
}

/** A flat graphic: a logo-style card of a few solid shapes and a word, at full photo size. */
export async function flatGraphic(w = 1600, h = 1000) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#fff"/><rect x="200" y="200" width="600" height="400" fill="#1E6FBF"/><circle cx="1100" cy="500" r="250" fill="#c84"/><text x="300" y="900" font-size="120" font-family="sans-serif">ACME HVAC</text></svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toBuffer();
}

/** The photo, blurred until no region keeps edge detail. */
export async function blurred(buf) {
  return sharp(buf).blur(6).jpeg({ quality: 90 }).toBuffer();
}

/** The photo with a small transparent corner: a cut-out, saved as PNG. Photo-like everywhere else,
 *  so only the transparency check can refuse it. */
export async function cutOut(buf) {
  const { width, height } = await sharp(buf).metadata();
  const r = Math.min(width, height) / 6;
  const alpha = Buffer.alloc(width * height, 255);
  for (let y = 0; y < r; y++) for (let x = 0; x < r; x++) if (x * x + y * y < r * r) alpha[y * width + x] = 0;
  const rgb = await sharp(buf).removeAlpha().raw().toBuffer();
  return sharp(rgb, { raw: { width, height, channels: 3 } })
    .joinChannel(alpha, { raw: { width, height, channels: 1 } })
    .png()
    .toBuffer();
}
