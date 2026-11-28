import { NextResponse } from 'next/server';
import { listMeetings, meetingQueueConfigured, type Meeting } from '@/lib/meetingQueue';
import { leadQueueConfigured, listLeads } from '@/lib/leadQueue';
import { leadSummary, type CalendarLead } from '@/lib/calendarModel';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Everything the calendar draws, in one read (calendar upgrade, 2026-11-27): every meeting, and a
 * summary of every lead (lib/calendarModel.ts leadSummary), so a meeting shows the card's facts live,
 * dated To do tasks fill the Follow-ups row and Contacted leads with nothing booked fill Ready to
 * book. Writes stay where they were: /api/meetings for meetings, PATCH /api/leads for the lead.
 *
 * The same discipline as /api/meetings: a store that can't be read answers 200 with an `error`, so
 * the screen keeps what it has and shows a banner. Meetings without leads still draw.
 */
export async function GET() {
  if (!meetingQueueConfigured()) {
    return NextResponse.json({
      meetings: [],
      leads: [],
      error: 'Meeting store not configured. Set KV_REST_API_URL and KV_REST_API_TOKEN in jdd-ops/.env (the same pair the lead queue uses).',
    });
  }

  let meetings: Meeting[];
  try {
    meetings = await listMeetings();
  } catch (e) {
    console.error('[/api/calendar] meetings failed', e);
    return NextResponse.json({ meetings: [], leads: [], error: 'Could not read the meeting store.' });
  }

  let leads: CalendarLead[] = [];
  let error: string | undefined;
  if (leadQueueConfigured()) {
    try {
      leads = (await listLeads()).map(leadSummary);
    } catch (e) {
      console.error('[/api/calendar] leads failed', e);
      error = 'Could not read the lead queue.';
    }
  }

  return NextResponse.json({ meetings, leads, ...(error ? { error } : {}) });
}
