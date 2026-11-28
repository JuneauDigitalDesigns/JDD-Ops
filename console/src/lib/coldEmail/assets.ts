import 'server-only';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import type { ColdAssetMeta } from './types';

/**
 * The two files every cold email carries: the flyer (an attachment) and the monogram (an inline
 * image beside the signature).
 *
 * Both ship with the console in data/cold-email, so it works from the first run. Replacing one in
 * Sender setup writes it to .state/cold-email/ (gitignored, this machine only), which then wins.
 */
export type AssetKind = 'flyer' | 'logo';

const BUILT_IN_DIR = resolve(process.cwd(), 'data', 'cold-email');
const STATE_DIR = resolve(process.cwd(), '.state', 'cold-email');

export const MAX_BYTES: Record<AssetKind, number> = { flyer: 5 * 1024 * 1024, logo: 2 * 1024 * 1024 };
/** The monogram is stored 88px tall: twice the 44px it is shown at, for sharp screens. */
const LOGO_HEIGHT = 88;


interface Sniffed { mime: string; ext: string }

/** By the file's first bytes, never its name. Flyer: PNG, JPEG or PDF. Monogram: PNG or JPEG. */
export function sniffAsset(kind: AssetKind, buf: Buffer): Sniffed | null {
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { mime: 'image/png', ext: 'png' };
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  if (kind === 'flyer' && buf.length >= 5 && buf.subarray(0, 5).toString('latin1') === '%PDF-') return { mime: 'application/pdf', ext: 'pdf' };
  return null;
}

/** A PNG's size from its header. */
function pngSize(buf: Buffer): { width: number; height: number } | null {
  if (buf.length < 24) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

const sha = (buf: Buffer) => createHash('sha256').update(buf).digest('hex');

function builtIn(kind: AssetKind): { meta: ColdAssetMeta; bytes: Buffer } | null {
  const file = resolve(BUILT_IN_DIR, `${kind}.png`);
  if (!existsSync(file)) return null;
  const bytes = readFileSync(file);
  const size = pngSize(bytes);
  return {
    bytes,
    meta: { kind, name: kind === 'flyer' ? 'flyer.png' : 'jdd-monogram.png', size: bytes.length, mime: 'image/png', ...size, sha256: sha(bytes), updatedAt: 0, builtIn: true },
  };
}

/** The file in use: the uploaded one if there is one, else the built-in one. */
export function readAsset(kind: AssetKind): { meta: ColdAssetMeta; bytes: Buffer } | null {
  const metaFile = resolve(STATE_DIR, `${kind}.json`);
  if (existsSync(metaFile)) {
    try {
      const meta = JSON.parse(readFileSync(metaFile, 'utf8')) as ColdAssetMeta;
      const ext = meta.mime === 'application/pdf' ? 'pdf' : meta.mime === 'image/jpeg' ? 'jpg' : 'png';
      const file = resolve(STATE_DIR, `${kind}.${ext}`);
      if (existsSync(file)) return { meta, bytes: readFileSync(file) };
    } catch {
      // A broken record falls back to the built-in file rather than sending nothing.
    }
  }
  return builtIn(kind);
}

export type SaveAssetResult = { ok: true; meta: ColdAssetMeta } | { ok: false; error: 'type' | 'size' | 'unreadable' };

/**
 * Replace the flyer or the monogram. A monogram is flattened onto white and sized for email: one
 * with a see-through background would lose its black letters in dark-mode mail apps.
 */
export async function saveAsset(kind: AssetKind, raw: Buffer, name: string): Promise<SaveAssetResult> {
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
  mkdirSync(STATE_DIR, { recursive: true });
  const clean = name.replace(/[^\w.\- ]+/g, '').trim().slice(0, 80) || `${kind}.${ext}`;
  const meta: ColdAssetMeta = { kind, name: clean, size: bytes.length, mime, ...dims, sha256: sha(bytes), updatedAt: Date.now(), builtIn: false };
  const file = resolve(STATE_DIR, `${kind}.${ext}`);
  writeFileSync(`${file}.tmp`, bytes);
  renameSync(`${file}.tmp`, file);
  writeFileSync(resolve(STATE_DIR, `${kind}.json`), JSON.stringify(meta, null, 2));
  return { ok: true, meta };
}

export { logoShownSize } from './message';
