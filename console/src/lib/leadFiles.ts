/**
 * Files on a lead (Xander, 2026-11-18, option A): attachments, and the images dropped or pasted
 * into the lead's Notes. Stored on this machine's disk only, at console/.state/lead-files/{leadId}/
 * (gitignored with the rest of .state/). Nothing goes to Vercel, the agency or any other service:
 * these are prospects' documents, and the console is one machine bound to 127.0.0.1.
 *
 * Each file is two entries in its lead's folder: `{fileId}.bin` (the bytes, exactly as uploaded)
 * and `{fileId}.json` (its name, size, type and date). The names stay on disk too: nothing about a
 * file is written to the lead record in the agency's KV.
 *
 * What a file is comes from its bytes, never its name or the browser's word for it (`sniffFile`).
 * Raster images (PNG, JPEG, WebP, GIF) and PDFs are shown inline; everything else downloads. SVG is
 * refused: it can carry script.
 *
 * Its lifecycle:
 *   - removed one at a time from the card;
 *   - the lead's folder goes when the lead is deleted (DELETE /api/leads);
 *   - a lead converted to a client keeps its files (the lead carries on in Client Lead Cards);
 *   - teardown purges the folder of the client's linked lead (the teardown route);
 *   - a folder whose lead no longer exists is swept (`sweepOrphanLeadFiles`, from GET /api/leads).
 *
 * No `server-only`, so the tests can call it; only the routes import it. Every function takes the
 * root folder, so the tests run against a temporary one.
 */
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { sniffImage } from './uploadCheck';

/** console/.state/lead-files: beside the audit log (lib/audit.ts resolves .state the same way). */
export const LEAD_FILES_ROOT = resolve(process.cwd(), '.state', 'lead-files');

/** An image in Notes: 10 MB. */
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
/** An attachment: 25 MB. */
export const MAX_FILE_BYTES = 25 * 1024 * 1024;
/** A lead holds at most 50 files, note images included. */
export const MAX_FILES_PER_LEAD = 50;
/** The longest name kept, in characters. */
const MAX_NAME = 200;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Every lead id is a crypto.randomUUID() (the agency's /api/lead, its demo-call ingest, and this console). */
export const isLeadId = (id: unknown): id is string => typeof id === 'string' && UUID.test(id);
export const isFileId = (id: unknown): id is string => typeof id === 'string' && UUID.test(id);

/** What the bytes are, and how to serve them. */
export interface FileKind {
  mime: string;
  ext: string;
  /** Shown in the browser (images, PDFs); every other kind downloads. */
  inline: boolean;
  image: boolean;
}

const OOXML: Record<string, string> = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};
const OLE: Record<string, string> = {
  doc: 'application/msword',
  xls: 'application/vnd.ms-excel',
  ppt: 'application/vnd.ms-powerpoint',
};
const TEXT: Record<string, string> = { txt: 'text/plain; charset=utf-8', csv: 'text/csv; charset=utf-8' };
const IMAGE: Record<string, string> = { '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };

const extOf = (name: string) => /\.([a-z0-9]{1,8})$/i.exec(name)?.[1].toLowerCase() ?? '';
const starts = (buf: Buffer, bytes: number[]) => bytes.every((b, i) => buf[i] === b);

/**
 * What a file is, by its bytes. Office formats are containers (a zip, an OLE file), so their bytes
 * say "a zip" or "an OLE file" and the name says which kind; a name of another kind is refused.
 * Text must be UTF-8 with no NUL byte. Null when it's none of the kinds a lead may hold.
 */
export function sniffFile(buf: Buffer, name: string): FileKind | null {
  const img = sniffImage(buf);
  if (img && IMAGE[img]) return { mime: IMAGE[img], ext: img.slice(1), inline: true, image: true };
  if (img) return null; // SVG and AVIF: not held.
  const ext = extOf(name);
  if (buf.length >= 5 && buf.subarray(0, 5).toString('latin1') === '%PDF-') return { mime: 'application/pdf', ext: 'pdf', inline: true, image: false };
  if (starts(buf, [0x50, 0x4b, 0x03, 0x04]) && OOXML[ext]) return { mime: OOXML[ext], ext, inline: false, image: false };
  if (starts(buf, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]) && OLE[ext]) return { mime: OLE[ext], ext, inline: false, image: false };
  if (TEXT[ext]) {
    if (buf.includes(0)) return null;
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(buf);
    } catch {
      return null;
    }
    return { mime: TEXT[ext], ext, inline: false, image: false };
  }
  return null;
}

/** A display name: no folders, no control characters, at most 200 characters, never blank. */
export function cleanFileName(raw: string, ext: string): string {
  const base = raw.split(/[\\/]/).pop() ?? '';
  // eslint-disable-next-line no-control-regex
  const clean = base.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, MAX_NAME);
  return clean || `file.${ext}`;
}

export interface LeadFile {
  id: string;
  name: string;
  size: number;
  mime: string;
  ext: string;
  inline: boolean;
  image: boolean;
  /** Epoch ms. */
  addedAt: number;
}

const leadDir = (root: string, leadId: string) => join(root, leadId);

