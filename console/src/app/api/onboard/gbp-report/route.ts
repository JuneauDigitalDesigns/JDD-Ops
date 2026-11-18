import { NextResponse } from 'next/server';
import { loadManageTarget } from '@/lib/manageSites';
import { buildReport, isPlaceId, BUSINESS_PROFILE_API_LATER } from '@/lib/gbpReport';
import { storePlaceId } from '@/lib/gbpPlaces';
import { loadGbpInputs } from '@/lib/gbpReportInputs';
import { appendAudit } from '@/lib/audit';

/**
 * The Google Business Profile report for one site (the onboarding wizard's Business Profile step).
 *
 * GET  ?slug=&site=  → the PREVIEW, and never a call to Google. What the step shows when it opens:
 *                      JDD's values, the query a run would search for, or the place ID it would
 *                      read instead, and whether a key is set. Every profile item is null.
 *                      Opening the step used to run the report here, so each visit after the
 *                      ten-minute cache billed a Place Details call (Xander, 2026-11-18).
 * POST { slug, site, placeId } → pin the listing by place ID, for when Text Search matched the wrong
 *                      business; `placeId: null` unpins it. Calls nothing at Google either.
 *
 * Running the report is POST run/ (api/onboard/gbp-report/run), reached only from the report's
 * Generate report and Check again buttons.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const inputs = await loadGbpInputs(url.searchParams.get('slug'), url.searchParams.get('site'));
  if (!inputs.ok) return NextResponse.json({ error: inputs.error }, { status: inputs.status });
  return NextResponse.json({
    ran: false,
    keySet: Boolean(inputs.key),
    query: inputs.query,
    placeId: inputs.stored?.placeId ?? null,
    pinned: Boolean(inputs.stored?.pinned),
    items: buildReport(null, inputs.jdd),
    later: BUSINESS_PROFILE_API_LATER,
  });
}

export async function POST(req: Request) {
  let body: { slug?: string; site?: string; placeId?: string | null };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }
  const target = await loadManageTarget(body.slug ?? null, body.site ?? null);
  if (!target.ok) return NextResponse.json({ error: target.error }, { status: target.status });

  const placeId = body.placeId == null ? null : String(body.placeId).trim();
  if (placeId !== null && !isPlaceId(placeId)) {
    return NextResponse.json(
      { error: 'That isn’t a place ID. It looks like ChIJ… with no spaces; a Maps link won’t work.' },
      { status: 400 },
    );
  }
  storePlaceId(target.resolved.site.slug, placeId, 'operator');
  appendAudit({
    slug: target.ctx.slug,
    siteSlug: target.resolved.site.slug,
    action: 'gbp.place',
    ok: true,
    summary: placeId ? 'Pinned the Google listing for the Business Profile report' : 'Unpinned the Google listing for the Business Profile report',
    detail: { keys: ['placeId'] },
  });
  return NextResponse.json({ ok: true });
}
