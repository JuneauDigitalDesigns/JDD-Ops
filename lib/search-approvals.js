/**
 * lib/search-approvals.js — the operator's decisions on Search Console proposals (L12, Phase 3).
 *
 * The agency's nightly job writes proposals to KV (juneau-digital-designs app/lib/seo-store.ts);
 * the console decides them. A decision does two things:
 *   1. It updates the proposal record in KV, so the job never proposes it again (approved), or not
 *      for 90 days (declined, asked).
 *   2. For an approved spoke, it adds `{town, service}` to the site's approved list, a local file
 *      beside its .env.local. The Studio passes that list to `chosenSpokePages`, which still builds
 *      the spoke only once its facts pass the gate, so approving never publishes anything. An
 *      approved merge-back takes the spoke off the list, and the export then redirects its URL.
 *
 * The key formats below are the agency's; they must stay byte-identical to seo-store.ts.
 */

import { existsSync, readFileSync, writeFileSync, renameSync } from 'node:fs';
import { join } from 'node:path';

export const APPROVED_SPOKES_FILE = 'approved-spokes.json';

export const proposalKey = (acct, slug, id) => `jdd:seo:proposal:v1:${acct}:${slug}:${id}`;
export const proposalIndexKey = (acct, slug) => `jdd:seo:proposal:index:v1:${acct}:${slug}`;

/**
 * Which decisions each kind of proposal takes while it is in review (W37, its meaning updated and
 * approved 2026-11-14): Approve for a page whose facts are already enough; Ask the client for
 * facts for one that still needs them, which approves it and opens the client's portal wizard.
 */
export const DECISIONS = Object.freeze({
  spoke: ['approved', 'declined'],
  'ask-client': ['asked', 'declined'],
  'town-facts': ['asked', 'declined'],
  fold: ['approved', 'declined'],
});

/** A page the client paused ("I don't want this page") takes these: back to waiting, or ended. */
export const PAUSED_DECISIONS = Object.freeze(['resume', 'cancel']);

/**
 * Where a page addition stands. Mirrors stageOf in juneau-digital-designs app/lib/page-additions.ts:
 * the stage the record carries, else the one its status implies.
 */
export function stageOf(p) {
  if (p.stage) return p.stage;
  if (p.status === 'declined') return 'not-now';
  if (p.status === 'asked') return 'waiting';
  if (p.status === 'approved') return p.kind === 'fold' ? 'merged' : 'building';
  return 'review';
}

const NO_REPLY_DAYS = 14;
/** "NO REPLY IN 14 DAYS" (W116): waiting for facts that long, and the client hasn't started answering. */
export function noReplyIn14Days(p, facts, now = new Date()) {
  if (stageOf(p) !== 'waiting') return false;
  const since = Date.parse(p.stageAt ?? p.decidedAt ?? p.createdAt);
  if (now.getTime() - since <= NO_REPLY_DAYS * 86_400_000) return false;
  return !(facts && Date.parse(facts.updatedAt) > since);
}

export function readApprovedSpokes(siteDir) {
  const file = join(siteDir, APPROVED_SPOKES_FILE);
  if (!existsSync(file)) return [];
  const raw = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(raw)) throw new Error(`${file} is not a list`);
  return raw.filter((s) => s && typeof s.town === 'string' && typeof s.service === 'string').map((s) => ({ town: s.town, service: s.service, approvedAt: s.approvedAt ?? null }));
}

