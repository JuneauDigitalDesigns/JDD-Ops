import 'server-only';
import { resolve } from 'node:path';
import { loadManageTarget, resolveLiveUrl, type ResolvedSite } from '@/lib/manageSites';
import { loadIntake } from '@/lib/intake';
import { clientDir } from '@/lib/paths';
import { loadPlacesApiKey, loadVercelCredentials } from '@/lib/opsSecrets';
import { loadVercelSync } from '@/lib/vercelSync';
import { isPlaceholderCanonical } from '@/lib/placeholderCanonical';
import { jddValuesFromSite, textSearchQuery, type JddProfileValues } from '@/lib/gbpReport';
import { readStoredPlaceId } from '@/lib/gbpPlaces';
import type { ClientContext } from '@/lib/types';

/**
 * Everything the Business Profile report needs BEFORE asking Google: JDD's values, the query a
 * search would send, the place ID kept for the site, and whether a key is set. Reads disk and
 * Vercel only. Shared by the preview (GET api/onboard/gbp-report, which never calls Google) and the
 * run (POST api/onboard/gbp-report/run, which does).
 */
export type GbpInputs =
  | { ok: false; error: string; status: number }
  | {
      ok: true;
      ctx: ClientContext;
      resolved: ResolvedSite;
      jdd: JddProfileValues;
      query: string;
      stored: { placeId: string; pinned: boolean } | null;
      key: string | null;
    };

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

export async function loadGbpInputs(slug: string | null, site: string | null): Promise<GbpInputs> {
  const target = await loadManageTarget(slug, site);
  if (!target.ok) return { ok: false, error: target.error, status: target.status };
  const { ctx, resolved } = target;
  const intake = await loadIntake(resolve(clientDir(ctx.slug), 'site.ts'));
  const index = ctx.sites.findIndex((s) => s.slug === resolved.site.slug);
  const rawSite = (intake?.sites[index] ?? null) as Record<string, unknown> | null;
  const website = await websiteFor(resolved.site.slug, resolved.site.canonical);
  const jdd = jddValuesFromSite(rawSite, website);
  return {
    ok: true,
    ctx,
    resolved,
    jdd,
    query: textSearchQuery(jdd),
    stored: readStoredPlaceId(resolved.site.slug),
    key: loadPlacesApiKey(),
  };
}

export const NO_KEY = 'GOOGLE_PLACES_API_KEY is not set in jdd-ops/.env, so the listing could not be read.';
