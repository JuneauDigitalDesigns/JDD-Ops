import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { LOCAL_IMAGE_WIDTHS } from './localImage';

// The Studio's view of an exported photo (2026-11-25).
//
// The export pipeline rewrites every image slot to `/img/<hash>` and writes `<hash>-<width>.webp`
// (and `.avif` for hero slots) into the client repo's public/img. A draft seeded from, or reloaded
// onto, an exported site.ts therefore carries those bases, and the catalog components ask for
// `/img/<hash>-<width>.webp` on the console's own origin, where nothing lived: _e2e_test_starter's
// Studio showed no photographs at all. `/img/[file]` now serves the file from the client's repo.
//
// Only a pipeline file name is accepted (16 hex, a pipeline width, webp or avif): no paths, no
// other files. The Studio page's own slug is tried first, then every client repo, which is safe
// because a name is a content hash, not a guess. The console binds 127.0.0.1 only.

const WIDTHS = LOCAL_IMAGE_WIDTHS.join('|');
const FILE = new RegExp(`^[a-f0-9]{16}-(?:${WIDTHS})\\.(webp|avif)$`);

export const LOCAL_IMAGE_TYPES = { webp: 'image/webp', avif: 'image/avif' } as const;

/** True for a file name the export pipeline writes, and nothing else. */
export function isLocalImageFile(file: string): boolean {
  return FILE.test(file);
}

/** The client slug of the console page that asked, from `/c/<slug>/...` in its Referer. */
export function slugFromReferer(referer: string | null | undefined): string | null {
  if (!referer) return null;
  let path = '';
  try { path = new URL(referer).pathname; } catch { return null; }
  const m = /^\/c\/([^/]+)(?:\/|$)/.exec(path);
  if (!m) return null;
  const slug = decodeURIComponent(m[1]);
  return /^[A-Za-z0-9_-]+$/.test(slug) ? slug : null;
}

/**
 * Where `file` lives: `clients/<slug>/repo/public/img/<file>`, the asking client's repo first,
 * then each of `slugs` in turn. Null when the name isn't a pipeline file or no repo has it.
 */
export function findLocalImage(
  repoRoot: string,
  file: string,
  prefer: string | null,
  slugs: readonly string[],
): string | null {
  if (!isLocalImageFile(file)) return null;
  const order = prefer ? [prefer, ...slugs.filter((s) => s !== prefer)] : [...slugs];
  for (const slug of order) {
    if (!/^[A-Za-z0-9_-]+$/.test(slug)) continue;
    const path = resolve(repoRoot, 'clients', slug, 'repo', 'public', 'img', file);
    if (existsSync(path)) return path;
  }
  return null;
}
