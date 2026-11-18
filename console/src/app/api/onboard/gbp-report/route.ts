import { NextResponse } from 'next/server';
import { resolve } from 'node:path';
import { loadManageTarget, resolveLiveUrl } from '@/lib/manageSites';
import { loadIntake } from '@/lib/intake';
import { clientDir } from '@/lib/paths';
import { loadPlacesApiKey, loadVercelCredentials } from '@/lib/opsSecrets';
import { loadVercelSync } from '@/lib/vercelSync';
import { isPlaceholderCanonical } from '@/lib/placeholderCanonical';
import {
  buildReport, isPlaceId, jddValuesFromSite, textSearchQuery, BUSINESS_PROFILE_API_LATER, type ProfileResult,
} from '@/lib/gbpReport';
import { fetchProfile, readStoredPlaceId, storePlaceId } from '@/lib/gbpPlaces';
import { appendAudit } from '@/lib/audit';

/**
 * The Google Business Profile report for one site (the onboarding wizard's Business Profile step).
 *
 * GET  ?slug=&site=  → the report. Never a pass without a profile: with no key, no listing or no
 *                      answer from Google, every profile item is null ("could not check"), and
 *                      JDD's own values still show.
 * POST { slug, site, placeId } → pin the listing by place ID, for when Text Search matched the wrong
 *                      business. `placeId: null` unpins it.
 *
 * The key is GOOGLE_PLACES_API_KEY in jdd-ops/.env, read server-side only. It goes in a request
 * header to Google and nowhere else: never in a response, a log line or the audit.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const NO_KEY = 'GOOGLE_PLACES_API_KEY is not set in jdd-ops/.env, so the listing could not be read.';

/** The site's real address: what Vercel serves, else a canonical that isn't a preset placeholder. */
async function websiteFor(siteSlug: string, canonical: string | null): Promise<string | null> {
  const fallback = canonical && !isPlaceholderCanonical(canonical) ? canonical : null;
  if (!loadVercelCredentials()) return resolveLiveUrl([], fallback).url;
  try {
    const { listProjectDomains } = await loadVercelSync();
    const r = await listProjectDomains(siteSlug);
    return resolveLiveUrl(r.ok ? r.domains : [], fallback).url;
  } catch {
    return resolveLiveUrl([], fallback).url;
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const target = await loadManageTarget(url.searchParams.get('slug'), url.searchParams.get('site'));
  if (!target.ok) return NextResponse.json({ error: target.error }, { status: target.status });
  const { ctx, resolved } = target;

  const intake = await loadIntake(resolve(clientDir(ctx.slug), 'site.ts'));
  const index = ctx.sites.findIndex((s) => s.slug === resolved.site.slug);
  const rawSite = (intake?.sites[index] ?? null) as Record<string, unknown> | null;
  const website = await websiteFor(resolved.site.slug, resolved.site.canonical);
  const jdd = jddValuesFromSite(rawSite, website);
  const query = textSearchQuery(jdd);

  const stored = readStoredPlaceId(resolved.site.slug);
  const key = loadPlacesApiKey();
  const result: ProfileResult = key
    ? await fetchProfile({ key, query, placeId: stored?.placeId ?? null })
    : { checked: false, reason: NO_KEY };

  const facts = result.checked ? result.facts : null;
  // The one value Google lets us keep. Kept so the next look skips Text Search.
  if (facts?.placeId && !stored) storePlaceId(resolved.site.slug, facts.placeId, 'search');

  return NextResponse.json({
    checked: result.checked,
    reason: result.checked ? null : result.reason,
    found: Boolean(facts),
    query,
    pinned: Boolean(stored?.pinned),
    profile: facts ? { placeId: facts.placeId, name: facts.name, address: facts.address, mapsUri: facts.mapsUri } : null,
    items: buildReport(facts, jdd),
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
