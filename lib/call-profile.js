/**
 * lib/call-profile.js — what the agency's client-call reconcile needs to know about one site,
 * published to the agency's KV.
 *
 * A client's call reaches their log by one path: Retell's `call_analyzed` webhook → the client's
 * own Make clone → their Airtable `Call Log` → the agency texting the owner. If Retell doesn't
 * deliver, or Make deactivates the clone after repeated errors, the call is lost and nothing says
 * so. The agency's reconcile (juneau-digital-designs `app/lib/client-call-reconcile.ts`) compares
 * each site's Retell calls with its log, replays a missing call once through the site's own
 * clone, and raises a console alert if it is still missing.
 *
 * The agency can't read `clients/{slug}/.env.local`, so this profile carries what it needs: the
 * agent, the base and table, the enterprise `Site` value, and the clone's webhook. The shape, key
 * and validation live in @jdd/schema (`CallProfile`, `callProfileKey`, `callProfileProblems`) so
 * the writer and the reader can't disagree.
 *
 * Published by onboard.js (after the portal link), the console export (best-effort refresh), and
 * `npm run backfill-call-profiles` for clients provisioned before this existed.
 *
 * ── The webhook URL is a credential ──────────────────────────────────────────────────────────
 * Anyone holding it can write rows into the client's log. Nothing here prints it, returns it in a
 * result meant for display, or puts it in an error. `describeCallProfile` is the only view.
 *
 * ── Never wire a client to a master resource ────────────────────────────────────────────────
 * A profile naming the master base or the master scenario's hook would make the reconcile replay
 * a client's call into the master log. So publishing refuses both, and refuses when the master
 * can't be resolved at all: "could not check" is never a pass.
 */

import { Redis } from '@upstash/redis';
import {
  CALL_LOG_TABLE,
  CALL_PROFILE_INDEX,
  CALL_PROFILE_VERSION,
  callProfileKey,
  callProfileProblems,
} from '@jdd/schema';
import { accountScope } from './account-store.js';
import { fetchWithRetry } from './make-fetch.js';

const MAKE_ZONE = 'https://us2.make.com/api/v2';

const str = (v) => (typeof v === 'string' ? v.trim() : '');

/**
 * Build one site's profile from its `.env.local`, or say why there is none.
 *
 * `siteColumn` is the enterprise `Site` value the site's clone writes (its portal slug,
 * `siteTagFor`), null on a single-site client. A web-only site has no receptionist and no
 * profile; a site that isn't fully wired yet has none either, and says which values are missing.
 */
export function buildCallProfile({ accountEmail, siteSlug, label, env, siteColumn = null, webOnly = false, now = new Date() }) {
  if (webOnly) {
    return { profile: null, reason: 'web-only: no receptionist' };
  }
  if (!str(accountEmail)) return { profile: null, reason: 'no portal account for this site' };
  const e = env ?? {};
  const missing = ['RETELL_AGENT_ID', 'AIRTABLE_BASE_ID', 'RETELL_POST_CALL_WEBHOOK_URL'].filter((k) => !str(e[k]));
  if (missing.length) return { profile: null, reason: `not wired yet: ${missing.join(', ')} unset` };
  return {
    profile: {
      v: CALL_PROFILE_VERSION,
      acctScope: accountScope(accountEmail),
      siteSlug,
      label: str(label) || siteSlug,
      retellAgentId: str(e.RETELL_AGENT_ID),
      airtableBaseId: str(e.AIRTABLE_BASE_ID),
      airtableTable: CALL_LOG_TABLE,
      siteColumn: str(siteColumn) || null,
      hookUrl: str(e.RETELL_POST_CALL_WEBHOOK_URL),
      updatedAt: now.toISOString(),
    },
    reason: null,
  };
}

/**
 * Why this profile must not be published, or null.
 *
 * `master` is `{ masterBaseId, masterHookUrl }` as onboard.js's `resolveMasterResources` returns
 * it. Both must be known: a check that couldn't run is not a pass, and publishing a profile on a
 * master hook is the one mistake this exists to stop.
 */
export function callProfileRefusal(profile, master) {
  if (!profile) return 'no profile';
  if (!master?.masterBaseId || !master?.masterHookUrl) {
    return 'could not resolve the master scenario, so a master base or hook cannot be ruled out';
  }
  const problems = callProfileProblems(profile, { airtableBaseId: master.masterBaseId, hookUrl: master.masterHookUrl });
  return problems.length ? problems.join('; ') : null;
}

