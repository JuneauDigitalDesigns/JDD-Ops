import 'server-only';
import { Redis } from '@upstash/redis';
import { listClientContexts } from '@/lib/clients';
import { fixturesIncludedByDefault } from '@/lib/fixtures';
import { loadKvCredentials } from '@/lib/opsSecrets';
import type { AttentionSource } from '../types';
import { callReconcileRows, type CallReconcileAlert } from '../callReconcileRows';

/** The set of open alert keys the agency's reconcile keeps (app/lib/client-call-reconcile.ts). */
const ALERT_INDEX = 'jdd:callrecon:v1:alerts';

/**
 * Client calls missing from their call log, for Needs attention. One SMEMBERS and one MGET.
 *
 * Throws when KV can't be read, so the list shows "Couldn't check client call logs" rather than
 * an all-clear it never verified. `[]` means the agency really has no open alert.
 */
export const callReconcile: AttentionSource = {
  name: 'client call logs',
  async read() {
    if (!loadKvCredentials()) throw new Error('KV not configured');
    const redis = new Redis({
      url: (process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL) as string,
      token: (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN) as string,
    });
    const keys = await redis.smembers(ALERT_INDEX);
    if (!keys.length) return [];
    const alerts = await redis.mget<(CallReconcileAlert | null)[]>(...keys);
    const clients = await listClientContexts({ includeFixtures: fixturesIncludedByDefault() });
    return callReconcileRows(alerts, clients);
  },
};
