import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { deleteLeadFile, fileHeaders, isFileId, isLeadId, readLeadFile } from '@/lib/leadFiles';
import { appendAudit } from '@/lib/audit';
import { getLead, leadQueueConfigured, patchLead } from '@/lib/leadQueue';
import { ACTIVITY_TEXT } from '@/lib/leadActivity';
import { previewPhotosActivity, withoutFile } from '@/lib/leadPreviewPhotos';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * One file on a lead (lib/leadFiles.ts).
 *   GET     the bytes: inline for an image or a PDF, a download for anything else
 *           ?download=1 always downloads
 *   DELETE  removes it
 * Loopback only, here as well as in the middleware: the middleware leaves GET alone, and these are
 * prospects' documents. Served nosniff and no-store, with the type the bytes were checked as.
 */
export async function GET(req: Request, { params }: { params: { id: string; fileId: string } }) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  if (!isLeadId(params.id) || !isFileId(params.fileId)) return NextResponse.json({ error: 'not-found' }, { status: 404 });
  const found = readLeadFile(params.id, params.fileId);
  if (!found) return NextResponse.json({ error: 'not-found' }, { status: 404 });
  const download = new URL(req.url).searchParams.get('download') === '1';
  return new NextResponse(new Uint8Array(found.bytes), { status: 200, headers: fileHeaders(found.file, download) });
}

export async function DELETE(req: Request, { params }: { params: { id: string; fileId: string } }) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  if (!isLeadId(params.id) || !isFileId(params.fileId)) return NextResponse.json({ error: 'not-found' }, { status: 404 });
  const had = deleteLeadFile(params.id, params.fileId);
  if (!had) return NextResponse.json({ error: 'not-found' }, { status: 404 });
  // The lead's trail (lib/leadActivity.ts). Best effort: the file is already gone. A preview section
  // that showed it (lib/leadPreviewPhotos.ts) goes back to its stock photo, in the same write.
  if (leadQueueConfigured()) {
    try {
      const lead = await getLead(params.id);
      const photos = lead ? withoutFile(lead.previewPhotos, params.fileId) : null;
      const names = [...(lead?.services ?? []), ...(lead?.scan?.services ?? []).map((s) => s.value)];
      const cleared = photos && lead ? previewPhotosActivity(lead.previewPhotos, photos, names) : [];
      await patchLead(params.id, { activity: [{ kind: 'file', text: ACTIVITY_TEXT.fileRemoved }, ...cleared], previewPhotos: photos ?? undefined });
    } catch (e) {
      console.error('[/api/leads/files] trail not written', e instanceof Error ? e.message : 'unknown');
    }
  }
  appendAudit({
    slug: 'leads',
    action: 'lead.file.remove',
    ok: true,
    summary: 'File removed from a lead',
    detail: { leadId: params.id, fileId: params.fileId },
  });
  return NextResponse.json({ ok: true });
}
