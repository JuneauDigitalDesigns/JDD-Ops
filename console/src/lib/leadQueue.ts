import 'server-only';
import { Redis } from '@upstash/redis';
import { loadKvCredentials } from './opsSecrets';

/**
 * Lead queue (consumer side).
 *
 * The agency site (juneau-digital-designs) writes two things into KV: leads, from the
 * hero interest form and from calls to the demo agent; and a record of every demo call,
 * including the anonymous ones that never became leads. This console reads both and
 * renders them at /leads.
 *
 * The shapes live in leadTypes.ts (client-safe); this file is the server-only I/O half.
 */

export type {
  LeadStage, LeadSource, PlanInterest, LeadActivity, QueuedLead, DemoCall,
  LeadTrade, LeadFact, LeadScan, LeadPhoto, LeadReview, LeadPhotoReject, PhotoRejectReason,
} from './leadTypes';
export { LEAD_STAGES } from './leadTypes';

import type { LeadSocialPage, LeadStockPhoto } from './leadTypes';
import type { DemoCall, LeadPhoto, LeadPhotoReject, LeadReview, LeadScan, LeadTrade, PlanInterest, QueuedLead } from './leadTypes';
import { countsAsNewArrival, dueForClientCards, normaliseStage, stageMoveError, type MovableStage } from './leadStages';
import { BOARD } from './lead-board-copy';
import { applyGoogleNumbers } from './cold-call-script';
import { applySocialPages } from './leadSocialPages';

/** A stage change the board's rules refuse (lib/leadStages.ts): a client moved, or a lead made one. */
export class LeadStageError extends Error {}

/** A stored lead as the 2026-11-15 board reads it: its stage mapped, its trail always a list. */
function readLead(item: QueuedLead): QueuedLead {
  return { ...item, stage: normaliseStage(item), activity: Array.isArray(item.activity) ? item.activity : [] };
}

let _redis: Redis | null = null;

/** True when KV creds are present; lets routes degrade gracefully instead of throwing. */
export function leadQueueConfigured(): boolean {
  loadKvCredentials();
  return Boolean(
    (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL) &&
      (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN),
  );
}

function getRedis(): Redis {
  loadKvCredentials();
  if (!_redis) {
    const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) {
      throw new Error(
        'Lead queue not configured — set KV_REST_API_URL and KV_REST_API_TOKEN in jdd-ops/.env ' +
          '(the same pair the intake queue uses).',
      );
    }
    _redis = new Redis({ url, token });
  }
  return _redis;
}

const leadKey = (id: string) => `jdd:lead:item:${id}`;
const LEAD_INDEX = 'jdd:lead:index';
const callKey = (callId: string) => `jdd:democall:item:${callId}`;
const CALL_INDEX = 'jdd:democall:index';

/**
 * Newest-first list of leads.
 *
 * Prunes index entries whose item is gone rather than returning holes — same
 * self-healing read as intakeQueue.listPendingIntakes, and for the same reason: a
 * dangling member would otherwise keep costing a lookup on every single page load.
 */
export async function listLeads(): Promise<QueuedLead[]> {
  const redis = getRedis();
  const ids = await redis.zrange<string[]>(LEAD_INDEX, 0, -1, { rev: true });
  if (!ids.length) return [];
  const items = await Promise.all(ids.map((id) => redis.get<QueuedLead>(leadKey(id))));

  const out: QueuedLead[] = [];
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!item) {
      await redis.zrem(LEAD_INDEX, ids[i]).catch(() => {});
      continue;
    }
    // Records written before `activity` existed would crash the modal's trail render, and ones
    // written before 2026-11-15 carry the old stage names: readLead mends both.
    out.push(readLead(item));
  }
  return out;
}

export async function getLead(id: string): Promise<QueuedLead | null> {
  const item = await getRedis().get<QueuedLead>(leadKey(id));
  return item ? readLead(item) : null;
}

/**
 * Write a new lead and index it — the manual counterpart to the agency site's enqueueLead.
 *
 * Same two keys, same score, same absence of a TTL, because a lead the console created must be
 * indistinguishable from one the site produced everywhere downstream. The one omission is the
 * jdd:lead:by-call reverse key: that exists so the demo-call reconcile cron can tell a call it
 * has already ingested from a new one, and a hand-typed lead has no call to point back at.
 */
export async function createLead(rec: QueuedLead): Promise<void> {
  const redis = getRedis();
  await redis.set(leadKey(rec.id), rec);
  await redis.zadd(LEAD_INDEX, { score: rec.receivedAt, member: rec.id });
}

