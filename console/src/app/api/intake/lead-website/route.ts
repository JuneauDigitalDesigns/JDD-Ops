import { NextResponse } from 'next/server';
import { isValidSlug } from '@/lib/export';
import { leadQueueConfigured, listLeads, patchLead } from '@/lib/leadQueue';
import { parseSalesFields } from '@/lib/leadSalesInput';
import { ACTIVITY_TEXT } from '@/lib/leadActivity';
import { leadForClient, writeBackWebsite } from '@/lib/intakeWebsite';

/**
 * The client's lead card, for the build intake's website field ("Their words", lib/intakeWebsite.ts).
 *
 * GET  ?slug=  → the lead this client was converted from: its id, business name and website, or
 *                `lead: null` when there is none (a client made before the close wizard, or no lead
 *                queue configured). Reads only.
 * POST { slug, websiteUrl } → save a website typed on the intake to the lead card, ONLY when the
 *                card has none. A card that already holds one is left as it is (409, with the card's
 *                value), so neither side ever overwrites the other. The value is validated exactly as
 *                the card validates it (parseSalesFields: an absolute, public http(s) address), and
 *                the write records a line in the lead's activity (ACTIVITY_TEXT.websiteFromIntake).
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

async function findLead(slug: string) {
  if (!leadQueueConfigured()) return null;
  return leadForClient(await listLeads(), slug);
}

export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get('slug') ?? '';
  if (!isValidSlug(slug)) return NextResponse.json({ error: 'Invalid slug.' }, { status: 400 });
  try {
    const lead = await findLead(slug);
    return NextResponse.json({
      lead: lead ? { id: lead.id, businessName: lead.businessName ?? null, websiteUrl: lead.websiteUrl ?? null } : null,
    });
  } catch (e) {
    console.error('[/api/intake/lead-website] read failed', e);
    return NextResponse.json({ lead: null, error: 'Could not read the lead card.' });
  }
}

export async function POST(req: Request) {
  let body: { slug?: unknown; websiteUrl?: unknown };
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }
  const slug = typeof body.slug === 'string' ? body.slug : '';
  if (!isValidSlug(slug)) return NextResponse.json({ error: 'Invalid slug.' }, { status: 400 });
  if (typeof body.websiteUrl !== 'string' || !body.websiteUrl.trim()) {
    return NextResponse.json({ error: 'websiteUrl is required.' }, { status: 400 });
  }

  const lead = await findLead(slug);
  if (!lead) return NextResponse.json({ error: 'This client has no lead card.' }, { status: 404 });
  // Never overwrite the card: it keeps the website it has.
  if (!writeBackWebsite(lead, body.websiteUrl)) {
    return NextResponse.json({ ok: false, kept: lead.websiteUrl ?? null }, { status: 409 });
  }

  const sales = parseSalesFields({ websiteUrl: body.websiteUrl }, lead);
  if (!sales.ok) return NextResponse.json({ error: sales.error }, { status: 400 });
  const url = sales.patch.websiteUrl;
  if (!url) return NextResponse.json({ error: 'websiteUrl is required.' }, { status: 400 });

  const updated = await patchLead(lead.id, { websiteUrl: url, activity: [{ kind: 'field', text: ACTIVITY_TEXT.websiteFromIntake(url) }] });
  if (!updated) return NextResponse.json({ error: 'Lead not found.' }, { status: 404 });
  return NextResponse.json({ ok: true, websiteUrl: url });
}
