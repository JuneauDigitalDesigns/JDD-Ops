import 'server-only';
import { Redis } from '@upstash/redis';
import { loadKvCredentials } from './opsSecrets';
import {
  SAVED_REPLIES_KEY,
  addSavedReply,
  applyMetaChange,
  normalizeMeta,
  normalizeSavedReplies,
  removeSavedReply,
  ticketMetaKey,
  type MetaChange,
  type SavedReply,
  type TicketConsoleMeta,
} from './ticketConsoleMeta';
import { sampleMode, sampleStore } from './ticketSamples';

/**
 * The KV half of ticketConsoleMeta.ts: notes, follow-up dates, read stamps and saved replies.
 *
 * Console-owned keys only (`jdd:console:…`). This file never imports ticketStore or the ticket
 * email: nothing written here can reach the shared ticket record, the portal or the client.
 */
let _redis: Redis | null = null;

function getRedis(): Redis {
  loadKvCredentials();
  if (!_redis) {
    const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) throw new Error('KV not configured. Set KV_REST_API_URL and KV_REST_API_TOKEN in jdd-ops/.env.');
    _redis = new Redis({ url, token });
  }
  return _redis;
}

/** Every ticket's meta in one read, keyed by ticket id. Missing records read as empty. */
export async function readTicketMetas(ids: readonly string[]): Promise<Record<string, TicketConsoleMeta>> {
  if (sampleMode()) return sampleStore().metas(ids);
  if (!ids.length) return {};
  const raw = await getRedis().mget<unknown[]>(...ids.map(ticketMetaKey));
  const out: Record<string, TicketConsoleMeta> = {};
  ids.forEach((id, i) => {
    out[id] = normalizeMeta(raw[i]);
  });
  return out;
}

/** Read-modify-write one ticket's meta. Single operator, so no lock, the same as the ticket store. */
export async function changeTicketMeta(ticketId: string, change: MetaChange, now = Date.now()): Promise<TicketConsoleMeta> {
  if (sampleMode()) return sampleStore().changeMeta(ticketId, change, now);
  const redis = getRedis();
  const prev = normalizeMeta(await redis.get(ticketMetaKey(ticketId)));
  const next = applyMetaChange(prev, change, now, crypto.randomUUID());
  await redis.set(ticketMetaKey(ticketId), next);
  return next;
}

export async function deleteTicketMeta(ticketId: string): Promise<void> {
  if (sampleMode()) return sampleStore().deleteMeta(ticketId);
  await getRedis().del(ticketMetaKey(ticketId));
}

export async function readSavedReplies(): Promise<SavedReply[]> {
  if (sampleMode()) return sampleStore().savedReplies();
  return normalizeSavedReplies(await getRedis().get(SAVED_REPLIES_KEY));
}

export async function saveSavedReply(text: string, now = Date.now()): Promise<SavedReply[]> {
  if (sampleMode()) return sampleStore().addSavedReply(text, now);
  const redis = getRedis();
  const next = addSavedReply(normalizeSavedReplies(await redis.get(SAVED_REPLIES_KEY)), text, now, crypto.randomUUID());
  await redis.set(SAVED_REPLIES_KEY, next);
  return next;
}

export async function deleteSavedReply(id: string): Promise<SavedReply[]> {
  if (sampleMode()) return sampleStore().removeSavedReply(id);
  const redis = getRedis();
  const next = removeSavedReply(normalizeSavedReplies(await redis.get(SAVED_REPLIES_KEY)), id);
  await redis.set(SAVED_REPLIES_KEY, next);
  return next;
}
