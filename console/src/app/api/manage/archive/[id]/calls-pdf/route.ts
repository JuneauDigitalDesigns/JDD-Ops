import { NextResponse } from 'next/server';
import { deleteCallsPdf, readArchiveRecord, readCallsPdf } from '@/lib/archive';
import { appendAudit } from '@/lib/audit';

/** The calls PDF a teardown saved before it deleted anything: download it, or delete it once sent. */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Params = { params: { id: string } };

export async function GET(_req: Request, { params }: Params) {
  const record = readArchiveRecord(params.id);
  const bytes = record && readCallsPdf(record);
  if (!record || !bytes) return NextResponse.json({ error: 'No calls PDF is saved for this client.' }, { status: 404 });
  return new Response(new Uint8Array(bytes), {
    headers: {
      'content-type': 'application/pdf',
      'content-disposition': `attachment; filename="${record.slug}-calls.pdf"`,
      'cache-control': 'no-store',
    },
  });
}

export async function DELETE(_req: Request, { params }: Params) {
  const record = readArchiveRecord(params.id);
  if (!record || !readCallsPdf(record)) return NextResponse.json({ error: 'No calls PDF is saved for this client.' }, { status: 404 });
  try {
    deleteCallsPdf(record);
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Could not delete the PDF.' }, { status: 500 });
  }
  appendAudit({ slug: record.slug, action: 'client.calls-pdf.delete', ok: true, summary: 'Deleted the saved calls PDF', detail: { archiveId: record.id } });
  return NextResponse.json({ ok: true });
}
