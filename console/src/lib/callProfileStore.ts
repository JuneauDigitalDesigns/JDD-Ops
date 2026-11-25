import 'server-only';
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Redis } from '@upstash/redis';
import { opsRoot } from './paths';
import { loadKvCredentials, loadMakeApiKey } from './opsSecrets';
import { readOpsConfig } from './opsConfig';
import { accountEmailForSite } from './searchProfileStore';

/**
 * Refresh a site's call profile after an export (jdd-ops/lib/call-profile.js).
 *
 * The profile is what the agency's missed-call reconcile reads to compare a site's Retell calls
 * with its Airtable log and replay a missing one through the site's own Make clone. onboard.js
 * publishes it; this keeps it current when the console is how a site last shipped, and covers a
 * client provisioned before onboard.js published it.
 *
 * Silent and best-effort, like the search profile: a KV or Make problem never fails a deploy.
 * It refuses a master base or hook exactly as onboard.js does (the same module decides), and
 * the result carries a reason, never the hook URL.
 */

interface CallProfileModule {
  buildCallProfile(args: {
    accountEmail: string;
    siteSlug: string;
    label?: string;
    env: Record<string, string | undefined>;
    siteColumn?: string | null;
    webOnly?: boolean;
  }): { profile: unknown | null; reason: string | null };
  resolveMasterPostCall(): Promise<{ master: { masterBaseId: string | null; masterHookUrl: string | null } | null; reason: string | null }>;
  publishCallProfile(
    profile: unknown,
    opts: { master: unknown; redis?: unknown },
  ): Promise<{ written: boolean; reason: string | null; changed: boolean }>;
}

function loadOps<T>(file: string): Promise<T> {
  const path = resolve(opsRoot(), 'lib', file);
  const url = `${pathToFileURL(path).href}?v=${statSync(path).mtimeMs}`;
  return import(/* webpackIgnore: true */ url) as Promise<T>;
}

/**
 * Take a site out of the missed-call reconcile (it has no receptionist any more). Without this the
 * agency would keep comparing a deleted clone's calls and alert on every one. Best-effort.
 */
export async function removeCallProfileForSite(env: Record<string, string | undefined>, siteSlug: string): Promise<{ removed: boolean; reason?: string }> {
  if (!loadKvCredentials()) return { removed: false, reason: 'KV not configured' };
  const accountEmail = await accountEmailForSite(env);
  if (!accountEmail) return { removed: false, reason: 'no portal account for this site' };
  const [mod, account] = await Promise.all([
    loadOps<{ removeCallProfile(scope: string, slug: string): Promise<{ removed: boolean; reason: string | null }> }>('call-profile.js'),
    loadOps<{ accountScope(email: string): string }>('account-store.js'),
  ]);
  const res = await mod.removeCallProfile(account.accountScope(accountEmail), siteSlug);
  return { removed: res.removed, reason: res.reason ?? undefined };
}

export async function refreshCallProfileAfterExport(siteSlug: string): Promise<{ written: boolean; reason?: string }> {
  if (!loadKvCredentials()) return { written: false, reason: 'KV not configured' };
  const { loadManageTarget } = await import('./manageSites');
  const target = await loadManageTarget(siteSlug);
  if (!target.ok) return { written: false, reason: target.error };
  const env = target.resolved.env as Record<string, string | undefined>;
  const accountEmail = await accountEmailForSite(env);
  if (!accountEmail) return { written: false, reason: 'no portal account for this site' };

  const mod = await loadOps<CallProfileModule>('call-profile.js');
  const { profile, reason } = mod.buildCallProfile({
    accountEmail,
    siteSlug: target.resolved.site.slug,
    label: target.resolved.site.brandName,
    env,
    siteColumn: env.AIRTABLE_SITE_TAG ?? null,
    // A site with no agent on disk has no profile either way; web-only is said by its env.
    webOnly: !env.RETELL_AGENT_ID,
  });
  if (!profile) return { written: false, reason: reason ?? 'no profile' };

  // The master check needs the Make key and the master scenario id from jdd-ops/.env.
  loadMakeApiKey();
  const scenarioId = readOpsConfig().makePostCallMasterScenarioId;
  if (scenarioId && !process.env.MAKE_POST_CALL_MASTER_SCENARIO_ID) process.env.MAKE_POST_CALL_MASTER_SCENARIO_ID = scenarioId;
  const { master } = await mod.resolveMasterPostCall();

  const redis = new Redis({
    url: (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL) as string,
    token: (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN) as string,
  });
  const res = await mod.publishCallProfile(profile, { master, redis });
  return res.written ? { written: true } : { written: false, reason: res.reason ?? undefined };
}
