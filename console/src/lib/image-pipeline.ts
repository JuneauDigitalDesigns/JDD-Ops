import 'server-only';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { stagedFileName } from '@/lib/stagedUploads';
import type { SiteContent } from '@/data/site';
import { repoDirFor } from '@/lib/export';
import { MAX_INPUT_BYTES, writeImage } from '@/lib/image-encode';

/**
 * The build-time image pipeline (Phase 11). Fetches each client/stock image ONCE at export,
 * emits WebP at four widths (plus AVIF for the hero) into the client repo's /public/img, kills
 * the third-party hotlink, and enforces one aspect ratio and one grade so mixed sources read as
 * one professional set (decision 15). It rewrites every image slot to `/img/<hash>` (the base the
 * @jdd/ui img.ts local-asset branch keys off) and records `_meta.local_images` so a localized
 * placeholder stays distinguishable from a real client photo on re-export (decision 39).
 *
 * SERVER-ONLY and export-time only: `sharp` is a console devDependency, so client repos stay
 * dependency-free and only ever serve the emitted files.
 */

/** The one enforced ratio per slot kind (decision 15; photography.md section 4). */
export const RATIOS = { hero: 16 / 10, aboutFeature: 4 / 5, service: 3 / 2, work: 3 / 2, avatar: 1 } as const;
type RatioKey = keyof typeof RATIOS;

/**
 * FOUR widths, WebP everywhere, AVIF for the HERO slot only (decision 44). Not five widths in two
 * formats: egress is not the constraint on Vercel Pro (decision 52), but EXPORT DURATION is, and
 * AVIF encode is the slow step. AVIF is reserved for the LCP hero where its compression pays off.
 *
 * KEEP IN LOCKSTEP with `@jdd/ui`'s `src/img.ts` WIDTHS — the published package this repo pins,
 * not a copy of it: a width named in a component srcSet that this pipeline never emitted is a 404
 * on a live client site.
 *
 * This used to point at `packages/ui/src/img.ts`, a second clone of that package sitting inside
 * this repo, gitignored and therefore invisible in `git status`. It had drifted from the real
 * one in four files — `img.ts` among them — so "keep in lockstep" named the copy that does not
 * ship. It has been deleted; edit the package in its own repository.
 */
export const WIDTHS = [640, 1024, 1536, 2048] as const;
/** The only ratio key that also gets AVIF, keyed by ratio (not path) so every hero slot qualifies. */
export const AVIF_RATIO_KEYS: readonly RatioKey[] = ['hero'];

type Slot = {
  get: () => string | undefined;
  set: (v: string) => void;
  ratioKey: RatioKey;
  /** Logos skip the crop and the grade (never recolour a logo); resize bounds the long edge only. */
  isLogo?: boolean;
};

/** Every image slot fillImagePlaceholders writes, as get/set accessors onto the cloned content. */
function collectSlots(c: SiteContent): Slot[] {
  const slots: Slot[] = [];
  const imgs = c.images;
  if (imgs?.hero) {
    slots.push({ ratioKey: 'hero', get: () => imgs.hero.portrait, set: (v) => { imgs.hero.portrait = v; } });
    const slides = imgs.hero.slides;
    if (Array.isArray(slides)) {
      slides.forEach((_, i) => slots.push({ ratioKey: 'hero', get: () => slides[i]?.url, set: (v) => { slides[i].url = v; } }));
    }
  }
  if (imgs?.about) {
    slots.push({ ratioKey: 'aboutFeature', get: () => imgs.about.feature, set: (v) => { imgs.about.feature = v; } });
  }
  // @jdd/schema v1.51.0: the owner's photo (portrait, like the About photo) and the crew or truck.
  const owner = imgs?.owner;
  if (owner) slots.push({ ratioKey: 'aboutFeature', get: () => owner.portrait, set: (v) => { owner.portrait = v; } });
  const crew = imgs?.crew;
  if (crew) slots.push({ ratioKey: 'work', get: () => crew.photo, set: (v) => { crew.photo = v; } });
  const items = c.services?.items;
  if (Array.isArray(items)) {
    items.forEach((_, i) => slots.push({
      ratioKey: 'service',
      get: () => items[i]?.image?.url,
      set: (v) => { items[i].image!.url = v; },
    }));
  }
  const projects = c.work?.projects;
  if (Array.isArray(projects)) {
    projects.forEach((_, i) => slots.push({
      ratioKey: 'work',
      get: () => projects[i]?.image?.url,
      set: (v) => { projects[i].image!.url = v; },
    }));
    // A job's before photo (@jdd/schema v1.41.0): the other half of a Before and After pair, so it
    // takes the same ratio and the same encoder as the job photo beside it.
    projects.forEach((_, i) => slots.push({
      ratioKey: 'work',
      get: () => projects[i]?.before?.url,
      set: (v) => { projects[i].before!.url = v; },
    }));
  }
  const avatars = imgs?.testimonials?.avatars;
  if (Array.isArray(avatars)) {
    avatars.forEach((_, i) => slots.push({ ratioKey: 'avatar', get: () => avatars[i], set: (v) => { avatars[i] = v; } }));
  }
  // The two logos (@jdd/schema v1.42.0): the nav's monogram and the footer's wordmark. Both are
  // logos to the encoder: no crop, no grade, transparency kept, a plain SVG shipped as itself. A
  // monogram with no slot here would ship as its staged upload ref, and the export refuses that.
  const nav = imgs?.nav;
  if (nav) {
    slots.push({ ratioKey: 'avatar', isLogo: true, get: () => nav.logoImage, set: (v) => { nav.logoImage = v; } });
  }
  if (imgs?.footer) {
    slots.push({ ratioKey: 'avatar', isLogo: true, get: () => imgs.footer.logoImage, set: (v) => { imgs.footer.logoImage = v; } });
  }
  return slots;
}

