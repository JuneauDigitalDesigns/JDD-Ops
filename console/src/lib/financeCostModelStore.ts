import 'server-only';
import { Redis } from '@upstash/redis';
import { loadKvCredentials } from './opsSecrets';
import { defaultCostModel, mergeCostModel, type CostModel } from './financeCostModel';

/**
 * The cost model's stored overrides: one KV key beside the tax settings.
 *
 * Only what the owner changed is meaningful, but the whole model is written on save so a read is
 * one GET. Reads merge over the defaults (mergeCostModel), the same posture as financeSettings.ts:
 * a rate added in code later arrives with its default on an existing install.
 */
const KEY = 'jdd:finances:costModel';

let _redis: Redis | null = null;

export function costModelStoreConfigured(): boolean {
  // The KV pair lives in jdd-ops/.env (opsSecrets.ts). Loading it here means /finances works
  // on a freshly started console, not only after some other route happened to load it first.
  return loadKvCredentials();
}

function getRedis(): Redis {
  if (!_redis) {
    loadKvCredentials();
    const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) throw new Error('Cost model storage not configured: KV credentials missing.');
    _redis = new Redis({ url, token });
  }
  return _redis;
}

export async function getCostModel(): Promise<CostModel> {
  if (!costModelStoreConfigured()) return defaultCostModel();
  const stored = await getRedis().get<Partial<CostModel>>(KEY);
  return mergeCostModel(stored as never);
}

export async function saveCostModel(patch: Partial<{ rates: Record<string, number>; heavy: Record<string, number> }>): Promise<CostModel> {
  const current = await getCostModel();
  const next = mergeCostModel({
    rates: { ...current.rates, ...(patch.rates ?? {}) },
    heavy: { ...current.heavy, ...(patch.heavy ?? {}) },
  });
  await getRedis().set(KEY, next);
  return next;
}

export async function resetCostModel(): Promise<CostModel> {
  await getRedis().del(KEY);
  return defaultCostModel();
}