/** A printable view. The hook appears only as its host. */
export function describeCallProfile(profile) {
  if (!profile) return 'none';
  let hookHost = 'unset';
  try {
    hookHost = new URL(profile.hookUrl).hostname;
  } catch {
    hookHost = 'not a URL';
  }
  return [
    `agent ${profile.retellAgentId}`,
    `base ${profile.airtableBaseId} / ${profile.airtableTable}`,
    profile.siteColumn ? `Site "${profile.siteColumn}"` : null,
    `hook on ${hookHost}`,
  ]
    .filter(Boolean)
    .join(', ');
}

/** Has anything the reconcile reads changed? `updatedAt` alone isn't a change. */
export function sameCallProfile(a, b) {
  if (!a || !b) return false;
  const strip = ({ updatedAt, ...rest }) => rest;
  return JSON.stringify(strip(a)) === JSON.stringify(strip(b));
}

let _redis = null;
function defaultRedis() {
  if (!_redis) {
    const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) return null;
    _redis = new Redis({ url, token });
  }
  return _redis;
}

/**
 * The master post-call scenario's Airtable base and hook URL, read-only (two or three GETs).
 * The same reads as onboard.js's `resolveMasterResources`, for callers outside onboard.js (the
 * console export, the backfill). Returns null with a reason rather than throwing.
 */
export async function resolveMasterPostCall({ fetchImpl } = {}) {
  const apiKey = process.env.MAKE_API_KEY;
  const masterId = process.env.MAKE_POST_CALL_MASTER_SCENARIO_ID;
  if (!apiKey || !masterId) return { master: null, reason: 'MAKE_API_KEY or MAKE_POST_CALL_MASTER_SCENARIO_ID is not set' };
  const headers = { Authorization: `Token ${apiKey}` };
  const get = (url) => fetchWithRetry(url, { headers }, fetchImpl ? { fetchImpl } : {});
  try {
    const bres = await get(`${MAKE_ZONE}/scenarios/${masterId}/blueprint`);
    if (!bres.ok) return { master: null, reason: `Make returned ${bres.status} for the master blueprint` };
    const blueprint = (await bres.json())?.response?.blueprint;
    const masterBaseId = blueprint?.flow?.find((m) => (m.module ?? '').startsWith('airtable'))?.mapper?.base ?? null;
    const sres = await get(`${MAKE_ZONE}/scenarios/${masterId}`);
    const hookId = sres.ok ? (await sres.json())?.scenario?.hookId ?? null : null;
    let masterHookUrl = null;
    if (hookId) {
      const hres = await get(`${MAKE_ZONE}/hooks/${hookId}`);
      if (hres.ok) masterHookUrl = (await hres.json())?.hook?.url ?? null;
    }
    return { master: { masterBaseId, masterHookUrl }, reason: masterBaseId && masterHookUrl ? null : 'master base or hook not found' };
  } catch (err) {
    return { master: null, reason: `Make unreachable (${err?.cause?.code ?? err?.code ?? 'network error'})` };
  }
}

/**
 * Write the profile and index it. Refuses (writes nothing) on any `callProfileRefusal`.
 * Returns `{ written, reason, changed }`; never throws for a refusal, and never carries the hook.
 */
export async function publishCallProfile(profile, { master, redis = defaultRedis(), dryRun = false } = {}) {
  const refusal = callProfileRefusal(profile, master);
  if (refusal) return { written: false, reason: refusal, changed: false };
  if (!redis) return { written: false, reason: 'KV not configured', changed: false };
  const key = callProfileKey(profile.acctScope, profile.siteSlug);
  const previous = (await redis.get(key)) ?? null;
  const changed = !sameCallProfile(previous, profile);
  if (dryRun) return { written: false, reason: 'preview', changed };
  await redis.set(key, profile);
  await redis.sadd(CALL_PROFILE_INDEX, key);
  return { written: true, reason: null, changed };
}

/** Take a site out of the reconcile (teardown, or a site that became web-only). */
export async function removeCallProfile(acctScope, siteSlug, { redis = defaultRedis() } = {}) {
  if (!redis) return { removed: false, reason: 'KV not configured' };
  const key = callProfileKey(acctScope, siteSlug);
  await redis.del(key);
  await redis.srem(CALL_PROFILE_INDEX, key);
  return { removed: true, reason: null };
}
