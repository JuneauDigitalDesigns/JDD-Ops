/**
 * Photos chosen for a lead's preview, section by section (Xander, 2026-11-18): the hero, the about
 * picture, and each service's picture; since 2026-11-21 the monogram and the wordmark too. Each is an upload, kept as one of the lead's files on this
 * machine (lib/leadFiles.ts: raster only, served loopback only), or a link typed in. It replaces
 * whatever the section would show otherwise: the lead's scanned photos, the Unsplash pick, the
 * template's placeholder.
 *
 * PREVIEW ONLY, like the stock photo: stored as `previewPhotos`, apart from the lead's `photos`, so
 * nothing that converts, carries over or exports a lead sees them.
 *
 * Pure and client-safe. Never imports the preview builder (test/lead-sales-ui.test.mjs: nothing
 * that saves may), which is why a service's name is found here from the lead's own list.
 */
import { serviceSlug } from '@jdd/schema';
import type { LeadPreviewPhoto, PreviewPhotoSlot, QueuedLead } from './leadTypes';
import { isFileId, leadFileUrl } from './leadFilesUrl';
import type { ActivityEntry } from './leadActivity';
import { PHOTO_WORDS } from './photo-wording';

/** NEW UI strings (2026-11-18), console only. */
export const PREVIEW_PHOTO_UI = {
  heading: 'Photos for the preview',
  hint: 'An upload or a link replaces the stock photo in that section. Preview only: never carried over to the client.',
  hero: 'Hero',
  about: 'About',
  service: (name: string) => `Service: ${name}`,
  upload: 'Upload',
  uploading: 'Uploading…',
  linkPlaceholder: 'Or paste an image link (https)',
  use: 'Use link',
  remove: 'Remove',
  stock: 'Stock photo',
  own: 'Their photo',
  chosen: 'Chosen',
  errors: {
    link: 'That isn’t an https link.',
    type: 'Only PNG, JPEG, WebP or GIF images.',
    'image-only': 'Only PNG, JPEG, WebP or GIF images.',
    size: 'That image is over 10 MB.',
    count: 'This lead already holds 50 files.',
    failed: 'That photo couldn’t be added.',
  } as Record<string, string>,
  set: (section: string) => `Preview photo set: ${section}`,
  changed: (section: string) => `Preview photo changed: ${section}`,
  removed: (section: string) => `Preview photo removed: ${section}`,
} as const;

const MAX_LINK = 500;
const SLOT = /^(hero|about|monogram|logo|service:[a-z0-9-]{1,80})$/;
export const isPreviewSlot = (s: unknown): s is PreviewPhotoSlot => typeof s === 'string' && SLOT.test(s);

/**
 * A slot's name as the console says it: "Hero", "About", "Monogram", "Wordmark", "Service: Roof
 * Repair". The two logos are named with the Photos step's approved titles (lib/photo-wording.ts).
 */
export function slotLabel(slot: string, serviceNames: string[] = []): string {
  if (slot === 'hero') return PREVIEW_PHOTO_UI.hero;
  if (slot === 'about') return PREVIEW_PHOTO_UI.about;
  if (slot === 'monogram') return PHOTO_WORDS.monogram.title;
  if (slot === 'logo') return PHOTO_WORDS.wordmark.title;
  const slug = slot.replace(/^service:/, '');
  const name = serviceNames.find((n) => serviceSlug({ t: n }, []) === slug);
  return PREVIEW_PHOTO_UI.service(name ?? slug);
}

/** A typed link the preview may show: https only, no data:, no credentials, a sane length. */
export function previewLink(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const s = raw.trim();
  if (!s || s.length > MAX_LINK) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:' || u.username || u.password || !u.hostname.includes('.')) return null;
    return u.toString();
  } catch {
    return null;
  }
}

export type PreviewPhotosInput = { ok: true; photos: NonNullable<QueuedLead['previewPhotos']> } | { ok: false; error: string };

/**
 * What PATCH stores for `previewPhotos`: the whole set, slot by slot. An upload names its file id
 * (its address is built here, never taken from the request); a link must be https. A slot left
 * out, or set to null, has no photo.
 */
export function parsePreviewPhotos(v: unknown, leadId: string): PreviewPhotosInput {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return { ok: false, error: 'previewPhotos must be an object of section photos.' };
  const out: NonNullable<QueuedLead['previewPhotos']> = {};
  const entries = Object.entries(v as Record<string, unknown>);
  if (entries.length > 40) return { ok: false, error: 'previewPhotos has too many sections.' };
  for (const [slot, raw] of entries) {
    if (!isPreviewSlot(slot)) return { ok: false, error: `previewPhotos: "${slot}" is not a preview section.` };
    if (raw === null) continue;
    const p = raw as { kind?: unknown; fileId?: unknown; url?: unknown };
    if (p.kind === 'upload' && isFileId(p.fileId)) {
      out[slot] = { kind: 'upload', fileId: p.fileId, url: leadFileUrl(leadId, p.fileId) };
    } else if (p.kind === 'link') {
      const url = previewLink(p.url);
      if (!url) return { ok: false, error: 'previewPhotos: a link must be an https address.' };
      out[slot] = { kind: 'link', url };
    } else {
      return { ok: false, error: 'previewPhotos: each photo is an upload (fileId) or a link (url).' };
    }
  }
  return { ok: true, photos: out };
}

/**
 * The section photos once one of the lead's files is deleted (from the card's Files list): a section
 * that showed it goes back to what it would show otherwise, rather than a broken image. Null when
 * no section used the file.
 */
export function withoutFile(photos: QueuedLead['previewPhotos'] | undefined, fileId: string): NonNullable<QueuedLead['previewPhotos']> | null {
  const all = Object.entries(photos ?? {}) as [PreviewPhotoSlot, LeadPreviewPhoto][];
  if (!all.some(([, p]) => p?.kind === 'upload' && p.fileId === fileId)) return null;
  return Object.fromEntries(all.filter(([, p]) => p && !(p.kind === 'upload' && p.fileId === fileId)));
}

const same = (a: LeadPreviewPhoto | undefined, b: LeadPreviewPhoto | undefined) => (a?.url ?? '') === (b?.url ?? '');

/** The trail for a change to the section photos: set, changed or removed, section by section. */
export function previewPhotosActivity(
  before: QueuedLead['previewPhotos'] | undefined,
  after: NonNullable<QueuedLead['previewPhotos']>,
  serviceNames: string[],
): ActivityEntry[] {
  const b = before ?? {};
  const slots = [...new Set([...Object.keys(b), ...Object.keys(after)])] as PreviewPhotoSlot[];
  const out: ActivityEntry[] = [];
  for (const s of slots) {
    if (same(b[s], after[s])) continue;
    const label = slotLabel(s, serviceNames);
    const text = !b[s] ? PREVIEW_PHOTO_UI.set(label) : !after[s] ? PREVIEW_PHOTO_UI.removed(label) : PREVIEW_PHOTO_UI.changed(label);
    out.push({ kind: 'photo', text });
  }
  return out;
}
