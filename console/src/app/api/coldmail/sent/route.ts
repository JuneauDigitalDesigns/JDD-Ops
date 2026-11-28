import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { coldStoreConfigured, listSends, sendStats } from '@/lib/coldEmail/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** GET → { sends, sentToday }   every cold email, newest first (at most 200). */
export async function GET(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'local-only' }, { status: 403 });
  if (!coldStoreConfigured()) return NextResponse.json({ error: 'KV is not configured.' }, { status: 503 });
  const [sends, stats] = await Promise.all([listSends(200), sendStats()]);
  return NextResponse.json({ sends, ...stats }, { headers: { 'Cache-Control': 'no-store' } });
}
