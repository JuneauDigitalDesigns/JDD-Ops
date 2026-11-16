import { NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import { withSanitizedNotes } from '@/lib/notesSanitize';
import { getAnthropicKey } from '@/lib/anthropic';
import { getLead, leadQueueConfigured, patchLead } from '@/lib/leadQueue';
import { claudeExtractor, runLeadScan, scanRefusal, ScanError, SCAN_ERROR_STATUS } from '@/lib/leadScan';
import { SALES_ACTIVITY, SCAN_ERROR_TEXT } from '@/lib/leadSalesCopy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * POST { id }: run the permitted website scan on one lead (sales tool, 2026-11-14) and store what
 * it found on the lead: the facts with their pages, and the photos that passed every check.
 *
 * Refused (403) unless the lead records the owner's permission, and checked BEFORE the API key is
 * read or anything is fetched. robots.txt is respected page by page (lib/leadScan.ts). One model
 * call per scan; nothing here runs on its own.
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

  const refusal = scanRefusal(lead);
  if (refusal) return NextResponse.json({ error: SCAN_ERROR_TEXT[refusal], code: refusal }, { status: SCAN_ERROR_STATUS[refusal] });

  let key: string;
  try {
    key = getAnthropicKey();
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : 'No API key.' }, { status: 500 });
  }

  try {
    const { scan, photos, photosRejected } = await runLeadScan(lead, { fetch, extract: claudeExtractor(new Anthropic({ apiKey: key })) });
    const factCount = Object.keys(scan.facts).length + scan.serviceTowns.length + scan.services.length;
    const updated = await patchLead(lead.id, {
      scan,
      photos,
      photosRejected,
      activity: { kind: 'scan', text: SALES_ACTIVITY.scanned(factCount, photos.length) },
    });
    if (!updated) return NextResponse.json({ error: 'Lead not found.' }, { status: 404 });
    return NextResponse.json({ lead: withSanitizedNotes(updated) });
  } catch (e) {
    if (e instanceof ScanError) {
      return NextResponse.json({ error: SCAN_ERROR_TEXT[e.code], code: e.code }, { status: SCAN_ERROR_STATUS[e.code] });
    }
    console.error('[/api/leads/scan] failed', e);
    return NextResponse.json({ error: SCAN_ERROR_TEXT.FETCH, code: 'FETCH' }, { status: 502 });
  }
}