/**
 * Read one image (a URL, or a photo staged in console/.uploads as `upload://<file>`), emit its
 * widths/formats under outDir, and return the `/img/<hash>` base.
 *
 * Staged photos (the intake's service photos, the Brand drawer's uploads) go through the same
 * encoder as everything else (Xander 2026-11-12). They used to be copied into public/images as
 * the raw original: full size, EXIF and GPS intact, no WebP widths, no orientation fix.
 */
async function processOne(url: string, slot: Slot, outDir: string, stageDir: string): Promise<string> {
  const staged = stagedFileName(url);
  let buf: Buffer;
  if (staged) {
    const path = resolve(stageDir, staged);
    if ((await stat(path)).size > MAX_INPUT_BYTES) throw new Error('image too large');
    buf = await readFile(path);
  } else {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`fetch ${res.status}`);
    if (Number(res.headers.get('content-length') ?? 0) > MAX_INPUT_BYTES) throw new Error('image too large');
    buf = Buffer.from(await res.arrayBuffer());
  }
  return writeImage(buf, outDir, {
    ratio: RATIOS[slot.ratioKey],
    avif: AVIF_RATIO_KEYS.includes(slot.ratioKey) && !slot.isLogo,
    logo: Boolean(slot.isLogo),
    widths: WIDTHS,
  });
}

async function hasImageOutputs(
  localBase: string,
  slot: Slot,
  outDir: string,
): Promise<boolean> {
  if (!localBase.startsWith('/img/')) return false;

  const file = localBase.slice('/img/'.length);

  const files = file.endsWith('.svg')
    ? [join(outDir, file)]
    : WIDTHS.flatMap((width) => [
      join(outDir, `${file}-${width}.webp`),
      ...(AVIF_RATIO_KEYS.includes(slot.ratioKey) && !slot.isLogo
        ? [join(outDir, `${file}-${width}.avif`)]
        : []),
    ]);

  const results = await Promise.all(
    files.map(async (path) => {
      try {
        await stat(path);
        return true;
      } catch {
        return false;
      }
    }),
  );

  return results.every(Boolean);
}
/**
 * Localize every absolute image URL in `content` into the client repo's /public/img, rewriting
 * each slot to `/img/<hash>` and recording the original -> localized mapping at
 * `_meta.local_images` (MERGED onto any mapping a prior export left, never replaced).
 *
 * Never throws: a fetch or encode failure leaves that slot's original URL in place, records it in
 * `failed`, and warns via `step`. A placeholder photo must never fail a deploy.
 */
export async function materializeImages(
  repoRoot: string,
  slug: string,
  content: SiteContent,
  step: (m: string) => void,
  /** Where staged uploads live (console/.uploads). A parameter so the tests can point it elsewhere. */
  stageDir: string = resolve(process.cwd(), '.uploads'),
): Promise<{ content: SiteContent; localized: string[]; failed: string[] }> {
  const c: SiteContent = structuredClone(content);
  const outDir = join(repoDirFor(repoRoot, slug), 'public', 'img');
  await mkdir(outDir, { recursive: true });

  const mapping: Record<string, string> = { ...(c._meta.local_images ?? {}) };
  const localized: string[] = [];
  const failed: string[] = [];
  const done = new Map<string, string>(); // original URL -> base, so a reused photo encodes once

  for (const slot of collectSlots(c)) {
    const url = slot.get();

    if (!url) continue;

    // A previously localized image may be missing from a fresh staging directory.
    // Recover its original URL or upload reference from the provenance mapping.
    if (url.startsWith('/img/')) {
      const original = Object.entries(mapping)
        .find(([, localBase]) => localBase === url)?.[0];

      if (!original) continue;

      if (await hasImageOutputs(url, slot, outDir)) continue;

      const cached = done.get(original);
      if (cached) {
        slot.set(cached);
        continue;
      }

      try {
        const localBase = await processOne(original, slot, outDir, stageDir);
        slot.set(localBase);
        done.set(original, localBase);
        localized.push(original);
      } catch {
        failed.push(original);
        step(
          `Warning: could not restore a localized image (${original.slice(0, 60)}).`,
        );
      }

      continue;
    }

    // New remote URLs and staged uploads follow the normal localization path.
    if (!(/^https?:\/\//i.test(url) || stagedFileName(url))) continue;

    const cached = done.get(url);
    if (cached) {
      slot.set(cached);
      continue;
    }

    try {
      const localBase = await processOne(url, slot, outDir, stageDir);
      slot.set(localBase);
      mapping[url] = localBase;
      done.set(url, localBase);
      localized.push(url);
    } catch {
      failed.push(url);
      step(
        `Warning: could not localize an image (${url.slice(0, 60)}) - it will be hotlinked.`,
      );
    }
  }

  c._meta = { ...c._meta, local_images: mapping };
  return { content: c, localized, failed };
}
