import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { getLead, leadQueueConfigured, patchLead } from '@/lib/leadQueue';
import { ACTIVITY_TEXT, fileKindText, sizeText } from '@/lib/leadActivity';
import { MAX_FILE_BYTES, isLeadId, leadFileUrl, listLeadFiles, saveLeadFile, sniffFile } from '@/lib/leadFiles';
import { checkUpload } from '@/lib/uploadCheck';
import { appendAudit } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * A lead's files (lib/leadFiles.ts), kept on this machine's disk only.
 *   GET  → { files }                 the list, newest first
 *   POST → { file, url }             one file; the body is its bytes, `x-file-name` its name
 *          ?purpose=note             an image for Notes: a raster image or nothing
 *          ?purpose=preview          a photo for a preview section (2026-11-18): the same rule
 * Loopback only, here as well as in the middleware: the middleware leaves GET alone.
 * Errors come back as a short code (`type`, `size`, `count`, `image-only`, ...) the card words.
 */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  if (!isLeadId(params.id)) return NextResponse.json({ error: 'bad-lead' }, { status: 400 });
  return NextResponse.json({ files: listLeadFiles(params.id) }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: Request, { params }: { params: { id: string } }) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  if (!isLeadId(params.id)) return NextResponse.json({ error: 'bad-lead' }, { status: 400 });
  // Refused before the body is read when it says it's too big; the real size is checked after.
  if (Number(req.headers.get('content-length') ?? 0) > MAX_FILE_BYTES) return NextResponse.json({ error: 'size' }, { status: 413 });
  if (!leadQueueConfigured()) return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  if (!(await getLead(params.id))) return NextResponse.json({ error: 'no-lead' }, { status: 404 });

  const purpose = new URL(req.url).searchParams.get('purpose');
  const imageOnly = purpose === 'note' || purpose === 'preview';
  let name = '';
  try {
    name = decodeURIComponent(req.headers.get('x-file-name') ?? '');
  } catch {
    name = '';
  }
  const buf = Buffer.from(await req.arrayBuffer());
  // An image must also decode, the way the export's pipeline does (lib/uploadCheck.ts), before
  // anything is written: a file whose first bytes say PNG but whose body is broken is refused.
  if (sniffFile(buf, name)?.image && !(await checkUpload(buf, name, { allowSvg: false })).ok) {
    return NextResponse.json({ error: 'type' }, { status: 400 });
  }
  const out = saveLeadFile(params.id, buf, name, { imageOnly });
  if (!out.ok) return NextResponse.json({ error: out.code }, { status: out.code === 'size' ? 413 : 400 });
  // The lead's trail (lib/leadActivity.ts): the kind and size, never the name. A trail that can't be
  // written doesn't undo a file that was kept.
  await patchLead(params.id, {
    activity: {
      kind: 'file',
      text:
        purpose === 'preview' ? ACTIVITY_TEXT.previewImageUploaded(sizeText(out.file.size))
        : purpose === 'note' ? ACTIVITY_TEXT.noteImageAdded(sizeText(out.file.size))
        : ACTIVITY_TEXT.fileAttached(fileKindText(out.file.ext), sizeText(out.file.size)),
    },
  }).catch((e) => console.error('[/api/leads/files] trail not written', e instanceof Error ? e.message : 'unknown'));
  appendAudit({
    slug: 'leads',
    action: 'lead.file.add',
    ok: true,
    summary: purpose === 'preview' ? 'Photo uploaded for a lead’s preview' : imageOnly ? 'Image added to a lead’s notes' : 'File attached to a lead',
    // Ids and the size only, never the name.
    detail: { leadId: params.id, fileId: out.file.id, size: out.file.size },
  });
  return NextResponse.json({ file: out.file, url: leadFileUrl(params.id, out.file.id) });
}
