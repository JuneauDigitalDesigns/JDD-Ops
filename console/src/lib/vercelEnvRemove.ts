import 'server-only';
import { loadVercelCredentials } from './opsSecrets';
import { loadVercelSync } from './vercelSync';

/**
 * Take env vars off a client's Vercel project. syncEnvToVercel only upserts and skips empty
 * values, so the downgrade to the website plan removes the voice keys itself: left behind, a stale
 * TWILIO_NUMBER or RETELL_AGENT_ID is inert but wrong, and the next env sync would carry nothing
 * to correct it. Returns the keys removed and the ones that failed; never throws.
 */
export async function removeVercelEnvKeys(
  siteSlug: string,
  keys: readonly string[],
): Promise<{ removed: string[]; failed: Array<{ key: string; error: string }>; skipped?: string }> {
  if (!loadVercelCredentials()) return { removed: [], failed: [], skipped: 'VERCEL_TOKEN is not set.' };
  let env;
  try {
    env = await (await loadVercelSync()).listProjectEnv(siteSlug);
  } catch (err) {
    return { removed: [], failed: [], skipped: err instanceof Error ? err.message : 'Could not list the project env.' };
  }
  if (!env.ok) return { removed: [], failed: [], skipped: env.reason ?? 'No Vercel project.' };
  const team = process.env.VERCEL_TEAM_ID ? `?teamId=${encodeURIComponent(process.env.VERCEL_TEAM_ID)}` : '';
  const removed: string[] = [];
  const failed: Array<{ key: string; error: string }> = [];
  for (const key of keys) {
    const v = env.vars[key];
    if (!v?.id) continue;
    try {
      const res = await fetch(
        `https://api.vercel.com/v9/projects/${encodeURIComponent(env.projectName)}/env/${encodeURIComponent(v.id)}${team}`,
        { method: 'DELETE', headers: { Authorization: `Bearer ${process.env.VERCEL_TOKEN}` } },
      );
      if (res.ok || res.status === 404) removed.push(key);
      else failed.push({ key, error: `Vercel answered ${res.status}` });
    } catch (err) {
      failed.push({ key, error: err instanceof Error ? err.message : 'request failed' });
    }
  }
  return { removed, failed };
}
