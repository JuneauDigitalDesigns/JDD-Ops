import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { leadQueueConfigured, getLead } from '@/lib/leadQueue';
import { MockupError } from '@/lib/mockupStore';
import { mockupSlugFor } from '@/lib/mockups';
import { clearMockup, closeStateOf, isTradeVertical, startBuildForLead } from '@/lib/siteBuilds';
import { readOrderByLead } from '@/lib/salesOrders';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Drop a lead on a Site builds tile: fill that trade's mockup from the lead card and open its build.
 *
 * Body `{ vertical, clear? }`. A mockup holding another lead answers 409 with that lead and where its
 * close stands; `clear: true` (the ask's "Clear and start") puts the mockup back to its default first,
 * live link included, and is refused while that lead is waiting on payment. The same lead reopens
 * its build as it is. Nothing is called at a vendor except the mockup's own repo push on a clear.
 */
export async function POST(req: Request, { params }: { params: { id: string } }) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'Available on localhost only.' }, { status: 403 });
  if (!leadQueueConfigured()) return NextResponse.json({ error: 'Lead queue not configured.' }, { status: 503 });
  let body: { vertical?: unknown; clear?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }
  if (!isTradeVertical(body.vertical)) return NextResponse.json({ error: 'Pick one of the six trades.' }, { status: 400 });
  const lead = await getLead(params.id);
  if (!lead) return NextResponse.json({ error: 'Lead not found.' }, { status: 404 });

  const slug = mockupSlugFor(body.vertical);
  const href = `/c/${slug}/build`;
  try {
    if (body.clear === true) {
      const cleared = await clearMockup(slug, 'clear');
      if (!cleared.ok) {
        return NextResponse.json({ error: cleared.detail, blocked: 'blocked' in cleared ? cleared.blocked ?? null : null }, { status: 409 });
      }
    }
    const result = await startBuildForLead(lead, body.vertical);
    if (result.kind === 'held') {
      const close = closeStateOf(await readOrderByLead(result.holder.leadId).catch(() => null));
      return NextResponse.json({ held: true, holder: result.holder, close, slug }, { status: 409 });
    }
    return NextResponse.json({ ok: true, kind: result.kind, slug, href });
  } catch (e) {
    const status = e instanceof MockupError ? 409 : 500;
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Could not start the site build.' }, { status });
  }
}
