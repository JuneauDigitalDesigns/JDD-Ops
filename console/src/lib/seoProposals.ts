import 'server-only';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { Redis } from '@upstash/redis';
import { opsRoot } from './paths';
import { loadKvCredentials } from './opsSecrets';

/**
 * The console's side of Phase 3: read the weekly job's proposals for a site, and decide them.
 * Rules live in jdd-ops/lib/search-approvals.js; the proposals themselves in the agency's KV,
 * written by juneau-digital-designs app/lib/search-console-job.ts.
 */

export type ProposalKind = 'spoke' | 'ask-client' | 'town-facts' | 'fold';
export type Decision = 'approved' | 'declined' | 'asked' | 'resume' | 'cancel';
export type Stage = 'review' | 'waiting' | 'received' | 'building' | 'live' | 'not-now' | 'paused' | 'cancelled' | 'merged';

export interface SeoProposal {
  id: string;
  kind: ProposalKind;
  town: string;
  service?: string;
  status: 'open' | 'approved' | 'declined' | 'asked';
  createdAt: string;
  decidedAt?: string;
  /** The page-addition stage the client's portal notice follows (2026-11-14). */
  stage?: Stage;
  stageAt?: string;
  clientDecline?: { at: string; reason: string | null };
  liveUrl?: string;
  missing?: Array<'shared-facts' | 'service-page'>;
  evidence: {
    windowDays: number;
    impressions: number;
    clicks: number;
    queries: Array<{ query: string; impressions: number; clicks: number; position: number }>;
    signal?: { calls: number; leads: number };
  };
}

export interface ApprovedSpoke {
  town: string;
  service: string;
  approvedAt: string | null;
}

