import 'server-only';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { placeDetails, searchPlaceId, type ProfileFacts, type ProfileResult } from '@/lib/gbpReport';

/**
 * The stateful half of the Business Profile report: the place ID store and the short cache.
 * The requests themselves are in lib/gbpReport.ts, where the tests can reach them.
 *
 * What is kept, under the Places terms:
 *   - place IDs, on disk in console/.state/gbp-place-ids.json (gitignored). Google exempts place
 *     IDs from its caching limits, so they are kept indefinitely;
 *   - Place Details answers, in this process's memory only, for CACHE_MS. Nothing else from a
 *     response is written anywhere.
 */

const STATE_DIR = resolve(process.cwd(), '.state');
const PLACE_IDS_FILE = resolve(STATE_DIR, 'gbp-place-ids.json');
/** How long a Place Details answer is reused, so reopening the step doesn't bill again. */
export const CACHE_MS = 10 * 60 * 1000;

type Stored = Record<string, { placeId: string; by: 'search' | 'operator'; at: string }>;

function readAll(): Stored {
  try {
    return existsSync(PLACE_IDS_FILE) ? (JSON.parse(readFileSync(PLACE_IDS_FILE, 'utf8')) as Stored) : {};
  } catch {
    return {};
  }
}

/** The place ID kept for a site, and whether the operator pinned it. */
export function readStoredPlaceId(siteSlug: string): { placeId: string; pinned: boolean } | null {
  const e = readAll()[siteSlug];
  return e ? { placeId: e.placeId, pinned: e.by === 'operator' } : null;
}

/** Keep (or with null, forget) a site's place ID. An operator's pin outranks a search match. */
export function storePlaceId(siteSlug: string, placeId: string | null, by: 'search' | 'operator'): void {
  const all = readAll();
  if (placeId === null) delete all[siteSlug];
  else if (by === 'search' && all[siteSlug]?.by === 'operator') return;
  else all[siteSlug] = { placeId, by, at: new Date().toISOString() };
  mkdirSync(STATE_DIR, { recursive: true });
  const tmp = `${PLACE_IDS_FILE}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(all, null, 2)}\n`, 'utf8');
  renameSync(tmp, PLACE_IDS_FILE);
}

const cache = new Map<string, { at: number; facts: ProfileFacts }>();

/**
 * The profile for a site: by its kept place ID when there is one, else the first Text Search match.
 * `facts: null` with `checked: true` means Google has no listing for the query.
 */
export async function fetchProfile({ key, query, placeId }: { key: string; query: string; placeId: string | null }): Promise<ProfileResult> {
  let id = placeId;
  if (!id) {
    if (!query) return { checked: false, reason: 'The intake has no business name to search for.' };
    const s = await searchPlaceId(fetch, key, query);
    if (!s.ok) return { checked: false, reason: s.reason };
    if (!s.placeId) return { checked: true, facts: null };
    id = s.placeId;
  }
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < CACHE_MS) return { checked: true, facts: hit.facts };
  const d = await placeDetails(fetch, key, id);
  if (!d.ok) return { checked: false, reason: d.reason };
  cache.set(id, { at: Date.now(), facts: d.facts });
  return { checked: true, facts: d.facts };
}
