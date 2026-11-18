import { NextResponse } from 'next/server';
import { buildReport, BUSINESS_PROFILE_API_LATER, type ProfileResult } from '@/lib/gbpReport';
import { fetchProfile, storePlaceId } from '@/lib/gbpPlaces';
import { loadGbpInputs, NO_KEY } from '@/lib/gbpReportInputs';

/**
 * Run the Business Profile report: the one place the console calls Google for it.
 *
 * POST { slug, site }. Reached only from the report's Generate report and Check again buttons, never
 * on page load: a POST is not prefetched, and the step's preview (GET ..) calls nothing. One run is
 * one fetchProfile: Place Details for the kept place ID (pinned, or found by an earlier search), else
 * a Text Search and Place Details for its best match. The key is read server-side and never returned.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  let body: { slug?: string; site?: string };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }
  const inputs = await loadGbpInputs(body.slug ?? null, body.site ?? null);
  if (!inputs.ok) return NextResponse.json({ error: inputs.error }, { status: inputs.status });
  const { jdd, query, stored, key, resolved } = inputs;

  const result: ProfileResult = key
    ? await fetchProfile({ key, query, placeId: stored?.placeId ?? null })
    : { checked: false, reason: NO_KEY };

  const facts = result.checked ? result.facts : null;
  // The one value Google lets us keep. Kept so the next run skips Text Search.
  if (facts?.placeId && !stored) storePlaceId(resolved.site.slug, facts.placeId, 'search');

  return NextResponse.json({
    ran: true,
    keySet: Boolean(key),
    checked: result.checked,
    reason: result.checked ? null : result.reason,
    found: Boolean(facts),
    query,
    placeId: facts?.placeId ?? stored?.placeId ?? null,
    pinned: Boolean(stored?.pinned),
    profile: facts ? { placeId: facts.placeId, name: facts.name, address: facts.address, mapsUri: facts.mapsUri } : null,
    items: buildReport(facts, jdd),
    later: BUSINESS_PROFILE_API_LATER,
  });
}
