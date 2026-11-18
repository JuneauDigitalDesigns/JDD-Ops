// The two brand marks the platforms publish themselves (Xander, 2026-11-17): Google's full-colour
// G, beside Business Profile links only, and LinkedIn's "in" bug. Simple Icons has neither in a
// form we may use (lib/brandMarks.tsx says why), so Xander downloads each from the platform's own
// brand page, accepting its terms himself, into console/vendor/brand-official/<brand>/ with a
// SOURCE.txt recording where it came from, when, and the rules that come with it. Nothing here
// downloads anything.
//
//   node scripts/vendor-official-marks.mjs
//
// It reads those files and writes lib/officialMarkData.ts (console and template, byte-identical):
//   - an SVG goes in as its own bytes;
//   - a PNG goes in scaled down, whole, to RASTER_HEIGHT pixels tall (3x its largest footer size):
//     same proportions, same colours, nothing cropped or recoloured. Google's PNG is about 135 KB
//     at full size, and a footer draws it about 13 pixels tall.
// The vendored files stay exactly as downloaded, and the module records each one's SHA-256, so
// console/test/official-brand-marks.test.mjs can hold the module to the files.
//
// While a file is missing it says which, writes nothing, and exits 1.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const CONSOLE = fileURLToPath(new URL('..', import.meta.url));
export const OFFICIAL_DIR = join(CONSOLE, 'vendor', 'brand-official');
export const MODULE_PATHS = [join(CONSOLE, 'src', 'lib', 'officialMarkData.ts'), join(CONSOLE, '..', 'template', 'src', 'lib', 'officialMarkData.ts')];
export const RASTER_HEIGHT = 48;

export const BRANDS = {
  google: {
    file: 'Google_Symbol_1.png', // supplied by Xander, 2026-11-18
    from: "Google's Partner Marketing Hub (partnermarketinghub.withgoogle.com), \"How to show Google's brand\"",
  },
  linkedin: {
    file: null, // LinkedIn's own file names; the colour is read from the name (linkedinVariant)
    from: "LinkedIn's brand site (brand.linkedin.com)",
  },
};

/** Which LinkedIn bug a file is, by its name: white, black, or the blue one. */
export function linkedinVariant(name) {
  if (/white|reverse/i.test(name)) return 'white';
  if (/black/i.test(name)) return 'black';
  return 'blue';
}

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

/** The files for each brand, and every reason they can't be used yet. */
export function readOfficialFiles(dir = OFFICIAL_DIR) {
  const problems = [];
  const files = { google: null, linkedin: {} };
  const rel = (...p) => ['console/vendor/brand-official', ...p].join('/');
  for (const [brand, { from }] of Object.entries(BRANDS)) {
    const bdir = join(dir, brand);
    const source = join(bdir, 'SOURCE.txt');
    if (!existsSync(source) || !readFileSync(source, 'utf8').trim()) {
      problems.push(`${rel(brand, 'SOURCE.txt')} is missing or empty: it records where the file came from (${from}), when, and its terms.`);
    }
    if (brand === 'google') {
      const f = join(bdir, BRANDS.google.file);
      if (existsSync(f)) files.google = { name: BRANDS.google.file, buf: readFileSync(f) };
      else problems.push(`${rel('google', BRANDS.google.file)} is missing: Xander downloads it from ${from}.`);
      continue;
    }
    const marks = existsSync(bdir) ? readdirSync(bdir).filter((n) => /\.(svg|png)$/i.test(n)) : [];
    // An SVG over a PNG of the same bug.
    for (const n of marks.sort((a, b) => (/\.svg$/i.test(a) ? 0 : 1) - (/\.svg$/i.test(b) ? 0 : 1) || a.localeCompare(b))) {
      const v = linkedinVariant(n);
      const kind = /\.svg$/i.test(n) ? 'svg' : 'png';
      if (files.linkedin[v]?.kind === kind) problems.push(`${rel(brand)} has two ${v} ${kind} files (${files.linkedin[v].name}, ${n}): keep one.`);
      else if (!files.linkedin[v]) files.linkedin[v] = { name: n, kind, buf: readFileSync(join(bdir, n)) };
    }
    if (!files.linkedin.blue) problems.push(`${rel('linkedin')} has no blue "in" bug (an .svg or .png whose name doesn't say white or black): Xander downloads it from ${from}.`);
  }
  return { files, problems };
}

