import { rmSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { NextResponse } from 'next/server';
import { zOperatorOrder } from '@jdd/schema';
import { isLoopback } from '@/lib/loopback';
import { isValidSlug } from '@/lib/clientSlug';
import { clientDir } from '@/lib/paths';
import { loadIntake } from '@/lib/intake';
import { awaitingPaymentOf } from '@/lib/mockups';
import { agencyOrders } from '@/lib/salesOrders';
import { appendAudit } from '@/lib/audit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Remove a client promoted before payment whose order was cancelled or expired (U1, Xander
 * 2026-11-27; P21 to P24). Confirmed in the browser first. Only such a client: the folder must still
 * carry `_meta.awaitingPayment`, and the agency must say that order is cancelled or expired. It has
 * no repo, no Vercel project and no number (nothing is provisioned before payment), so the folder
 * is all there is. Staged photos stay in console/.uploads. The lead stays on the board.
 */
export async function POST(req: Request, { params }: { params: { slug: string } }) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'Available on localhost only.' }, { status: 403 });
  if (!isValidSlug(params.slug)) return NextResponse.json({ error: 'Invalid slug.' }, { status: 400 });
  const dir = clientDir(params.slug);
  const intake = await loadIntake(resolve(dir, 'site.ts'));
  const flag = awaitingPaymentOf(intake?.sites?.[0]);
  if (!flag) return NextResponse.json({ error: 'Only a client promoted before payment can be removed here.' }, { status: 409 });
  if (existsSync(resolve(dir, 'repo')) || existsSync(resolve(dir, '.env.local'))) {
    return NextResponse.json({ error: 'This client has a repo or an .env.local, so it was provisioned. Nothing was removed.' }, { status: 409 });
  }
  const got = await agencyOrders(`/${encodeURIComponent(flag.orderId)}`);
  const parsed = zOperatorOrder.safeParse(got.body.order);
  if (got.status >= 300 || !parsed.success) return NextResponse.json({ error: String(got.body.error ?? 'Could not read the order.') }, { status: 502 });
  if (parsed.data.status !== 'cancelled' && parsed.data.status !== 'expired') {
    return NextResponse.json({ error: 'The order is not cancelled or expired. Nothing was removed.' }, { status: 409 });
  }
  rmSync(dir, { recursive: true, force: true });
  appendAudit({ slug: params.slug, action: 'client.remove-unpaid', ok: true, summary: 'Removed an unpaid promoted client', detail: { orderId: flag.orderId, status: parsed.data.status } });
  return NextResponse.json({ ok: true });
}
