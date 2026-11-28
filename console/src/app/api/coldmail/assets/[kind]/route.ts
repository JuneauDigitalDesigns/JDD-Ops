import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { appendAudit } from '@/lib/audit';
import { MAX_BYTES, readAsset, saveAsset, type AssetKind } from '@/lib/coldEmail/assets';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The flyer and the monogram.
 *   GET  → the file's bytes (for the page's previews)
 *   POST → { meta }   replace it; the body is the bytes, `x-file-name` the name
 */
const kindOf = (k: string): AssetKind | null => (k === 'flyer' || k === 'logo' ? k : null);

export async function GET(req: Request, { params }: { params: { kind: string } }) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  const kind = kindOf(params.kind);
  if (!kind) return NextResponse.json({ error: 'Unknown file.' }, { status: 404 });
  const a = readAsset(kind);
  if (!a) return NextResponse.json({ error: 'Not uploaded.' }, { status: 404 });
  return new NextResponse(new Uint8Array(a.bytes), {
    headers: { 'Content-Type': a.meta.mime, 'Cache-Control': 'no-store', 'Content-Disposition': `inline; filename="${a.meta.name}"`, 'X-Content-Type-Options': 'nosniff' },
  });
}

export async function POST(req: Request, { params }: { params: { kind: string } }) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  const kind = kindOf(params.kind);
  if (!kind) return NextResponse.json({ error: 'Unknown file.' }, { status: 404 });
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES[kind]) return NextResponse.json({ error: 'size' }, { status: 413 });
  let name = '';
  try { name = decodeURIComponent(req.headers.get('x-file-name') ?? ''); } catch { name = ''; }
  const out = await saveAsset(kind, Buffer.from(await req.arrayBuffer()), name);
  if (!out.ok) return NextResponse.json({ error: out.error }, { status: out.error === 'size' ? 413 : 400 });
  appendAudit({ slug: 'leads', action: 'coldmail.asset', ok: true, summary: kind === 'flyer' ? 'Cold email flyer replaced' : 'Cold email monogram replaced', detail: { kind, size: out.meta.size, sha256: out.meta.sha256 } });
  return NextResponse.json({ meta: out.meta });
}