/** A PNG scaled down whole to RASTER_HEIGHT, proportions and colours as they are. */
export async function deriveRaster(buf) {
  const sharp = (await import('sharp')).default;
  const meta = await sharp(buf).metadata();
  const height = Math.min(RASTER_HEIGHT, meta.height);
  const out = await sharp(buf).resize({ height, kernel: 'lanczos3', fit: 'fill', width: Math.round((meta.width * height) / meta.height) })
    .png({ compressionLevel: 9 }).toBuffer();
  const m = await sharp(out).metadata();
  return { buf: out, width: m.width, height: m.height, sourceWidth: meta.width, sourceHeight: meta.height };
}

/** An SVG's own proportions, from its viewBox (or width and height). */
export function svgSize(buf) {
  const s = buf.toString('utf8');
  const vb = /viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)\s*"/i.exec(s);
  if (vb) return { width: Number(vb[1]), height: Number(vb[2]) };
  const w = /<svg[^>]*\swidth="([\d.]+)/i.exec(s);
  const h = /<svg[^>]*\sheight="([\d.]+)/i.exec(s);
  if (w && h) return { width: Number(w[1]), height: Number(h[1]) };
  throw new Error('an SVG with no viewBox and no width and height');
}

async function entry(file) {
  if (file.kind === 'svg') {
    const { width, height } = svgSize(file.buf);
    return { file: file.name, sha256: sha256(file.buf), src: `data:image/svg+xml;base64,${file.buf.toString('base64')}`, width, height };
  }
  const r = await deriveRaster(file.buf);
  return { file: file.name, sha256: sha256(file.buf), src: `data:image/png;base64,${r.buf.toString('base64')}`, width: r.width, height: r.height };
}

export async function buildData(files) {
  const data = {};
  if (files.google) data.google = await entry({ ...files.google, kind: 'png' });
  if (files.linkedin.blue) {
    data.linkedin = {};
    for (const v of ['blue', 'white', 'black']) if (files.linkedin[v]) data.linkedin[v] = await entry(files.linkedin[v]);
  }
  return data;
}

export function dataModuleSource(data) {
  return `// GENERATED by console/scripts/vendor-official-marks.mjs from console/vendor/brand-official/. Don't edit:
// run the script. Each mark is the platform's own file: an SVG as its bytes, a PNG scaled down whole.
// sha256 is the vendored file's, as downloaded. Empty until Xander has vendored the files, and a
// footer keeps its plain symbol for a brand with nothing here (lib/officialMarks.tsx).
//
// BYTE-IDENTICAL in console/src/lib and template/src/lib (console/test/official-brand-marks.test.mjs).

export type OfficialImage = { file: string; sha256: string; src: string; width: number; height: number };
export type OfficialMarkData = {
  google?: OfficialImage;
  linkedin?: { blue: OfficialImage; white?: OfficialImage; black?: OfficialImage };
};

export const OFFICIAL_MARK_DATA: OfficialMarkData = ${JSON.stringify(data, null, 2)};
`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { files, problems } = readOfficialFiles();
  if (problems.length) {
    console.error('Not vendored yet, nothing written:');
    for (const p of problems) console.error(`  - ${p}`);
    process.exit(1);
  }
  const src = dataModuleSource(await buildData(files));
  for (const p of MODULE_PATHS) writeFileSync(p, src);
  console.log(`wrote ${MODULE_PATHS.length} copies of lib/officialMarkData.ts`);
}