export interface LeadPatch {
  /** Never `client`: only markLeadClient makes a New client. A client's stage never changes. */
  stage?: MovableStage;
  order?: number;
  notes?: string;
  lostReason?: string;
  name?: string;
  businessName?: string;
  phone?: string;
  email?: string | null;
  trade?: string | null;
  planInterest?: PlanInterest | null;
  // Sales tool (2026-11-14). null clears an optional field; a list replaces the stored one whole.
  websiteUrl?: string | null;
  mainTown?: string | null;
  serviceTowns?: string[];
  trades?: LeadTrade[];
  /** The "owner allowed the scan" tick as epoch ms; null clears it. */
  scanAllowedAt?: number | null;
  scan?: LeadScan;
  photos?: LeadPhoto[];
  reviews?: LeadReview[];
  services?: string[];
  scanDismissed?: string[];
  photosRejected?: LeadPhotoReject[];
  colorPreset?: string;
  /** The preview's stock photo: written only by POST /api/leads/stock-photo (preview only). */
  stockPhoto?: LeadStockPhoto;
  /** Cold-call script (2026-11-16). Numbers only: there is no clearing value, so no save can blank one. */
  googleRating?: number;
  googleReviewCount?: number;
  /** The whole list (lib/leadSocialPages.ts). Absent leaves the stored pages alone. */
  socialPages?: LeadSocialPage[];
  /** The whole set of section photos (lib/leadPreviewPhotos.ts), as parsed. Absent leaves them alone. */
  previewPhotos?: QueuedLead['previewPhotos'];
  /** The top contender star. */
  starred?: boolean;
  tasks?: QueuedLead['tasks'];
  todoOpenedAt?: number;
  /** The mockup building this lead's site; null clears it (Clear mockup, Promote). */
  siteBuild?: QueuedLead['siteBuild'] | null;
  promotedSlug?: string;
  /** Appended to the trail. Callers describe the change; this file timestamps it. Accepts one or many. */
  activity?: { kind: string; text: string } | { kind: string; text: string }[];
}

/**
 * Merge an update for one lead and persist. Returns the new record, or null if it's gone.
 *
 * Read-modify-write, like patchClientState. There is no locking, which is fine for a
 * single-operator local console and would not be if this were ever multi-user.
 */
export async function patchLead(id: string, patch: LeadPatch): Promise<QueuedLead | null> {
  const redis = getRedis();
  const prev = await redis.get<QueuedLead>(leadKey(id));
  if (!prev) return null;

  if (patch.stage !== undefined) {
    // Every route that writes a lead comes through here, so the board's rules hold for all of
    // them: nothing but the conversion makes a New client, and a New client never moves.
    const refused = stageMoveError(prev, patch.stage);
    if (refused) throw new LeadStageError(refused);
  }

  const now = Date.now();
  const next: QueuedLead = {
    ...readLead(prev),
    activity: Array.isArray(prev.activity) ? [...prev.activity] : [],
    updatedAt: now,
  };

  if (patch.stage !== undefined) next.stage = patch.stage;
  if (patch.order !== undefined) next.order = patch.order;
  if (patch.notes !== undefined) next.notes = patch.notes;
  if (patch.lostReason !== undefined) next.lostReason = patch.lostReason;
  if (patch.name !== undefined) next.name = patch.name;
  if (patch.businessName !== undefined) next.businessName = patch.businessName;
  if (patch.phone !== undefined) next.phone = patch.phone;
  if (patch.email !== undefined) next.email = patch.email === null ? undefined : patch.email;
  if (patch.trade !== undefined) next.trade = patch.trade === null ? undefined : patch.trade;
  if (patch.planInterest !== undefined) next.planInterest = patch.planInterest;
  if (patch.websiteUrl !== undefined) next.websiteUrl = patch.websiteUrl ?? undefined;
  if (patch.mainTown !== undefined) next.mainTown = patch.mainTown ?? undefined;
  if (patch.serviceTowns !== undefined) next.serviceTowns = patch.serviceTowns;
  if (patch.trades !== undefined) next.trades = patch.trades;
  if (patch.scanAllowedAt !== undefined) next.scanAllowedAt = patch.scanAllowedAt ?? undefined;
  if (patch.scan !== undefined) next.scan = patch.scan;
  if (patch.photos !== undefined) next.photos = patch.photos;
  if (patch.reviews !== undefined) next.reviews = patch.reviews;
  if (patch.services !== undefined) next.services = patch.services;
  if (patch.scanDismissed !== undefined) next.scanDismissed = patch.scanDismissed;
  if (patch.photosRejected !== undefined) next.photosRejected = patch.photosRejected;
  if (patch.colorPreset !== undefined) next.colorPreset = patch.colorPreset;
  if (patch.stockPhoto !== undefined) next.stockPhoto = patch.stockPhoto;
  if (patch.previewPhotos !== undefined) next.previewPhotos = patch.previewPhotos;
  if (patch.starred !== undefined) next.starred = patch.starred;
  if (patch.tasks !== undefined) next.tasks = patch.tasks;
  if (patch.todoOpenedAt !== undefined) next.todoOpenedAt = patch.todoOpenedAt;
  if (patch.siteBuild !== undefined) {
    if (patch.siteBuild === null) delete next.siteBuild;
    else next.siteBuild = patch.siteBuild;
  }
  if (patch.promotedSlug !== undefined) next.promotedSlug = patch.promotedSlug;
  // Only a valid number is ever written: a missing or blank value leaves the stored one as it is.
  applyGoogleNumbers(next, patch);
  applySocialPages(next, patch);
  // Absent rather than undefined-valued, so the stored JSON stays the shape the site side writes.
  for (const k of ['websiteUrl', 'mainTown', 'scanAllowedAt'] as const) if (next[k] === undefined) delete next[k];
  if (patch.activity) {
    const entries = Array.isArray(patch.activity) ? patch.activity : [patch.activity];
    for (const a of entries) {
      next.activity.push({ at: now, kind: a.kind, text: a.text });
    }
  }

  await redis.set(leadKey(id), next);
  return next;
}

