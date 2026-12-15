/**
 * The files of a site build: a trade mockup's saved default, filling it from a lead, putting it
 * back, and creating the promoted client (lib/mockups.ts has the rules, lib/mockupFill.ts the
 * data, lib/mockupGit.ts the mockup repo's reset and push).
 *
 * Node file access only, with the ops root passed in, so the tests run these on a temp folder.
 * No vendor and no network here: photos are staged by the function the caller passes.
 *
 * A mockup's default lives beside it in `clients/<mockup>/mockup-default/`:
 *   - `site.ts`, the mockup's site.ts at rest, byte for byte;
 *   - `draft.json`, its draft at rest, when it has one;
 *   - `default.json`, `{ savedAt, repoCommit }`: the mockup repo's commit at rest, which the reset
 *     puts back and pushes, so the live link shows the sample site again.
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync, readdirSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { isIntakeSource, parseIntakeSource, spliceSchemaSource, type RawIntake } from './intakeSource';
import { isValidSlug } from './clientSlug';
import { previewOf, mockupOf, verticalOfMockupSlug, mockupSlugFor, tradeLabel, MOCKUP_VERTICALS, type PreviewMark } from './mockups';
import { vercelAppHost } from '@jdd/schema';
import { fillMockupFromLead, localImageRefs, promotedDraft, promotedEnvelope, promotedSite, renameRefs, type PromoteInput } from './mockupFill';
import type { QueuedLead } from './leadTypes';
import type { SiteContent } from '@jdd/schema';
import { promotePaletteFiles } from './palette-gen/store';

type Site = SiteContent & { _meta?: Record<string, unknown> };
type Json = Record<string, unknown>;

export function mockupPaths(repoRoot: string, slug: string) {
  if (!isValidSlug(slug)) throw new Error(`Invalid slug "${slug}".`);
  const dir = resolve(repoRoot, 'clients', slug);
  const defaultDir = resolve(dir, 'mockup-default');
  return {
    dir,
    siteFile: resolve(dir, 'site.ts'),
    draftFile: resolve(dir, '.draft.json'),
    repoDir: resolve(dir, 'repo'),
    defaultDir,
    defaultSite: resolve(defaultDir, 'site.ts'),
    defaultDraft: resolve(defaultDir, 'draft.json'),
    defaultInfo: resolve(defaultDir, 'default.json'),
  };
}

export interface SiteFile {
  src: string;
  parsed: RawIntake;
  site: Site;
  isIntake: boolean;
}

export async function readSiteFile(file: string): Promise<SiteFile | null> {
  if (!existsSync(file)) return null;
  const src = readFileSync(file, 'utf8');
  const parsed = await parseIntakeSource(src);
  const site = parsed?.sites?.[0] as Site | undefined;
  if (!parsed || !site) return null;
  return { src, parsed, site, isIntake: isIntakeSource(src) };
}

/** Write `site` back into the same file and shape it came from (envelope or CONTENT). */
export function writeSiteFile(file: string, read: SiteFile, site: Site): void {
  const data = read.isIntake ? { ...read.parsed, sites: [site, ...read.parsed.sites.slice(1)] } : site;
  const next = spliceSchemaSource(read.src, data);
  if (next === null) throw new Error('Unrecognised site.ts: no INTAKE or CONTENT export.');
  writeFileSync(file, next, 'utf8');
}

export function readJson(file: string): Json | null {
  try {
    return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as Json) : null;
  } catch {
    return null;
  }
}

