import 'server-only';
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Redis } from '@upstash/redis';
import { opsRoot } from './paths';
import { loadKvCredentials } from './opsSecrets';
import { decideItem, type ClientFactsRecord, type FactKind } from './client-facts';

/**
 * The agency's store of client-sent facts, as the console reads and decides them (the Search
 * Console session's contract, 2026-11-14). The agency writes; the console writes back only an
 * item's `status` and `decidedAt`, and never deletes an item or a record.
 *
 *   jdd:seo:clientfacts:v1:{acctScope}:{siteSlug}:{proposalId}   one record per page
 *   jdd:seo:clientfacts:index:v1:{acctScope}:{siteSlug}          zset of proposalIds by updatedAt
 *
 * acctScope is jdd-ops lib/account-store.js accountScope(email), loaded from the ops root, never
 * copied, so it stays byte-identical with the agency's.
 */

type AccountStoreModule = { accountScope(email: string): string };

const cache = new Map<string, Promise<unknown>>();
function loadOps<T>(file: string): Promise<T> {
  const path = resolve(opsRoot(), 'lib', file);
  const url = `${pathToFileURL(path).href}?v=${statSync(path).mtimeMs}`;
  let mod = cache.get(url);
  if (!mod) {
    mod = import(/* webpackIgnore: true */ url);
    cache.set(url, mod);
  }
  return mod as Promise<T>;
}

let _redis: Redis | null = null;
function redis(): Redis | null {
  if (!loadKvCredentials()) return null;
  if (!_redis) {
    _redis = new Redis({
      url: (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL) as string,
      token: (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN) as string,
    });
  }
  return _redis;
}

async function scopeOf(accountEmail: string): Promise<string> {
  return (await loadOps<AccountStoreModule>('account-store.js')).accountScope(accountEmail);
}

export const recordKey = (acct: string, siteSlug: string, proposalId: string) =>
  `jdd:seo:clientfacts:v1:${acct}:${siteSlug}:${proposalId}`;
export const indexKey = (acct: string, siteSlug: string) =>
  `jdd:seo:clientfacts:index:v1:${acct}:${siteSlug}`;

/** Every record for the site, newest first. Empty when KV isn't configured or nothing was sent. */
export async function listClientFacts(accountEmail: string, siteSlug: string): Promise<ClientFactsRecord[]> {
  const r = redis();
  if (!r) return [];
  const acct = await scopeOf(accountEmail);
  const ids = await r.zrange<string[]>(indexKey(acct, siteSlug), 0, -1, { rev: true });
  if (!ids.length) return [];
  const got = await r.mget<(ClientFactsRecord | null)[]>(...ids.map((id) => recordKey(acct, siteSlug, id)));
  return got.filter((x): x is ClientFactsRecord => !!x && x.v === 1);
}

/**
 * Decide one item: `accepted` (kept into the intake) or `rejected` (removed). Read, change only that
 * item's status and decidedAt, and write back only if the record is unchanged since the read, so an
 * item the client adds at the same moment is never lost. Retried a few times on a conflict.
 */
export async function decideClientFact(args: {
  accountEmail: string;
  siteSlug: string;
  proposalId: string;
  kind: FactKind;
  id: string;
  status: 'accepted' | 'rejected';
}): Promise<{ ok: true; record: ClientFactsRecord } | { ok: false; error: string }> {
  const r = redis();
  if (!r) return { ok: false, error: 'KV not configured' };
  const key = recordKey(await scopeOf(args.accountEmail), args.siteSlug, args.proposalId);
  for (let attempt = 0; attempt < 4; attempt++) {
    const current = await r.get<ClientFactsRecord>(key);
    if (!current) return { ok: false, error: 'not found' };
    const next = decideItem(current, args.kind, args.id, args.status, new Date().toISOString());
    if (!next) return { ok: false, error: 'not found' };
    const again = await r.get<ClientFactsRecord>(key);
    if (JSON.stringify(again) !== JSON.stringify(current)) continue;
    await r.set(key, next);
    return { ok: true, record: next };
  }
  return { ok: false, error: 'The record kept changing. Try again.' };
}
