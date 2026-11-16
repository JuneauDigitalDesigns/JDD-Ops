import 'server-only';
import { Redis } from '@upstash/redis';
import { loadKvCredentials } from './opsSecrets';
import type { Board } from './boardOpened';

/**
 * The KV half of boardOpened.ts. Console-owned keys, no TTL: a lapse would turn the next visit
 * into a "first visit" and re-mark a week of arrivals as new.
 *
 *   jdd:console:board-opened:v1:{board}  — epoch ms of the last time that board was opened
 */
let _redis: Redis | null = null;

export function boardOpenedConfigured(): boolean {
  return loadKvCredentials();
}

function getRedis(): Redis {
  loadKvCredentials();
  if (!_redis) {
    const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) throw new Error('KV not configured — set KV_REST_API_URL and KV_REST_API_TOKEN in jdd-ops/.env.');
    _redis = new Redis({ url, token });
  }
  return _redis;
}

export const boardOpenedKey = (board: Board) => `jdd:console:board-opened:v1:${board}`;

function asStamp(raw: unknown): number | null {
  const n = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** The last opening, or null if the board was never opened since this existed. Read only. */
export async function readBoardOpened(board: Board): Promise<number | null> {
  return asStamp(await getRedis().get(boardOpenedKey(board)));
}

/**
 * Record an opening now and return the one before it, in a single SET … GET, so two windows
 * opening the board at once can't both read the old stamp after one has replaced it.
 */
export async function markBoardOpened(board: Board, now: number = Date.now()): Promise<number | null> {
  const prev = await getRedis().set(boardOpenedKey(board), now, { get: true });
  return asStamp(prev);
}