export function writeApprovedSpokes(siteDir, list) {
  const file = join(siteDir, APPROVED_SPOKES_FILE);
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(list, null, 2)}
`);
  renameSync(tmp, file);
}

const sameSpoke = (a, b) => a.town.trim().toLowerCase() === b.town.trim().toLowerCase() && a.service === b.service;

/**
 * Apply one decision. Pure: returns the updated proposal and approved list, or throws when the
 * decision doesn't fit the proposal (a wrong kind, one already decided, or Resume/Cancel on a page
 * that isn't paused). Sets the page-addition stage the client's portal notice follows.
 */
export function applyDecision({ proposal, decision, approved, now = new Date() }) {
  if (!proposal) throw new Error('No such proposal.');
  const at = now.toISOString();
  const spoke = proposal.service ? { town: proposal.town, service: proposal.service } : null;
  const listed = (list) => (spoke && !list.some((s) => sameSpoke(s, spoke)) ? [...list, { ...spoke, approvedAt: at }] : list);
  const unlisted = (list) => (spoke ? list.filter((s) => !sameSpoke(s, spoke)) : list);

  if (PAUSED_DECISIONS.includes(decision)) {
    if (stageOf(proposal) !== 'paused') throw new Error('This page isn’t paused.');
    if (decision === 'resume') return { proposal: { ...proposal, stage: 'waiting', stageAt: at }, approved: listed(approved) };
    return { proposal: { ...proposal, stage: 'cancelled', stageAt: at }, approved: unlisted(approved) };
  }

  if (proposal.status !== 'open') throw new Error(`This proposal was already ${proposal.status}.`);
  const allowed = DECISIONS[proposal.kind] ?? [];
  if (!allowed.includes(decision)) throw new Error(`A ${proposal.kind} proposal can’t be ${decision}.`);

  const decided = { ...proposal, status: decision, decidedAt: at, stageAt: at };
  if (decision === 'declined') return { proposal: { ...decided, stage: 'not-now' }, approved };
  if (decision === 'asked') return { proposal: { ...decided, stage: 'waiting' }, approved: listed(approved) };
  if (proposal.kind === 'fold') return { proposal: { ...decided, stage: 'merged' }, approved: unlisted(approved) };
  return { proposal: { ...decided, stage: 'building' }, approved: listed(approved) };
}

/**
 * A proposal for a front-to-back TEST run, on a test fixture only. A new property has no Search
 * Console data for months, so the nightly job can't produce one in a test. This is the record the
 * job would write for a spoke, with its evidence marked as a test. Never for a real client: the
 * slug must be a test client (isTestClient).
 */
/**
 * Who a test proposal may be seeded for: an `_e2e_` fixture, or a slug the TEST environment names
 * in SEARCH_SEED_TEST_SLUGS (comma-separated, exact). The production .env never sets it. "e2e"
 * inside a slug is not a marker: free2eat is a plausible real business.
 */
export function isTestClient(slug, env = process.env) {
  const s = String(slug ?? '');
  if (/^_e2e_/.test(s)) return true;
  const named = String(env.SEARCH_SEED_TEST_SLUGS ?? '').split(',').map((x) => x.trim()).filter(Boolean);
  return named.includes(s);
}

export function testFixtureProposal({ slug, town, townSlug, service, now = new Date(), env = process.env }) {
  if (!isTestClient(slug, env)) throw new Error(`refusing: ${slug} is not a test client (_e2e_, or named in SEARCH_SEED_TEST_SLUGS)`);
  if (!town || !townSlug || !/^[a-z0-9-]+$/.test(String(service))) throw new Error('need --town and --service (a service slug)');
  return {
    id: `spoke:${townSlug}:${service}`,
    kind: 'spoke',
    town,
    service,
    status: 'open',
    createdAt: now.toISOString(),
    test: true,
    evidence: {
      windowDays: 90,
      impressions: 30,
      clicks: 2,
      queries: [{ query: `(test) ${service.replace(/-/g, ' ')} ${town.toLowerCase()}`, impressions: 30, clicks: 2, position: 8 }],
    },
  };
}

/**
 * How many more photos or reviews a page needs (W117). The SAME rule as factsNeeded in
 * juneau-digital-designs app/lib/page-additions.ts, which the client's wizard shows; the cases in
 * test/search-approvals.test.mjs are that file's. A page for (service, town) needs 2 facts tagged to
 * both, and its town needs a page (3 facts of 2 kinds); a town page needs the latter. A client fact
 * counts while pending, or once accepted until the next export folds it into the profile.
 */
export function factsNeeded({ proposal, profile, facts }) {
  const town = profile.towns.find((t) => t.name.toLowerCase() === proposal.town.toLowerCase());
  const counts = (f) =>
    f.status === 'pending' || (f.status === 'accepted' && Boolean(f.decidedAt) && Date.parse(f.decidedAt) > Date.parse(profile.updatedAt));
  const same = (f) => f.town.toLowerCase() === proposal.town.toLowerCase() && (!proposal.service || f.service === proposal.service);
  const photos = (facts?.photos ?? []).filter((f) => same(f) && counts(f));
  const reviews = (facts?.reviews ?? []).filter((f) => same(f) && counts(f));
  const added = photos.length + reviews.length;
  let needTown = 0;
  if (!town || !(town.hub || town.qualifies)) {
    const kinds = new Set(town?.kinds ?? []);
    if (photos.length) kinds.add('job');
    if (reviews.length) kinds.add('review');
    needTown = Math.max(Math.max(0, 3 - ((town?.facts ?? 0) + added)), kinds.size >= 2 ? 0 : 1);
  }
  if (!proposal.service) return needTown;
  const shared = profile.sharedFacts[`${town?.name ?? proposal.town}|${proposal.service}`] ?? 0;
  return Math.max(Math.max(0, 2 - shared - added), needTown);
}
