import 'server-only';
import { loadManageTarget, resolveLiveUrl, type LoadResult } from './manageSites';
import { loadVercelCredentials } from './opsSecrets';
import { loadVercelSync } from './vercelSync';
import { resolveRepoRoot, readRepoSiteContent } from './export';
import { loadProvisionedFields } from './provisionedFields';
import { searchConsole } from './searchConsole';
import type { SetupStep } from './searchConsoleLib';
import { accountEmailForSite, publishSearchProfile, readSearchProfile } from './searchProfileStore';
import { appendAudit } from './audit';
import { decideAutoVerify, waitUntilServed } from './searchConsoleAutoVerifyRule';

/**
 * L11 setup for one site: JDD verifies the site's live address in its own Search Console, lists it,
 * submits its sitemap, optionally adds the client's Google account as an owner, and publishes the
 * site's search profile. Two callers:
 *
 *   - /api/manage/search-console/verify: the operator's button, which may add an owner;
 *   - verifyAfterDeploy: every Deploy that pushes (D1, Xander, 2026-11-16: every site is verified
 *     at go-live, so Google's data exists from day one). It adds NO owner: verification is JDD's
 *     own, invisible to the client, and adding an owner makes Google email them.
 *
 * The property is the host the site actually lives on, as Vercel reports it. A custom domain
 * attached later is a new property. Every step is idempotent.
 */

type Target = Extract<LoadResult, { ok: true }>;

export type SetupResult =
  | {
      ok: true;
      property: string;
      source: string;
      steps: SetupStep[];
      profile: { written: boolean; reason?: string };
    }
  | { ok: false; status: number; error: string; property?: string; steps?: SetupStep[] };

/** The site's live address as a Search Console property, from Vercel. */
async function liveProperty(
  siteSlug: string,
  propertyUrl: (u: string) => string,
): Promise<{ property: string; source: string } | { error: string; status: number }> {
  if (!loadVercelCredentials()) {
    return { error: 'VERCEL_TOKEN not set, so the site’s live address can’t be confirmed.', status: 503 };
  }
  const domains = await (await loadVercelSync()).listProjectDomains(siteSlug);
  const live = resolveLiveUrl(domains.ok ? domains.domains : [], null);
  if (!live.url) return { error: 'Vercel reports no address for this site yet. Deploy it first.', status: 409 };
  return { property: propertyUrl(live.url), source: live.source };
}

export async function setUpSearchConsole(args: {
  target: Target;
  ownerEmail: string | null;
  action: 'search-console.verify' | 'search-console.auto-verify';
}): Promise<SetupResult> {
  const { ctx, resolved } = args.target;
  const siteSlug = resolved.site.slug;
  const gsc = await searchConsole().catch(() => null);
  if (!gsc) {
    return {
      ok: false,
      status: 503,
      error: 'Google Search Console isn’t set up on this machine. Run npm run google-sign-in in jdd-ops first.',
    };
  }
  const live = await liveProperty(siteSlug, gsc.mod.propertyUrl);
  if ('error' in live) return { ok: false, status: live.status, error: live.error };
  const { property } = live;

  let steps: SetupStep[];
  try {
    steps = await gsc.mod.setupProperty({
      client: gsc.client,
      property,
      sitemapUrl: `${property}sitemap.xml`,
      ownerEmails: args.ownerEmail ? [args.ownerEmail] : [],
    });
  } catch (err) {
    const failed = ((err as { steps?: SetupStep[] }).steps ?? []) as SetupStep[];
    appendAudit({
      slug: ctx.slug,
      siteSlug,
      action: args.action,
      ok: false,
      summary: `Search Console setup stopped for ${property}`,
      detail: { property, steps: failed.map((s) => `${s.name}:${s.ok ? 'ok' : 'failed'}`) },
    });
    return { ok: false, status: 502, error: err instanceof Error ? err.message : String(err), property, steps: failed };
  }

  const verifiedAt = new Date().toISOString();
  const accountEmail = await accountEmailForSite(resolved.env);
  const pf = await loadProvisionedFields();
  const content = readRepoSiteContent(resolveRepoRoot(), siteSlug, pf.extractContentObject);
  const profile =
    accountEmail && content
      ? await publishSearchProfile({ accountEmail, siteSlug, content, property, verifiedAt }).catch((e) => ({
          written: false,
          reason: e instanceof Error ? e.message : String(e),
        }))
      : { written: false, reason: accountEmail ? 'no exported site.ts in the client repo' : 'no portal account for this site' };

  appendAudit({
    slug: ctx.slug,
    siteSlug,
    action: args.action,
    ok: true,
    summary: `Search Console set up for ${property}`,
    detail: { property, owner: args.ownerEmail ? 'added' : 'none', profile: profile.written ? 'published' : profile.reason },
  });
  return { ok: true, property, source: live.source, steps, profile };
}

/** One background setup per site at a time: two quick deploys don't race each other. */
const inFlight = new Set<string>();

/**
 * After a Deploy pushes: if the site's live address isn't verified yet, wait for the new build to
 * serve JDD's token file, then set the property up with no owner. Started without awaiting, so a
 * deploy never waits on Google. Silent when this machine has no Google or Vercel credentials, or
 * the address is already verified; anything else it does is in the audit log. A run that times out
 * is tried again by the next deploy, and the operator's Set up button still works.
 */
export async function verifyAfterDeploy(siteSlug: string): Promise<void> {
  if (inFlight.has(siteSlug)) return;
  inFlight.add(siteSlug);
  try {
    const target = await loadManageTarget(siteSlug);
    if (!target.ok) return;
    const gsc = await searchConsole().catch(() => null);
    if (!gsc) return;
    const live = await liveProperty(target.resolved.site.slug, gsc.mod.propertyUrl);
    const accountEmail = await accountEmailForSite(target.resolved.env);
    const profile = accountEmail ? await readSearchProfile(accountEmail, target.resolved.site.slug).catch(() => null) : null;
    const decision = decideAutoVerify({ property: 'error' in live ? null : live.property, profileProperty: profile?.property ?? null });
    if (!decision.verify) return;

    const served = await waitUntilServed({ check: () => gsc.mod.verificationFileServed(decision.property) });
    if (!served) {
      appendAudit({
        slug: target.ctx.slug,
        siteSlug: target.resolved.site.slug,
        action: 'search-console.auto-verify',
        ok: false,
        summary: `Search Console setup waited 15 minutes for ${decision.property} to serve the token file; the next deploy tries again`,
        detail: { property: decision.property },
      });
      return;
    }
    await setUpSearchConsole({ target, ownerEmail: null, action: 'search-console.auto-verify' });
  } catch (err) {
    console.error('[search-console] setup after deploy failed', err);
  } finally {
    inFlight.delete(siteSlug);
  }
}
