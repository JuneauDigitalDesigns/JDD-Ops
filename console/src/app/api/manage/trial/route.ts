import { NextResponse } from 'next/server';
import { loadManageTarget } from '@/lib/manageSites';
import { siteTrial } from '@/lib/trialHold';

/** Whether this site is on a free trial that hasn't had its first payment. False when unknown. */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const target = await loadManageTarget(url.searchParams.get('slug'), url.searchParams.get('site'));
  if (!target.ok) return NextResponse.json({ error: target.error }, { status: target.status });
  const found = await siteTrial(target.resolved.site.slug);
  return NextResponse.json({ unpaidTrial: Boolean(found?.trial && !found.paid) });
}
