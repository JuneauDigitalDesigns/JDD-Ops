import { NextResponse } from 'next/server';
import { isLoopback } from '@/lib/loopback';
import { siteBuildTiles } from '@/lib/siteBuilds';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * The Site builds tiles (Leads Board v5, approved 2026-11-27): each trade mockup, the lead it holds
 * and where that lead's close stands. Read by the leads board's strip and the client board's row.
 */
export async function GET(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'Available on localhost only.' }, { status: 403 });
  try {
    return NextResponse.json({ tiles: await siteBuildTiles() });
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'Could not read the mockups.' }, { status: 500 });
  }
}
