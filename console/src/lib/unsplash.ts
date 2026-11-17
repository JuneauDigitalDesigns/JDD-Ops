import 'server-only';
/**
 * The two Unsplash API calls the preview's stock photos make (lib/stockPhotos.ts holds the rules):
 * one search per pick, and the download event for the photo picked. Authenticated with the Access
 * Key as `Authorization: Client-ID …` and `Accept-Version: v1`, as the docs ask.
 *
 * The key is a credential: it never reaches a response, a log or an error message. A failure here
 * is reported only as a short code, and the preview keeps its placeholders.
 */

import type { UnsplashResult } from './stockPhotos';

const API = 'https://api.unsplash.com';

export class UnsplashError extends Error {
  constructor(public code: 'http' | 'network' | 'shape') {
    super(`unsplash ${code}`);
  }
}

const headers = (key: string) => ({ Authorization: `Client-ID ${key}`, 'Accept-Version': 'v1' });

/** One search: the first 12 landscape results, safe-search on. */
export async function searchUnsplash(query: string, key: string, fetchImpl: typeof fetch = fetch): Promise<UnsplashResult[]> {
  const u = new URL(`${API}/search/photos`);
  u.searchParams.set('query', query);
  u.searchParams.set('per_page', '12');
  u.searchParams.set('orientation', 'landscape');
  u.searchParams.set('content_filter', 'high');
  let res: Response;
  try {
    res = await fetchImpl(u.toString(), { headers: headers(key), cache: 'no-store' });
  } catch {
    throw new UnsplashError('network');
  }
  if (!res.ok) throw new UnsplashError('http');
  const body = (await res.json().catch(() => null)) as { results?: unknown } | null;
  if (!body || !Array.isArray(body.results)) throw new UnsplashError('shape');
  return body.results as UnsplashResult[];
}

/** The download event Unsplash asks for when a photo is used. Best effort: a miss isn't fatal. */
export async function trackUnsplashDownload(location: string, key: string, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  try {
    const res = await fetchImpl(location, { headers: headers(key), cache: 'no-store' });
    return res.ok;
  } catch {
    return false;
  }
}
