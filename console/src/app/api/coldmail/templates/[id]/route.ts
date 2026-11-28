import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { appendAudit } from '@/lib/audit';
import { parseTemplate } from '@/lib/coldEmail/input';
import { coldStoreConfigured, getTemplate, saveTemplate, setTemplateArchived } from '@/lib/coldEmail/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * One template.
 *   GET   → { template }
 *   PUT   → { template }   save { name, fit, subject, body }; a changed subject or body is a new version
 *   PATCH → { template }   { archived: boolean }
 */
const bad = (req: Request) =>
  !isLoopback(req) ? NextResponse.json({ error: 'local-only' }, { status: 403 })
  : !coldStoreConfigured() ? NextResponse.json({ error: 'KV is not configured.' }, { status: 503 })
  : null;

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const refused = bad(req);
  if (refused) return refused;
  const template = await getTemplate(params.id);
  return template ? NextResponse.json({ template }, { headers: { 'Cache-Control': 'no-store' } }) : NextResponse.json({ error: 'Template not found.' }, { status: 404 });
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  const refused = bad(req);
  if (refused) return refused;
  const parsed = parseTemplate(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const template = await saveTemplate(params.id, parsed.value);
  if (!template) return NextResponse.json({ error: 'Template not found.' }, { status: 404 });
  appendAudit({ slug: 'leads', action: 'coldmail.template.save', ok: true, summary: 'Cold email template saved', detail: { templateId: template.id, version: template.version } });
  return NextResponse.json({ template });
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const refused = bad(req);
  if (refused) return refused;
  const body = (await req.json().catch(() => null)) as { archived?: unknown } | null;
  if (typeof body?.archived !== 'boolean') return NextResponse.json({ error: 'archived must be true or false.' }, { status: 400 });
  const template = await setTemplateArchived(params.id, body.archived);
  if (!template) return NextResponse.json({ error: 'Template not found.' }, { status: 404 });
  appendAudit({ slug: 'leads', action: 'coldmail.template.archive', ok: true, summary: body.archived ? 'Cold email template archived' : 'Cold email template restored', detail: { templateId: template.id } });
  return NextResponse.json({ template });
}
