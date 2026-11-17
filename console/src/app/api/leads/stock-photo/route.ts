import { NextResponse } from 'next/server';
import { getLead, leadQueueConfigured, patchLead } from '@/lib/leadQueue';
import { loadUnsplashAppName, loadUnsplashKey } from '@/lib/opsSecrets';
import { searchUnsplash, trackUnsplashDownload } from '@/lib/unsplash';
import { DEFAULT_UTM_SOURCE, downloadLocation, needsStockPhoto, pickResult, stockQuery, toStockPhoto } from '@/lib/stockPhotos';
import { withSanitizedNotes } from '@/lib/notesSanitize';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Leads with a search under way: a second call meanwhile (a double-mounted effect, a second tab) waits its turn instead of searching again. */
const inFlight = new Set<string>();

/**
 * Pick the preview's stock photo for a lead (2026-11-18): POST { id }. Runs ONE Unsplash search for
 * the lead's search term, picks at random from the first 12 free results, sends Unsplash's download
 * event for it, and stores the pick on the lead so the preview stays the same until the term changes.
 *
 * Never an error the preview has to handle: with photos of its own, no key, or any failure, it answers
 * `{ lead, skipped }` and the preview keeps the template's placeholders. The key never leaves the server.
 */
export async function POST(req: Request) {
  if (!leadQueueConfigured()) return NextResponse.json({ error: 'Lead queue not configured.' }, { status: 503 });
  let body: { id?: unknown };
  try {
    body = (await req.json()) as { id?: unknown };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }
  if (typeof body.id !== 'string' || !body.id) return NextResponse.json({ error: 'id is required.' }, { status: 400 });
  const lead = await getLead(body.id);
  if (!lead) return NextResponse.json({ error: 'Lead not found.' }, { status: 404 });

  const answer = (l: typeof lead, skipped?: string) => NextResponse.json({ lead: withSanitizedNotes(l), ...(skipped ? { skipped } : {}) });
  if (!needsStockPhoto(lead)) return answer(lead, 'not-needed');
  const key = loadUnsplashKey();
  if (!key) return answer(lead, 'no-key');

  if (inFlight.has(lead.id)) return answer(lead, 'in-progress');
  inFlight.add(lead.id);
  const query = stockQuery(lead);
  try {
    const picked = pickResult(await searchUnsplash(query, key));
    if (!picked) return answer(lead, 'no-results');
    await trackUnsplashDownload(downloadLocation(picked), key);
    const updated = await patchLead(lead.id, { stockPhoto: toStockPhoto(picked, query, loadUnsplashAppName() || DEFAULT_UTM_SOURCE) });
    return answer(updated ?? lead);
  } catch (e) {
    // The code only (lib/unsplash.ts UnsplashError): never the request, which carries the key.
    console.error('[/api/leads/stock-photo] unsplash failed:', e instanceof Error ? e.message : 'unknown');
    return answer(lead, 'failed');
  } finally {
    inFlight.delete(lead.id);
  }
}