interface ApprovalsModule {
  stageOf(p: SeoProposal): Stage;
  noReplyIn14Days(p: SeoProposal, facts: { updatedAt: string } | null, now?: Date): boolean;
  proposalKey(acct: string, slug: string, id: string): string;
  proposalIndexKey(acct: string, slug: string): string;
  readApprovedSpokes(siteDir: string): ApprovedSpoke[];
  writeApprovedSpokes(siteDir: string, list: ApprovedSpoke[]): void;
  applyDecision(args: { proposal: SeoProposal | null; decision: Decision; approved: ApprovedSpoke[] }): {
    proposal: SeoProposal;
    approved: ApprovedSpoke[];
  };
}
interface AccountStoreModule {
  accountScope(email: string): string;
}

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
function redis(): Redis {
  if (!loadKvCredentials()) throw new Error('KV not configured — set KV_REST_API_URL and KV_REST_API_TOKEN in jdd-ops/.env.');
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

/** Every proposal for the site, open ones first, newest first within each group. */
export async function listSiteProposals(accountEmail: string, siteSlug: string): Promise<SeoProposal[]> {
  const lib = await loadOps<ApprovalsModule>('search-approvals.js');
  const acct = await scopeOf(accountEmail);
  const ids = await redis().zrange<string[]>(lib.proposalIndexKey(acct, siteSlug), 0, -1);
  if (!ids.length) return [];
  const got = await redis().mget<(SeoProposal | null)[]>(...ids.map((id) => lib.proposalKey(acct, siteSlug, id)));
  return got
    .filter((p): p is SeoProposal => Boolean(p))
    .sort((a, b) => Number(b.status === 'open') - Number(a.status === 'open') || b.createdAt.localeCompare(a.createdAt));
}

export async function readApproved(siteDir: string): Promise<ApprovedSpoke[]> {
  return (await loadOps<ApprovalsModule>('search-approvals.js')).readApprovedSpokes(siteDir);
}

/**
 * Decide one proposal. The approved list is written before KV, so a KV failure leaves the
 * proposal open to be decided again (an approved spoke is never listed twice), never a closed
 * proposal whose spoke went missing.
 */
export async function decideProposal(args: {
  accountEmail: string;
  siteSlug: string;
  siteDir: string;
  id: string;
  decision: Decision;
}): Promise<{ proposal: SeoProposal; approved: ApprovedSpoke[] }> {
  const lib = await loadOps<ApprovalsModule>('search-approvals.js');
  const acct = await scopeOf(args.accountEmail);
  const key = lib.proposalKey(acct, args.siteSlug, args.id);
  const current = (await redis().get<SeoProposal>(key)) ?? null;
  const out = lib.applyDecision({ proposal: current, decision: args.decision, approved: lib.readApprovedSpokes(args.siteDir) });
  lib.writeApprovedSpokes(args.siteDir, out.approved);
  await redis().set(key, out.proposal);
  return out;
}


/** The client's facts for one page (agency app/lib/page-additions-store.ts): counts and freshness only here. */
export interface ClientFactsSummary {
  updatedAt: string;
  submittedAt: string | null;
  photos: number;
  reviews: number;
}

export interface ClientFactsRecord {
  updatedAt: string;
  submittedAt: string | null;
  photos: Array<{ town: string; service: string | null; status: string; decidedAt?: string }>;
  reviews: Array<{ town: string; service: string | null; status: string; decidedAt?: string }>;
}

export async function clientFacts(accountEmail: string, siteSlug: string, id: string): Promise<ClientFactsRecord | null> {
  const acct = await scopeOf(accountEmail);
  return (await redis().get<ClientFactsRecord>(`jdd:seo:clientfacts:v1:${acct}:${siteSlug}:${id}`)) ?? null;
}

export function summarize(rec: ClientFactsRecord | null): ClientFactsSummary | null {
  if (!rec) return null;
  const kept = (xs: Array<{ status: string }>) => xs.filter((x) => x.status !== 'rejected').length;
  return { updatedAt: rec.updatedAt, submittedAt: rec.submittedAt, photos: kept(rec.photos ?? []), reviews: kept(rec.reviews ?? []) };
}

export async function factsNeeded(proposal: SeoProposal, profile: unknown, facts: ClientFactsRecord | null): Promise<number> {
  const lib = await loadOps<ApprovalsModule & { factsNeeded(a: { proposal: SeoProposal; profile: unknown; facts: ClientFactsRecord | null }): number }>('search-approvals.js');
  return lib.factsNeeded({ proposal, profile, facts });
}

/** The weekly job's sign-in health (agency seo-store.ts `jdd:seo:health:v1`). */
export interface SeoHealth {
  state: 'ok' | 'failed' | 'zero';
  lastRunAt: string;
}

export async function readSeoHealth(): Promise<SeoHealth | null> {
  return (await redis().get<SeoHealth>('jdd:seo:health:v1')) ?? null;
}

/**
 * The agency's last completed weekly run (agency seo-store.ts `jdd:seo:completed:v1`), with the
 * slot it belongs to. Throws when KV is unset or unreachable: Needs attention must show "Couldn't
 * check", never read a failed read as no missed run.
 */
export async function readSeoCompletedRun(): Promise<{ slot?: string; completedAt?: string } | null> {
  return (await redis().get<{ slot?: string; completedAt?: string }>('jdd:seo:completed:v1')) ?? null;
}

export async function stageOf(p: SeoProposal): Promise<Stage> {
  return (await loadOps<ApprovalsModule>('search-approvals.js')).stageOf(p);
}

export async function noReply(p: SeoProposal, facts: ClientFactsSummary | null): Promise<boolean> {
  return (await loadOps<ApprovalsModule>('search-approvals.js')).noReplyIn14Days(p, facts);
}

/**
 * "Live" from a real signal (Xander, 2026-11-14): the last export's routes ledger lists the page,
 * and the live site serves it. Moves the page to live (with its address, for the client's View the
 * page) and returns true. A probe that fails leaves the stage as it is.
 */
export async function markLiveIfServed(
  accountEmail: string,
  siteSlug: string,
  p: SeoProposal,
  route: string,
  origin: string,
  fetchImpl: typeof fetch = fetch,
): Promise<boolean> {
  const url = `${origin.replace(/\/+$/, '')}/${route}`;
  try {
    const res = await fetchImpl(url, { method: 'GET', redirect: 'manual', cache: 'no-store', signal: AbortSignal.timeout(5000) });
    if (res.status !== 200) return false;
  } catch {
    return false;
  }
  const lib = await loadOps<ApprovalsModule>('search-approvals.js');
  const acct = await scopeOf(accountEmail);
  await redis().set(lib.proposalKey(acct, siteSlug, p.id), { ...p, stage: 'live', stageAt: new Date().toISOString(), liveUrl: url });
  return true;
}

/** Spokes the client paused or JDD cancelled: the Studio and the export leave them out. */
export async function stoppedSpokes(accountEmail: string, siteSlug: string): Promise<Set<string>> {
  const out = new Set<string>();
  for (const p of await listSiteProposals(accountEmail, siteSlug)) {
    const stage = await stageOf(p);
    if (p.service && (stage === 'paused' || stage === 'cancelled')) out.add(`${p.town.toLowerCase()}|${p.service}`);
  }
  return out;
}


/**
 * The site's console-only Search Console settings: `search-console.json` beside its .env.local,
 * written by the intake's "Client’s Google account" field (W8, W124). Never in site.ts, which is
 * exported into the client's public repo. Missing or unreadable reads as no settings.
 */
export function readSearchConsoleSettings(siteDir: string): { googleAccount: string | null } {
  try {
    const file = resolve(siteDir, 'search-console.json');
    if (!existsSync(file)) return { googleAccount: null };
    const raw = JSON.parse(readFileSync(file, 'utf8')) as { googleAccount?: unknown };
    return { googleAccount: typeof raw.googleAccount === 'string' && raw.googleAccount.trim() ? raw.googleAccount.trim() : null };
  } catch {
    return { googleAccount: null };
  }
}