export function writeJsonAtomic(file: string, data: unknown): void {
  const tmp = `${file}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(data), 'utf8');
  renameSync(tmp, file);
}

function removeFile(file: string): void {
  try {
    unlinkSync(file);
  } catch {
    // already gone
  }
}

/**
 * Which preview session the mockup repo's last export belongs to (`clients/<mockup>/.export-session`,
 * written by the export on a mockup and cleared by a reset). The build page reads the repo's
 * exported content only when it is the current session's: otherwise the Studio would open a new
 * lead's build on the previous lead's exported site.
 */
export function readExportSession(repoRoot: string, slug: string): string | null {
  const file = resolve(mockupPaths(repoRoot, slug).dir, '.export-session');
  try {
    return existsSync(file) ? readFileSync(file, 'utf8').trim() || null : null;
  } catch {
    return null;
  }
}

export function writeExportSession(repoRoot: string, slug: string, session: string | null): void {
  const file = resolve(mockupPaths(repoRoot, slug).dir, '.export-session');
  if (session) writeFileSync(file, session, 'utf8');
  else removeFile(file);
}

/** One Site builds tile, as the files say: the order's payment state is the route's to add. */
export interface MockupTile {
  vertical: string;
  label: string;
  slug: string;
  /** The folder exists and is marked as a trade mockup. */
  ready: boolean;
  holder: PreviewMark | null;
  /** `mockuproofing.vercel.app`, from the mockup's own Vercel project name. */
  liveHost: string | null;
}

function vercelProjectOf(dir: string): string | null {
  const file = resolve(dir, '.env.local');
  if (!existsSync(file)) return null;
  const line = readFileSync(file, 'utf8').split(/\r?\n/).find((l) => l.trim().startsWith('VERCEL_PROJECT_NAME='));
  const v = line?.slice(line.indexOf('=') + 1).trim();
  return v || null;
}

export async function listMockupTiles(repoRoot: string): Promise<MockupTile[]> {
  return Promise.all(
    MOCKUP_VERTICALS.map(async (vertical) => {
      const slug = mockupSlugFor(vertical);
      const p = mockupPaths(repoRoot, slug);
      const read = await readSiteFile(p.siteFile);
      const project = vercelProjectOf(p.dir);
      return {
        vertical,
        label: tradeLabel(vertical),
        slug,
        ready: Boolean(read && mockupOf(read.site)),
        holder: read ? previewOf(read.site) : null,
        liveHost: project ? `${vercelAppHost(project)}.vercel.app` : null,
      };
    }),
  );
}

/** The mockup holding this lead's build, if any (read from the six mockups' site.ts). */
export async function findMockupHolding(repoRoot: string, leadId: string): Promise<MockupTile | null> {
  const tiles = await listMockupTiles(repoRoot);
  return tiles.find((t) => t.holder?.leadId === leadId) ?? null;
}

export interface DefaultInfo { savedAt: string; repoCommit: string | null }

export function readDefaultInfo(repoRoot: string, slug: string): DefaultInfo | null {
  const p = mockupPaths(repoRoot, slug);
  const info = readJson(p.defaultInfo);
  if (!info || !existsSync(p.defaultSite)) return null;
  return { savedAt: String(info.savedAt ?? ''), repoCommit: typeof info.repoCommit === 'string' ? info.repoCommit : null };
}

export class MockupError extends Error {
  constructor(message: string, readonly code: 'missing' | 'unreadable' | 'held' | 'no-default' | 'not-mockup' | 'stale' | 'exists') {
    super(message);
  }
}

/**
 * Save the mockup at rest as its default. Refused while it holds a lead: a default taken then
 * would make that lead's details the sample every later reset puts back.
 */
export async function saveMockupDefault(repoRoot: string, slug: string, repoCommit: string | null, now = new Date()): Promise<DefaultInfo> {
  const p = mockupPaths(repoRoot, slug);
  const read = await readSiteFile(p.siteFile);
  if (!read) throw new MockupError(`clients/${slug}/site.ts is missing or unreadable.`, 'missing');
  if (!verticalOfMockupSlug(slug) || !mockupOf(read.site)) throw new MockupError(`clients/${slug} is not a trade mockup (no _meta.mockup).`, 'not-mockup');
  const holder = previewOf(read.site);
  if (holder) throw new MockupError(`The mockup holds a site build for ${holder.business}; its default can only be saved at rest.`, 'held');
  mkdirSync(p.defaultDir, { recursive: true });
  copyFileSync(p.siteFile, p.defaultSite);
  if (existsSync(p.draftFile)) copyFileSync(p.draftFile, p.defaultDraft);
  else removeFile(p.defaultDraft);
  const info: DefaultInfo = { savedAt: now.toISOString(), repoCommit };
  writeJsonAtomic(p.defaultInfo, info);
  return info;
}

/** Put the mockup's site.ts and draft back to its default. The repo is lib/mockupGit.ts's. */
export function restoreDefaultFiles(repoRoot: string, slug: string): void {
  const p = mockupPaths(repoRoot, slug);
  if (!readDefaultInfo(repoRoot, slug)) throw new MockupError(`The ${slug} mockup has no saved default to go back to.`, 'no-default');
  copyFileSync(p.defaultSite, p.siteFile);
  if (existsSync(p.defaultDraft)) copyFileSync(p.defaultDraft, p.draftFile);
  else removeFile(p.draftFile);
}

export type StartResult =
  | { kind: 'started'; slug: string; preview: PreviewMark; filled: string[] }
  | { kind: 'reopened'; slug: string; preview: PreviewMark }
  | { kind: 'held'; slug: string; holder: PreviewMark };

/**
 * Fill a trade mockup from a lead card. The mockup is put back to its default first, so nothing
 * of an earlier lead survives in its site.ts or draft (the repo is reset separately when the
 * mockup is cleared). A mockup holding another lead is refused with that lead, unless the caller
 * has already cleared it; the same lead reopens as it is unless `restart`.
 */
export async function startSiteBuild(input: {
  repoRoot: string;
  slug: string;
  lead: QueuedLead;
  restart?: boolean;
  stagePhotos?: (lead: QueuedLead) => Promise<{ ref: string; alt: string }[]>;
  now?: Date;
  session?: string;
}): Promise<StartResult> {
  const { repoRoot, slug, lead } = input;
  const p = mockupPaths(repoRoot, slug);
  if (!verticalOfMockupSlug(slug)) throw new MockupError(`${slug} is not one of the trade mockups.`, 'not-mockup');
  const current = await readSiteFile(p.siteFile);
  if (!current) throw new MockupError(`clients/${slug}/site.ts is missing or unreadable.`, 'missing');
  if (!mockupOf(current.site)) throw new MockupError(`clients/${slug} is not marked as a trade mockup (_meta.mockup).`, 'not-mockup');

  const holder = previewOf(current.site);
  if (holder && holder.leadId !== lead.id) return { kind: 'held', slug, holder };
  if (holder && !input.restart) return { kind: 'reopened', slug, preview: holder };

  if (!readDefaultInfo(repoRoot, slug)) {
    if (holder) throw new MockupError(`The ${slug} mockup has no saved default to go back to.`, 'no-default');
    await saveMockupDefault(repoRoot, slug, null);
  }
  restoreDefaultFiles(repoRoot, slug);

  const atRest = await readSiteFile(p.siteFile);
  if (!atRest) throw new MockupError(`The ${slug} mockup's default site.ts is unreadable.`, 'unreadable');
  const refs = input.stagePhotos ? await input.stagePhotos(lead) : [];
  const { site, filled, preview } = fillMockupFromLead(atRest.site, {
    lead,
    refs,
    session: input.session ?? randomUUID(),
    now: input.now ?? new Date(),
  });
  writeSiteFile(p.siteFile, atRest, site);
  // The default's draft, if any, came back with the default: it belongs to no lead and has no
  // session, so the wizard opens on the filled site.ts instead.
  removeFile(p.draftFile);
  return { kind: 'started', slug, preview, filled };
}

