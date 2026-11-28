import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { appendAudit } from '@/lib/audit';
import { parseTemplate } from '@/lib/coldEmail/input';
import { coldStoreConfigured, createTemplate, listTemplates } from '@/lib/coldEmail/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Cold email templates.
 *   GET  → { templates }   every template, archived ones too (the page hides them)
 *   POST → { template }    a new one: { name, fit, subject, body }
 */
export async function GET(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  if (!coldStoreConfigured()) return NextResponse.json({ error: 'KV is not configured.' }, { status: 503 });
  return NextResponse.json({ templates: await listTemplates() }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function POST(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  if (!coldStoreConfigured()) return NextResponse.json({ error: 'KV is not configured.' }, { status: 503 });
  const parsed = parseTemplate(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const template = await createTemplate(parsed.value);
  appendAudit({ slug: 'leads', action: 'coldmail.template.save', ok: true, summary: 'Cold email template created', detail: { templateId: template.id, version: template.version } });
  return NextResponse.json({ template });
}
