import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { MockupError } from '@/lib/mockupStore';
import { promoteMockup } from '@/lib/siteBuilds';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Promote a trade mockup's build to the client its order is for (Site Build and Promote, approved
 * 2026-11-27). Body `{ slug, session, unpaid? }`. The order is read from the agency, never taken
 * from the browser, so only what was really paid converts; `unpaid` (Promote unpaid, P8) needs an
 * order waiting on payment and creates the client flagged Awaiting payment. The session must be the
 * mockup's current one, so a tab left on an earlier lead can't promote that lead's site.
 */
export async function POST(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'Available on localhost only.' }, { status: 403 });
  let body: { slug?: unknown; session?: unknown; unpaid?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }
  if (typeof body.slug !== 'string' || typeof body.session !== 'string' || !body.session) {
    return NextResponse.json({ error: 'slug and session are required.' }, { status: 400 });
  }
  try {
    const out = await promoteMockup({ slug: body.slug, session: body.session, unpaid: body.unpaid === true });
    if (!out.ok) return NextResponse.json({ error: out.error }, { status: out.status ?? 409 });
    return NextResponse.json(out);
  } catch (e) {
    const status = e instanceof MockupError ? 409 : 500;
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Could not promote the mockup.' }, { status });
  }
}
