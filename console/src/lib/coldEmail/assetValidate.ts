/**
 * Validating a file for the flyer or the monogram, and (for an image) reading its real size.
 * Client-safe and pure — no disk I/O, so this is testable directly, unlike `assets.ts` (which
 * imports this for `saveAsset`, the disk-writing half) or any other module marked `server-only`.
 */
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import type { ColdAssetMeta } from './types';

export type AssetKind = 'flyer' | 'logo';

export const MAX_BYTES: Record<AssetKind, number> = { flyer: 5 * 1024 * 1024, logo: 2 * 1024 * 1024 };
/** The monogram is stored 88px tall: twice the 44px it is shown at, for sharp screens. */
export const LOGO_HEIGHT = 88;

export interface Sniffed { mime: string; ext: string }

/** By the file's first bytes, never its name. Flyer: PNG, JPEG or PDF. Monogram: PNG or JPEG. */
export function sniffAsset(kind: AssetKind, buf: Buffer): Sniffed | null {
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: 'png' };
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (kind === 'flyer' && buf.length >= 5 && buf.subarray(0, 5).toString('latin1') === '%PDF-') return { mime: 'application/pdf', ext: 'pdf' };
  return null;
}

/** A PNG's size from its header. */
export function pngSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

export const sha = (buf: Buffer) => createHash('sha256').update(buf).digest('hex');

export type PrepareResult = { ok: true; meta: ColdAssetMeta; bytes: Buffer } | { ok: false; error: 'type' | 'size' | 'unreadable' };

/**
 * Validate a file for the given kind and, for an image, read its real size — the shared half of
 * `saveAsset` (which also writes it to disk, replacing the default) and a one-email-only attachment
 * override (lib/coldEmail/send/route.ts), which never touches disk. A monogram is flattened onto
 * white and sized for email: one with a see-through background would lose its black letters in
 * dark-mode mail apps.
 */
export async function prepareAsset(kind: AssetKind, raw: Buffer, name: string): Promise<PrepareResult> {
  if (raw.length > MAX_BYTES[kind]) return { ok: false, error: 'size' };
  const sniffed = sniffAsset(kind, raw);
  if (!sniffed) return { ok: false, error: 'type' };
  let bytes = raw;
  let mime = sniffed.mime;
  let ext = sniffed.ext;
  let dims: { width?: number; height?: number } = {};
  try {
    if (kind === 'logo') {
      bytes = await sharp(raw).flatten({ background: '#ffffff' }).resize({ height: LOGO_HEIGHT }).png().toBuffer();
      mime = 'image/png';
      ext = 'png';
      dims = pngSize(bytes) ?? {};
    } else if (mime !== 'application/pdf') {
      const m = await sharp(raw).metadata();
      dims = { width: m.width, height: m.height };
    }
  } catch {
    return { ok: false, error: 'unreadable' };
  }
  const clean = name.replace(/[^\w.\- ]+/g, '').trim().slice(0, 80) || `${kind}.${ext}`;
  const meta: ColdAssetMeta = { kind, name: clean, size: bytes.length, mime, ...dims, sha256: sha(bytes), updatedAt: Date.now(), builtIn: false };
  return { ok: true, meta, bytes };
}
