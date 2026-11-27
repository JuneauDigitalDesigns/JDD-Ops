import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { zOperatorOrder } from '@jdd/schema';
import { agencyOrders } from '@/lib/salesOrders';
import { canResumeClose, closeChipFor, type CloseChip } from '@/lib/closeSteps';
import { appendAudit } from '@/lib/audit';
import { saveRefusal, saveRefusalText, type OrderSaveBody, type SaveRefusal } from '@/lib/closeOrderForm';
import { sampleFieldForLead } from '@/lib/mockupSamples';
import { opsRoot } from '@/lib/paths';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Create or update the draft order for a lead (the wizard's Order step).
 *
 * A proxy: the order is the agency's record, written by the agency. This route exists so the
 * browser never holds `OPS_ORDERS_SECRET`, and so every write lands in the console's audit log.
 *
 * It is also where a save is refused when it would lose what the draft holds (lib/closeOrderForm.ts
 * `saveRefusal`): the form must have been loaded from the draft as stored now (`basedOn`), and
 * no stored value may be replaced by a blank. The stored order is read from the agency, the
 * record's owner, before anything is sent; if it can't be read, nothing is sent.
 *
 * And when the lead is held by a trade mockup, a save is refused while any business field still
 * holds the mockup's sample business (lib/mockupSamples.ts): it would reach the terms and Stripe.
 */
export async function POST(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'Available on localhost only.' }, { status: 403 });
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });

  const { basedOn, ...order } = body as OrderSaveBody & { basedOn?: unknown };
  const slug = typeof order.siteSlug === 'string' ? order.siteSlug : 'unknown';
  const leadId = typeof order.leadId === 'string' ? order.leadId : '';
  if (!leadId || !order.client || typeof order.client !== 'object') {
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  }

  const current = await agencyOrders(`?leadId=${encodeURIComponent(leadId)}`);
  if (current.status >= 300) return NextResponse.json(current.body, { status: current.status });
  const parsed = current.body.order ? zOperatorOrder.safeParse(current.body.order) : null;
  if (parsed && !parsed.success) return NextResponse.json({ error: "The saved order couldn't be read." }, { status: 502 });
  const stored = parsed?.data ?? null;
  const sample = await sampleFieldForLead(opsRoot(), leadId, order.client);
  const refusal: SaveRefusal | null =
    saveRefusal(stored, order, typeof basedOn === 'string' ? basedOn : null) ?? (sample ? { kind: 'sample', field: sample } : null);
  if (refusal) {
    appendAudit({
      slug,
      action: 'close.order',
      ok: false,
      summary: `Order save refused: ${refusal.kind === 'stale' ? 'form older than the saved order' : `${refusal.kind === 'sample' ? 'mockup sample in' : 'blank'} ${refusal.field}`}`,
      detail: { step: 'order', plan: String(order.plan ?? '') },
    });
    return NextResponse.json({ error: saveRefusalText(refusal), code: refusal.kind, order: stored }, { status: 409 });
  }

  const out = await agencyOrders('', { method: 'POST', body: order });
  appendAudit({
    slug,
    action: 'close.order',
    ok: out.status < 300,
    summary: out.status < 300 ? 'Order saved' : `Order save failed: ${String(out.body.error ?? out.status)}`,
    detail: { step: 'order', plan: String(order.plan ?? '') },
  });
  return NextResponse.json(out.body, { status: out.status });
}

/**
 * `?leadId=`: the lead's order, straight from the agency.
 * `?open=1`: every close in progress, as the chip each lead's board card shows (lib/closeSteps.ts),
 * in one request rather than one per card.
 */
export async function GET(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'Available on localhost only.' }, { status: 403 });
  if (new URL(req.url).searchParams.get('open') === '1') {
    const listed = await agencyOrders('?status=draft,terms-accepted,awaiting-payment,paid,fulfilled&unconverted=1');
    if (listed.status >= 300) return NextResponse.json({ closes: {}, resumable: [] });
    const closes: Record<string, CloseChip> = {};
    /** Leads whose close can be resumed from the lead card (canResumeClose). */
    const resumable: string[] = [];
    for (const raw of Array.isArray(listed.body.orders) ? listed.body.orders : []) {
      const parsed = zOperatorOrder.safeParse(raw);
      if (!parsed.success || !parsed.data.leadId) continue;
      const chip = closeChipFor(parsed.data);
      if (chip) closes[parsed.data.leadId] = chip;
      if (canResumeClose(parsed.data)) resumable.push(parsed.data.leadId);
    }
    return NextResponse.json({ closes, resumable });
  }
  const leadId = new URL(req.url).searchParams.get('leadId')?.trim();
  if (!leadId) return NextResponse.json({ error: 'leadId is required.' }, { status: 400 });
  const out = await agencyOrders(`?leadId=${encodeURIComponent(leadId)}`);
  return NextResponse.json(out.body, { status: out.status });
}