/** The largest encoded file of a `/img/<hash>` ref in the mockup's repo, or null. */
function largestEncoded(imgDir: string, hash: string): string | null {
  if (!existsSync(imgDir)) return null;
  const files = readdirSync(imgDir).filter((f) => f.startsWith(`${hash}-`) && /\.(webp|avif|jpe?g|png)$/i.test(f));
  const pick = (ext: string) =>
    files
      .filter((f) => f.toLowerCase().endsWith(ext))
      .sort((a, b) => Number(/-(\d+)\./.exec(b)?.[1] ?? 0) - Number(/-(\d+)\./.exec(a)?.[1] ?? 0))[0];
  return pick('.webp') ?? pick('.jpg') ?? pick('.jpeg') ?? pick('.png') ?? null;
}

export interface PromoteFilesResult {
  slug: string;
  changed: string[];
  restaged: number;
  /** `/img/<hash>` refs with no file in the mockup repo: left as they are, the export will say. */
  missingImages: string[];
}

/**
 * Create `clients/<newSlug>/` from the mockup: its site.ts (an INTAKE envelope with the order's
 * plan and mode) and its draft. Never copies the mockup's `.env.local`, `repo/` or default. The
 * mockup itself is not touched here: the caller resets it once this has succeeded.
 */
export async function promoteFiles(input: {
  repoRoot: string;
  mockupSlug: string;
  newSlug: string;
  promote: PromoteInput;
  session: string;
  stageDir: string;
  now?: number;
  /**
   * The Studio's work when the mockup has no draft: a Deploy deletes the draft, so after one the
   * mockup repo's export is the work (built by the caller from the repo, for this session only).
   */
  fallbackDraft?: Json | null;
}): Promise<PromoteFilesResult> {
  const { repoRoot, mockupSlug, newSlug } = input;
  const from = mockupPaths(repoRoot, mockupSlug);
  const to = mockupPaths(repoRoot, newSlug);
  if (existsSync(to.dir) && readdirSync(to.dir).length) throw new MockupError(`clients/${newSlug} already exists.`, 'exists');
  const read = await readSiteFile(from.siteFile);
  if (!read) throw new MockupError(`clients/${mockupSlug}/site.ts is missing or unreadable.`, 'missing');
  const holder = previewOf(read.site);
  if (!holder || holder.leadId !== input.promote.leadId) throw new MockupError('The mockup no longer holds this lead.', 'held');
  if (holder.session !== input.session) throw new MockupError('This mockup was started again elsewhere. Reload to see it.', 'stale');

  const draft = readJson(from.draftFile) ?? input.fallbackDraft ?? null;

  // The mockup's localized photos, restaged as uploads the new client's first export encodes.
  const rename: Record<string, string> = {};
  const missingImages: string[] = [];
  mkdirSync(input.stageDir, { recursive: true });
  for (const ref of localImageRefs([read.site, draft])) {
    const hash = ref.slice('/img/'.length);
    const file = largestEncoded(resolve(from.repoDir, 'public', 'img'), hash);
    if (!file) {
      missingImages.push(ref);
      continue;
    }
    const staged = `promoted-${hash}${extname(file)}`;
    copyFileSync(resolve(from.repoDir, 'public', 'img', file), resolve(input.stageDir, staged));
    rename[ref] = `upload://${staged}`;
  }

  const { site, changed } = promotedSite(renameRefs(read.site, rename), input.promote);
  mkdirSync(to.dir, { recursive: true });
  const header =
    `// Client intake: promoted from the ${mockupSlug} trade mockup (console Build, Promote step).\n` +
    `// Source of truth for onboard.js (npm run onboard -- --schema clients/${newSlug}/site.ts).\n\n`;
  writeFileSync(to.siteFile, `${header}export const INTAKE = ${JSON.stringify(promotedEnvelope(site, input.promote), null, 2)};\n`, 'utf8');
  if (draft) {
    writeJsonAtomic(to.draftFile, promotedDraft(renameRefs(draft, rename), { site, changed, now: input.now ?? Date.now() }));
  }
  // The Colors drawer's palette history for this lead (lib/palette-gen/store.ts): the batches, the
  // logo and the pick become the new client's, so the palette chosen during the build keeps its name.
  promotePaletteFiles(from.dir, to.dir, input.session);
  return { slug: newSlug, changed, restaged: Object.keys(rename).length, missingImages };
}
