import { NextResponse } from 'next/server';
import { readApprovedSpokesFor } from '@/lib/approvedSpokesStore';
import { isValidSlug } from '@/lib/clientSlug';

/**
 * The spokes approved in Search for this client, for the Studio's town-page sync. Disk only (no
 * KV), so a new client with no approvals gets [] at once. A failure answers 500 and the Studio
 * keeps its composition as it is rather than syncing against a guess.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';


export async function GET(req: Request) {
  const url = new URL(req.url);
  const slug = url.searchParams.get('slug') ?? '';
  const site = url.searchParams.get('site');
  // The console's own slug rule (lib/clientSlug.ts). This route had a stricter one that refused a
  // slug starting with "_", so for _e2e_test_starter the list never loaded and the Studio never
  // synced its town pages (2026-11-18).
  if (!isValidSlug(slug) || (site && !isValidSlug(site))) return NextResponse.json({ error: 'Invalid slug.' }, { status: 400 });
  try {
    return NextResponse.json({ approved: await readApprovedSpokesFor(slug, site) });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err) }, { status: 500 });
  }
}
