/**
 * Does an exported client's repo lag today's clients/{slug}/site.ts? For the Build page's "disk
 * wins" open, where there is no saved draft to carry a fingerprint (lib/siteDrift.ts).
 *
 * What happened (_e2e_test_starter, 2026-12-22): site.ts gained a new canonical, the licence,
 * prices and a fixed number on the contact page after the last export. The export deletes the
 * draft, so the Build page opened on the repo's content and marked it as agreeing with today's
 * site.ts. No banner, nothing in the Deploy dialog, and Deploy would have shipped the old content.
 *
 * Two answers, the better first:
 *
 *  1. The export records the site.ts it agreed with (lib/agreedSite.ts). The same fingerprint
 *     today means site.ts hasn't changed since, whatever the Studio wrote over it.
 *  2. Without a record (a repo exported before it existed), or with one from an older site.ts,
 *     compare the content: the repo against site.ts as the export would write it. That can't
 *     tell a site.ts change from Studio-written copy, so a legacy repo with Studio copy sees the
 *     banner once; Keep my draft stamps it, and the next export writes the record.
 *
 * What the comparison ignores, because the export writes it itself or the Studio owns it:
 *  - `servicePages`, `areaPages`, `nav`, `footer.cols` and each service's stored `slug` (routing,
 *    regenerated from the composition on every export);
 *  - a photo the export localized to `/img/<hash>` from the URL site.ts has (`_meta.local_images`),
 *    or filled where site.ts has none (placeholders, Studio uploads);
 *  - the provisioned phone, in brand and in copy (lib/shipsAs.ts: the export's own two steps);
 *  - the Studio's palette and typography (STUDIO_OWNED_PATHS), which also survive a reload.
 *
 * CLIENT-SAFE: no Node imports.
 */
import { getPath, setPath } from '@/lib/merge';
import { shipsAs } from '@/lib/shipsAs';
import { withDisplayPhone } from '@/lib/displayPhone';
import { changedPaths, siteFingerprint } from '@/lib/siteDrift';

type Json = Record<string, unknown>;
const isObj = (v: unknown): v is Json => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

/** Content the Studio edits and the repo keeps: a reload of site.ts keeps the repo's (disk wins). */
export const STUDIO_OWNED_PATHS = ['brand.palette', 'brand.typography'] as const;

/** jdd-ops/lib/provisioned-fields.js PROVISIONED_FIELDS. Copied: that module is Node-side. */
const PROVISIONED = ['brand.phone', 'brand.phoneHref'] as const;

const LOCAL_IMAGE = /^\/img\/[0-9a-z]+$/i;

/** A slot the export fills with stock: empty, or a preset's picsum seed (data/image-placeholders.ts). */
function needsPlaceholder(v: unknown): boolean {
  if (typeof v === 'string') return v.trim() === '' || v.includes('picsum.photos');
  if (isObj(v)) return needsPlaceholder(v.url);
  return v === undefined || v === null;
}

/** `site` with every photo the export localized taken as the repo's, so only a real change differs. */
function alignImages(repo: unknown, site: unknown, localized: ReadonlySet<string>): unknown {
  if (typeof repo === 'string' && LOCAL_IMAGE.test(repo)) {
    if (site === repo || needsPlaceholder(site)) return repo;
    if (typeof site === 'string' && (LOCAL_IMAGE.test(site) || localized.has(site))) return repo;
    return site;
  }
  if (Array.isArray(repo)) {
    if (!Array.isArray(site)) return site;
    return site.map((s, i) => (i < repo.length ? alignImages(repo[i], s, localized) : s));
  }
  if (isObj(repo) && (isObj(site) || site === undefined || site === null)) {
    const out: Json = { ...(isObj(site) ? site : {}) };
    for (const k of Object.keys(repo)) {
      const v = alignImages(repo[k], isObj(site) ? site[k] : undefined, localized);
      if (v !== undefined) out[k] = v;
    }
    return isObj(site) || Object.keys(out).length ? out : site;
  }
  return site;
}

/** Both sides without what the export writes itself or the Studio owns. */
function comparable(site: unknown): Json {
  const c: Json = isObj(site) ? JSON.parse(JSON.stringify(site)) : {};
  for (const k of ['servicePages', 'areaPages', 'nav']) delete c[k];
  if (isObj(c.footer)) delete c.footer.cols;
  if (isObj(c.brand)) for (const p of STUDIO_OWNED_PATHS) delete c.brand[p.split('.')[1]];
  if (isObj(c.services) && Array.isArray(c.services.items)) {
    c.services.items = c.services.items.map((it) => {
      if (!isObj(it)) return it;
      const { slug: _slug, ...rest } = it;
      return rest;
    });
  }
  return c;
}

/**
 * Where today's site.ts says something the repo doesn't: dot paths as changedPaths gives them
 * (a list is one value). Empty when the repo is site.ts as the export writes it.
 */
export function siteChangesNotInRepo(repo: unknown, site: unknown): string[] {
  if (!isObj(repo) || !isObj(site)) return [];
  const provisioned = PROVISIONED.map((path) => ({ path, value: getPath(repo, path) }));
  const shipped = shipsAs(withDisplayPhone(site as { brand?: { phone?: string | null } }), { provisioned, oldPhones: [] });
  const meta = isObj(repo._meta) ? repo._meta : {};
  const localized = new Set(Object.keys(isObj(meta.local_images) ? meta.local_images : {}));
  // The slots the export filled with stock, url and stock alt alike (`_meta.placeholder_images`),
  // are the repo's wherever site.ts still has nothing of its own there.
  let filled: unknown = shipped;
  for (const p of Array.isArray(meta.placeholder_images) ? meta.placeholder_images : []) {
    if (typeof p !== 'string') continue;
    const mine = getPath(repo, p);
    if (mine !== undefined && needsPlaceholder(getPath(filled, p))) filled = setPath(filled, p, mine);
  }
  const r = comparable(repo);
  const s = comparable(alignImages(repo, filled, localized));
  return changedPaths(r, s);
}

/**
 * How the Build page opens an exported client on its repo.
 *
 * `lags` empty: the repo agrees with today's site.ts, and the Studio opens on it as before.
 * Otherwise the banner shows (worded for the repo), and the Studio's own palette and type are held
 * as edits, so the Studio still shows exactly the repo while "Use the updated site file" puts
 * site.ts underneath and keeps the Studio's look on top.
 */
export function diskStart(o: {
  exportedContent: unknown;
  seed: unknown;
  /** The fingerprint the last export recorded (lib/agreedSite.ts), or null for none. */
  agreedFingerprint: string | null;
}): { lags: string[]; edits: Record<string, unknown> } {
  if (!o.exportedContent || !o.seed) return { lags: [], edits: {} };
  if (o.agreedFingerprint && o.agreedFingerprint === siteFingerprint(o.seed)) return { lags: [], edits: {} };
  const lags = siteChangesNotInRepo(o.exportedContent, o.seed);
  if (!lags.length) return { lags, edits: {} };
  const edits: Record<string, unknown> = {};
  for (const p of STUDIO_OWNED_PATHS) {
    const v = getPath(o.exportedContent, p);
    if (v !== undefined) edits[p] = v;
  }
  return { lags, edits };
}
