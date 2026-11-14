/**
 * A lead's accepted photos, downloaded on conversion and only then (sales tool, 2026-11-14).
 *
 * Until a lead becomes a client its photos are URLs that the preview hotlinks. On conversion each
 * one is fetched once, run through the upload route's own content check (lib/uploadCheck.ts:
 * the bytes must be a real, decodable image) and the photo checks again (the file may have
 * changed since the scan), then staged in console/.uploads as `upload://<id>.<ext>`, exactly like
 * an operator upload. The export's image pipeline encodes staged refs (lib/image-pipeline.ts), so
 * these photos get the same compression, orientation fix and metadata stripping as any other.
 *
 * A photo that fails any step is skipped, never placed by its remote URL.
 *
 * No `server-only` so the tests can call it with an injected fetch; only server code imports it.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { checkUpload } from '@/lib/uploadCheck';
import { checkPhoto } from '@/lib/photoCheck';
import { isPublicHost, SCAN_USER_AGENT, type FetchLike } from '@/lib/leadScan';
import type { LeadPhoto } from '@/lib/leadTypes';
import type { LeadPhotoRef } from '@/lib/leadFacts';

const MAX_BYTES = 15 * 1024 * 1024;
const TIMEOUT_MS = 15_000;

async function download(fetchFn: FetchLike, url: string): Promise<{ buf: Buffer; type: string } | null> {
  try {
    const u = new URL(url);
    if ((u.protocol !== 'https:' && u.protocol !== 'http:') || !isPublicHost(u.hostname)) return null;
  } catch {
    return null;
  }
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    // No redirects: the scan stored the URL it ended on.
    const res = await fetchFn(url, { signal: ctrl.signal, redirect: 'error', headers: { 'user-agent': SCAN_USER_AGENT } });
    if (!res.ok) return null;
    if (Number(res.headers.get('content-length') ?? 0) > MAX_BYTES) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > MAX_BYTES) return null;
    return { buf, type: res.headers.get('content-type') ?? '' };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

/** Download, check and stage each photo. Returns the staged refs in the lead's order. */
export async function stageLeadPhotos(
  photos: LeadPhoto[],
  opts: { fetch?: FetchLike; stageDir?: string } = {},
): Promise<{ refs: LeadPhotoRef[]; skipped: string[] }> {
  const fetchFn = opts.fetch ?? fetch;
  const stageDir = opts.stageDir ?? resolve(process.cwd(), '.uploads');
  const refs: LeadPhotoRef[] = [];
  const skipped: string[] = [];
  for (const p of photos) {
    const got = await download(fetchFn, p.url);
    if (!got) { skipped.push(p.url); continue; }
    const upload = await checkUpload(got.buf, p.url, { allowSvg: false });
    if (!upload.ok) { skipped.push(p.url); continue; }
    const photo = await checkPhoto(got.buf, got.type);
    if (!photo.ok) { skipped.push(p.url); continue; }
    mkdirSync(stageDir, { recursive: true });
    const id = `${randomUUID()}${upload.ext}`;
    writeFileSync(resolve(stageDir, id), got.buf);
    refs.push({ ref: `upload://${id}`, alt: p.alt ?? '' });
  }
  return { refs, skipped };
}