/** The lead's files, newest first. Empty for an unknown or malformed lead id. */
export function listLeadFiles(leadId: string, root = LEAD_FILES_ROOT): LeadFile[] {
  if (!isLeadId(leadId)) return [];
  const dir = leadDir(root, leadId);
  if (!existsSync(dir)) return [];
  const out: LeadFile[] = [];
  for (const f of readdirSync(dir)) {
    if (!f.endsWith('.json') || !isFileId(f.slice(0, -5))) continue;
    try {
      const meta = JSON.parse(readFileSync(join(dir, f), 'utf8')) as LeadFile;
      if (isFileId(meta.id) && existsSync(join(dir, `${meta.id}.bin`))) out.push(meta);
    } catch {
      /* a half-written entry is skipped, never shown */
    }
  }
  return out.sort((a, b) => b.addedAt - a.addedAt);
}

export type SaveResult = { ok: true; file: LeadFile } | { ok: false; code: 'type' | 'size' | 'count' | 'image-only' | 'bad-lead' };

/**
 * Keep one file on a lead. `imageOnly` is for Notes: a raster image or nothing. The limits are
 * checked against the real bytes; the size a browser claims counts for nothing.
 */
export function saveLeadFile(
  leadId: string,
  buf: Buffer,
  name: string,
  opts: { imageOnly: boolean; now?: number; root?: string },
): SaveResult {
  const root = opts.root ?? LEAD_FILES_ROOT;
  if (!isLeadId(leadId)) return { ok: false, code: 'bad-lead' };
  const kind = sniffFile(buf, name);
  if (!kind) return { ok: false, code: 'type' };
  if (opts.imageOnly && !kind.image) return { ok: false, code: 'image-only' };
  // An image is held to 10 MB wherever it's added; anything else to 25 MB.
  if (buf.length === 0 || buf.length > (kind.image ? MAX_IMAGE_BYTES : MAX_FILE_BYTES)) return { ok: false, code: 'size' };
  if (listLeadFiles(leadId, root).length >= MAX_FILES_PER_LEAD) return { ok: false, code: 'count' };
  const dir = leadDir(root, leadId);
  mkdirSync(dir, { recursive: true });
  const file: LeadFile = {
    id: randomUUID(),
    name: cleanFileName(name, kind.ext),
    size: buf.length,
    mime: kind.mime,
    ext: kind.ext,
    inline: kind.inline,
    image: kind.image,
    addedAt: opts.now ?? Date.now(),
  };
  // Bytes first, then the entry that lists them: a crash between the two leaves nothing listed.
  writeFileSync(join(dir, `${file.id}.bin`), buf);
  writeFileSync(join(dir, `${file.id}.json`), JSON.stringify(file));
  return { ok: true, file };
}

/** One file's entry and bytes, or null. */
export function readLeadFile(leadId: string, fileId: string, root = LEAD_FILES_ROOT): { file: LeadFile; bytes: Buffer } | null {
  if (!isLeadId(leadId) || !isFileId(fileId)) return null;
  const dir = leadDir(root, leadId);
  try {
    const file = JSON.parse(readFileSync(join(dir, `${fileId}.json`), 'utf8')) as LeadFile;
    if (file.id !== fileId) return null;
    return { file, bytes: readFileSync(join(dir, `${fileId}.bin`)) };
  } catch {
    return null;
  }
}

/** Remove one file. True if it was there. */
export function deleteLeadFile(leadId: string, fileId: string, root = LEAD_FILES_ROOT): boolean {
  if (!isLeadId(leadId) || !isFileId(fileId)) return false;
  const dir = leadDir(root, leadId);
  const had = existsSync(join(dir, `${fileId}.json`)) || existsSync(join(dir, `${fileId}.bin`));
  // The entry first, so a file half-removed is never listed.
  rmSync(join(dir, `${fileId}.json`), { force: true });
  rmSync(join(dir, `${fileId}.bin`), { force: true });
  return had;
}

/** Remove a lead's whole folder. Returns how many files went. */
export function purgeLeadFiles(leadId: string, root = LEAD_FILES_ROOT): number {
  if (!isLeadId(leadId)) return 0;
  const dir = leadDir(root, leadId);
  if (!existsSync(dir)) return 0;
  const n = listLeadFiles(leadId, root).length;
  rmSync(dir, { recursive: true, force: true });
  return n;
}

/**
 * Remove the folders of leads that no longer exist. `leadExists` asks the lead store about one id;
 * a failed answer keeps the folder (never delete on doubt). Returns the ids swept.
 */
export async function sweepOrphanLeadFiles(
  leadExists: (id: string) => Promise<boolean>,
  root = LEAD_FILES_ROOT,
): Promise<string[]> {
  if (!existsSync(root)) return [];
  const swept: string[] = [];
  for (const id of readdirSync(root)) {
    if (!isLeadId(id)) continue;
    let exists = true;
    try {
      exists = await leadExists(id);
    } catch {
      exists = true;
    }
    if (!exists) {
      rmSync(leadDir(root, id), { recursive: true, force: true });
      swept.push(id);
    }
  }
  return swept;
}

/** The address a note's image points at, and the only one the notes sanitizer lets through. */
export const leadFileUrl = (leadId: string, fileId: string) => `/api/leads/${leadId}/files/${fileId}`;

/** The headers a file is served with: inline only for images and PDFs; never sniffed, never cached. */
export function fileHeaders(file: LeadFile, download: boolean): Record<string, string> {
  const inline = file.inline && !download;
  const ascii = file.name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return {
    'Content-Type': file.mime,
    'Content-Length': String(file.size),
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  };
}
