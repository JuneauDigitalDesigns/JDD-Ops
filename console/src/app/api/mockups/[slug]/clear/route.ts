import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { isMockupSlug } from '@/lib/mockups';
import { clearMockup } from '@/lib/siteBuilds';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Clear mockup (Site Build and Promote, approved 2026-11-27, D2): the mockup's sample site back in
 * its folder and on its live link, without a sale. Refused while the lead it holds is waiting on
 * payment (M13): the mockup clears once that order is paid, promoted or cancelled.
 */
export async function POST(req: Request, { params }: { params: { slug: string } }) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'Available on localhost only.' }, { status: 403 });
  if (!isMockupSlug(params.slug)) return NextResponse.json({ error: 'Not a trade mockup.' }, { status: 400 });
  try {
    const out = await clearMockup(params.slug, 'clear');
    if (!out.ok) return NextResponse.json({ error: out.detail, blocked: out.blocked ?? null }, { status: 409 });
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Could not clear the mockup.' }, { status: 500 });
  }
}