/**
 * Make a lead a New client. The close wizard's conversion is the only caller (lib/closeConvert.ts,
 * after payment); no route, drag or name match may (test/leads-board.test.mjs). Stamps the moment,
 * which starts the 24 hours before it moves to Client Lead Cards.
 */
export async function markLeadClient(
  id: string,
  link: { convertedSlug: string; clientRecordId?: string; activity: { kind: string; text: string } },
): Promise<QueuedLead | null> {
  const redis = getRedis();
  const prev = await redis.get<QueuedLead>(leadKey(id));
  if (!prev) return null;
  const now = Date.now();
  const next: QueuedLead = {
    ...readLead(prev),
    activity: [...(Array.isArray(prev.activity) ? prev.activity : []), { at: now, ...link.activity }],
    stage: 'client',
    convertedSlug: link.convertedSlug,
    ...(link.clientRecordId ? { clientRecordId: link.clientRecordId } : {}),
    becameClientAt: prev.becameClientAt ?? now,
    updatedAt: now,
  };
  await redis.set(leadKey(id), next);
  return next;
}

/**
 * Move every New client converted more than 24 hours ago to Client Lead Cards. Run by the board's
 * GET, so it happens when Leads loads, with no scheduled job; each lead is written once. Returns
 * the leads as they now are, and the ones that moved on this call.
 */
export async function moveDueClientCards(
  leads: QueuedLead[],
  now = Date.now(),
): Promise<{ leads: QueuedLead[]; moved: QueuedLead[] }> {
  const due = leads.filter((l) => dueForClientCards(l, now));
  if (!due.length) return { leads, moved: [] };
  const redis = getRedis();
  const moved: QueuedLead[] = [];
  for (const lead of due) {
    const prev = await redis.get<QueuedLead>(leadKey(lead.id));
    if (!prev || !dueForClientCards(prev, now)) continue;
    const next: QueuedLead = {
      ...readLead(prev),
      activity: [...(Array.isArray(prev.activity) ? prev.activity : []), { at: now, kind: 'client-cards', text: BOARD.movedActivity }],
      clientCardsAt: now,
      updatedAt: now,
    };
    await redis.set(leadKey(lead.id), next);
    moved.push(next);
  }
  const byId = new Map(moved.map((l) => [l.id, l]));
  return { leads: leads.map((l) => byId.get(l.id) ?? l), moved };
}

/** Whether a lead's record still exists, for the lead-files orphan sweep (lib/leadFiles.ts). */
export async function leadExists(id: string): Promise<boolean> {
  return (await getRedis().exists(leadKey(id))) > 0;
}

/** Hard-delete one lead: removes the item key and the index entry. Returns false if not found. */
export async function deleteLead(id: string): Promise<boolean> {
  const redis = getRedis();
  const count = await redis.del(leadKey(id));
  if (count > 0) await redis.zrem(LEAD_INDEX, id).catch(() => {});
  return count > 0;
}

/** Newest-first demo calls, for the Calls tab. Same self-healing prune as listLeads. */
export async function listDemoCalls(limit = 200): Promise<DemoCall[]> {
  const redis = getRedis();
  const ids = await redis.zrange<string[]>(CALL_INDEX, 0, limit - 1, { rev: true });
  if (!ids.length) return [];
  const items = await Promise.all(ids.map((id) => redis.get<DemoCall>(callKey(id))));

  const out: DemoCall[] = [];
  for (let i = 0; i < items.length; i++) {
    if (!items[i]) {
      await redis.zrem(CALL_INDEX, ids[i]).catch(() => {});
      continue;
    }
    out.push(items[i] as DemoCall);
  }
  return out;
}

/**
 * How many leads still in New arrived after `sinceMs`, for the home page's Leads badge (Xander,
 * 2026-11-15: only New leads, never one moved on or a stored won). The index is scored by
 * `receivedAt`, so only the arrivals since the stamp are read, then each is held to the board's
 * own rule (lib/leadStages.ts countsAsNewArrival).
 */
export async function countNewLeadsSince(sinceMs: number): Promise<number> {
  const redis = getRedis();
  const ids = await redis.zrange<string[]>(LEAD_INDEX, `(${sinceMs}`, '+inf', { byScore: true });
  if (!ids.length) return 0;
  const items = await Promise.all(ids.map((id) => redis.get<QueuedLead>(leadKey(id))));
  return items.filter((l): l is QueuedLead => Boolean(l) && countsAsNewArrival(l as QueuedLead, sinceMs)).length;
}
