import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { agencyOrders } from '@/lib/salesOrders';
import { appendAudit } from '@/lib/audit';
import { sampleFieldForLead } from '@/lib/mockupSamples';
import { saveRefusalText } from '@/lib/closeOrderForm';
import { opsRoot } from '@/lib/paths';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The order's write actions, each a one-to-one proxy of the agency route of the same name.
 * An allowlist, not a pass-through: this path can only reach the actions named here.
 */
const ACTIONS = new Set(['accept-terms', 'agreement-link', 'recording-stopped', 'payment', 'resend-link', 'resend-invite', 'cancel', 'start-trial']);

/**
 * The actions that put the order's business details in front of the client: the terms (read aloud
 * or by link) and Stripe's checkout. Each is refused while the order still holds the sample
 * business of the trade mockup holding its lead (lib/mockupSamples.ts), so an order saved before
 * that rule can't carry a sample into the terms or Stripe either.
 */
const CLIENT_FACING = new Set(['accept-terms', 'agreement-link', 'payment']);

export async function POST(req: Request, { params }: { params: { id: string; action: string } }) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'Available on localhost only.' }, { status: 403 });
  if (!ACTIONS.has(params.action)) return NextResponse.json({ error: 'Unknown action.' }, { status: 404 });

  const body = await req.json().catch(() => ({}));

  if (CLIENT_FACING.has(params.action)) {
    const current = await agencyOrders(`/${encodeURIComponent(params.id)}`);
    if (current.status >= 300) return NextResponse.json(current.body, { status: current.status });
    const stored = current.body.order as { leadId?: string; siteSlug?: string; client?: Record<string, unknown> } | undefined;
    const field = await sampleFieldForLead(opsRoot(), stored?.leadId ?? '', stored?.client);
    if (field) {
      appendAudit({
        slug: stored?.siteSlug ?? 'unknown',
        action: 'close.order',
        ok: false,
        summary: `Order ${params.action} refused: mockup sample in ${field}`,
        detail: { step: params.action, orderId: params.id },
      });
      return NextResponse.json({ error: saveRefusalText({ kind: 'sample', field }), code: 'sample', field }, { status: 409 });
    }
  }
  const out = await agencyOrders(`/${encodeURIComponent(params.id)}/${params.action}`, { method: 'POST', body });

  const order = out.body.order as { siteSlug?: string } | undefined;
  appendAudit({
    slug: order?.siteSlug ?? 'unknown',
    action: 'close.order',
    ok: out.status < 300,
    summary: out.status < 300 ? `Order: ${params.action}` : `Order ${params.action} failed: ${String(out.body.error ?? out.status)}`,
    // The action and order id only. The terms hashes, email and phone stay out of the log.
    detail: { step: params.action, orderId: params.id },
  });
  return NextResponse.json(out.body, { status: out.status });
}
