import 'server-only';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Plan, SiteEnv } from './types';

// ── Intake loading ──────────────────────────────────────────────────────────
// The parser and its types live in ./intakeSource (pure, so tests and the mockup code read site.ts
// exactly as this does). Re-exported here for every existing caller.
import { parseIntakeSource, type RawIntake, type RawSite } from './intakeSource';
export { parseIntakeSource };
export type { RawIntake, RawSite };

/** Load + normalize clients/{slug}/site.ts into { plan, sites } (or null if unreadable). */
export async function loadIntake(schemaPath: string): Promise<RawIntake | null> {
  if (!existsSync(schemaPath)) return null;
  try {
    return await parseIntakeSource(readFileSync(schemaPath, 'utf8'));
  } catch {
    return null;
  }
}

/**
 * Stamp the loaded client's plan onto the seed's `_meta.selectedPlan`, so the studio's
 * buildCategories() can auto-detect starter vs growth/enterprise and show the right
 * lead-capture components. loadIntake reports `plan` alongside the sites rather than
 * inside them, so a seed handed straight to the wizard would otherwise lose its tier.
 *
 * Returns RawSite; callers hand the result to the studio as SiteContent, which is the
 * same cast /api/build/load-client's consumer used to do.
 */
export function withPlan(seed: RawSite | null, plan: unknown): RawSite | null {
  if (!seed) return seed;
  if (plan !== 'website' && plan !== 'starter' && plan !== 'growth' && plan !== 'enterprise') return seed;
  return { ...seed, _meta: { ...seed._meta, selectedPlan: plan } };
}

// ── .env.local parsing (mirrors onboard.js readEnvLocal) ─────────────────────
export function readEnvLocal(dir: string): SiteEnv {
  const envPath = resolve(dir, '.env.local');
  if (!existsSync(envPath)) return {};
  const out: SiteEnv = {};
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq === -1) continue;
    const key = t.slice(0, eq).trim();
    const val = t.slice(eq + 1).trim();
    if (val) out[key] = val;
  }
  return out;
}
