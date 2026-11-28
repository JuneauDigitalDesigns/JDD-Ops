import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { getLead, leadQueueConfigured } from '@/lib/leadQueue';
import { leadMailContext } from '@/lib/coldEmail/context';
import { coldStoreConfigured, listTemplates } from '@/lib/coldEmail/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * What a lead card's Email tab needs: the address checks, this lead's sends, today's count, the
 * sender's settings, the templates and the mockup link. Read-only.
 */
export async function GET(req: Request, { params }: { params: { id: string } }) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  if (!leadQueueConfigured() || !coldStoreConfigured()) return NextResponse.json({ error: 'KV is not configured.' }, { status: 503 });
  const lead = await getLead(params.id);
  if (!lead) return NextResponse.json({ error: 'Lead not found.' }, { status: 404 });
  const [ctx, templates] = await Promise.all([leadMailContext(lead), listTemplates()]);
  return NextResponse.json({ ...ctx, templates: templates.filter((t) => !t.archived) }, { headers: { 'Cache-Control': 'no-store' } });
}
