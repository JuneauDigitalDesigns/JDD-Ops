import 'server-only';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pngSize, prepareAsset, sha, type AssetKind } from './assetValidate';
import type { ColdAssetMeta } from './types';

export type { AssetKind, PrepareResult } from './assetValidate';
export { MAX_BYTES, prepareAsset, sniffAsset } from './assetValidate';

/**
 * The two files every cold email carries: the flyer (an attachment) and the monogram (an inline
 * image beside the signature).
 *
 * Both ship with the console in data/cold-email, so it works from the first run. Replacing one in
 * Sender setup writes it to .state/cold-email/ (gitignored, this machine only), which then wins.
 * Validating a file (`prepareAsset`, `sniffAsset`) lives in assetValidate.ts: pure, no disk I/O, so
 * it can be imported directly by tests, unlike this file (`server-only`).
 */
const BUILT_IN_DIR = resolve(process.cwd(), 'data', 'cold-email');
const STATE_DIR = resolve(process.cwd(), '.state', 'cold-email');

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

/** Replace the flyer or the monogram on disk, so it becomes the new default for every future email. */
export async function saveAsset(kind: AssetKind, raw: Buffer, name: string): Promise<SaveAssetResult> {
  const prepared = await prepareAsset(kind, raw, name);
  if (!prepared.ok) return prepared;
  const ext = prepared.meta.mime === 'application/pdf' ? 'pdf' : prepared.meta.mime === 'image/jpeg' ? 'jpg' : 'png';
  mkdirSync(STATE_DIR, { recursive: true });
  const file = resolve(STATE_DIR, `${kind}.${ext}`);
  writeFileSync(`${file}.tmp`, prepared.bytes);
  renameSync(`${file}.tmp`, file);
  writeFileSync(resolve(STATE_DIR, `${kind}.json`), JSON.stringify(prepared.meta, null, 2));
  return { ok: true, meta: prepared.meta };
}

export { logoShownSize } from './message';
