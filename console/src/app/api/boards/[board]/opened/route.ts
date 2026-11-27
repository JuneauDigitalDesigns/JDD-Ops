import { NextResponse } from 'next/server';
import { isBoard, newSince, type BoardOpened } from '@/lib/boardOpened';
import { boardOpenedConfigured, markBoardOpened, readBoardOpened } from '@/lib/boardOpenedStore';
import { sampleMode, sampleStore } from '@/lib/ticketSamples';

/**
 * A board's last-opened stamp (see lib/boardOpened.ts).
 *
 *   POST — the board is opening: save "now" and return the time to mark "new" from (the opening
 *          before this one, or the last 7 days on a first visit). Called once per board load.
 *   GET  — read only, for a view that shows the count without clearing it (the Leads chooser).
 *
 * KV unavailable: `since` is null and the board marks nothing, rather than everything.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: { board: string } };

async function respond(board: string, read: (b: 'leads' | 'tickets' | 'clients') => Promise<number | null>) {
  if (!isBoard(board)) return NextResponse.json({ error: 'Unknown board.' }, { status: 404 });
  // Sample tickets (lib/ticketSamples): a fixed stamp, and the real one in KV is never moved.
  if (board === 'tickets' && sampleMode()) return NextResponse.json({ since: sampleStore().boardSince } satisfies BoardOpened);
  if (!boardOpenedConfigured()) return NextResponse.json({ since: null, error: 'KV not configured.' });
  try {
    const body: BoardOpened = { since: newSince(await read(board)) };
    return NextResponse.json(body);
  } catch (err) {
    return NextResponse.json({ since: null, error: err instanceof Error ? err.message : String(err) });
  }
}

export async function POST(_req: Request, { params }: Ctx) {
  return respond(params.board, (b) => markBoardOpened(b));
}

export async function GET(_req: Request, { params }: Ctx) {
  return respond(params.board, (b) => readBoardOpened(b));
}
