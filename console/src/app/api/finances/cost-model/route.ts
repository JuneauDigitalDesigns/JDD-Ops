import { NextResponse } from 'next/server';
import { guardLocal } from '@/lib/financeGuard';
import { COST_RATES, HEAVY_ASSUMPTIONS } from '@/lib/financeCostModel';
import {
  costModelStoreConfigured,
  getCostModel,
  resetCostModel,
  saveCostModel,
} from '@/lib/financeCostModelStore';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const KV_HINT =
  'Finances storage not configured: KV_REST_API_URL and KV_REST_API_TOKEN were not found in jdd-ops/.env (the same pair the lead queue uses).';

/** GET the merged cost model (defaults plus whatever the owner changed). */
export async function GET(req: Request) {
  const gate = guardLocal(req);
  if (gate) return gate;
  try {
    return NextResponse.json({ model: await getCostModel() });
  } catch (e) {
    console.error('[/api/finances/cost-model] read failed', e);
    return NextResponse.json({ error: 'Could not read the cost model.' }, { status: 500 });
  }
}

const RATE_IDS = new Set<string>(COST_RATES.map((r) => r.id));
const HEAVY_IDS = new Set<string>(HEAVY_ASSUMPTIONS.map((h) => h.id));

/**
 * PUT `{ rates?: {id: number}, heavy?: {id: number} }`, or `{ action: 'reset' }`.
 *
 * Every value is a non-negative finite number. An open rate stays open until a number is saved
 * for it; there is no way to save a guess by leaving a field blank.
 */
export async function PUT(req: Request) {
  const gate = guardLocal(req);
  if (gate) return gate;
  if (!costModelStoreConfigured()) return NextResponse.json({ error: KV_HINT }, { status: 503 });

  let body: { action?: unknown; rates?: unknown; heavy?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  if (body.action === 'reset') {
    try {
      return NextResponse.json({ model: await resetCostModel() });
    } catch (e) {
      console.error('[/api/finances/cost-model] reset failed', e);
      return NextResponse.json({ error: 'Could not restore the defaults.' }, { status: 500 });
    }
  }

  const pick = (raw: unknown, ids: Set<string>, what: string): Record<string, number> | NextResponse => {
    if (raw === undefined) return {};
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return NextResponse.json({ error: `${what} must be an object.` }, { status: 400 });
    }
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      if (!ids.has(k)) return NextResponse.json({ error: `Unknown ${what} "${k}".` }, { status: 400 });
      if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 100_000) {
        return NextResponse.json({ error: `${k} must be a number of zero or more.` }, { status: 400 });
      }
      out[k] = v;
    }
    return out;
  };

  const rates = pick(body.rates, RATE_IDS, 'rate');
  if (rates instanceof NextResponse) return rates;
  const heavy = pick(body.heavy, HEAVY_IDS, 'assumption');
  if (heavy instanceof NextResponse) return heavy;
  if (!Object.keys(rates).length && !Object.keys(heavy).length) {
    return NextResponse.json({ error: 'Nothing to update.' }, { status: 400 });
  }

  try {
    return NextResponse.json({ model: await saveCostModel({ rates, heavy }) });
  } catch (e) {
    console.error('[/api/finances/cost-model] save failed', e);
    return NextResponse.json({ error: 'Could not save the cost model.' }, { status: 500 });
  }
}
