import { NextResponse } from 'next/server';
import {
  LeadStageError,
  createLead,
  deleteLead,
  getLead,
  leadExists,
  leadQueueConfigured,
  listLeads,
  moveDueClientCards,
  patchLead,
  type QueuedLead,
} from '@/lib/leadQueue';
import { isCardEvent, routeActivity } from '@/lib/leadActivity';
import { stageMoveError, type MovableStage } from '@/lib/leadStages';
import { listClientContexts } from '@/lib/clients';
import { slugify } from '@/lib/slugify';
import { isCompleteUsPhone } from '@/lib/phoneInput';
import { readOpsConfig } from '@/lib/opsConfig';
import { parseSalesFields, type SalesBody } from '@/lib/leadSalesInput';
import { parseNoteInput, withSanitizedNotes } from '@/lib/notesSanitize';
import { NEW_LEAD_NAME } from '@/lib/leadFacts';
import { purgeLeadFiles, sweepOrphanLeadFiles } from '@/lib/leadFiles';
import { appendAudit } from '@/lib/audit';

/**
 * The lead-files orphan sweep (lib/leadFiles.ts) runs as the board loads, at most once an hour,
 * never holding up the answer: a folder whose lead is gone (deleted elsewhere) goes.
 */
let lastFilesSweep = 0;
const FILES_SWEEP_MS = 60 * 60 * 1000;
function sweepLeadFilesSoon(): void {
  if (Date.now() - lastFilesSweep < FILES_SWEEP_MS) return;
  lastFilesSweep = Date.now();
  void sweepOrphanLeadFiles(leadExists)
    .then((swept) => {
      for (const leadId of swept) {
        appendAudit({ slug: 'leads', action: 'lead.files.purge', ok: true, summary: 'Files of a deleted lead removed', detail: { leadId, reason: 'orphan' } });
      }
    })
    .catch((e) => console.error('[/api/leads] lead files sweep failed', e instanceof Error ? e.message : 'unknown'));
}

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function notConfigured() {
  return NextResponse.json(
    {
      leads: [],
      error:
        'Lead queue not configured — set KV_REST_API_URL and KV_REST_API_TOKEN in console/.env.local (the same pair the intake queue uses).',
    },
    { status: 200 },
  );
}

export async function GET() {
  if (!leadQueueConfigured()) return notConfigured();

  let leads: QueuedLead[];
  try {
    leads = await listLeads();
  } catch (e) {
    console.error('[/api/leads] list failed', e);
    return NextResponse.json({ leads: [], error: 'Could not read the lead queue.' }, { status: 200 });
  }

  // New clients converted more than 24 hours ago move to Client Lead Cards, here, as the board
  // loads (Xander, 2026-11-15): no scheduled job. `moved` names them for the board's note.
  let moved: QueuedLead[] = [];
  try {
    ({ leads, moved } = await moveDueClientCards(leads));
  } catch (e) {
    console.error('[/api/leads] client cards move failed', e);
  }
  sweepLeadFilesSoon();

  return NextResponse.json({
    // Notes are formatted HTML: sanitized again on the way out, so the card never gets what the
    // allowlist doesn't hold (a note written before the sanitizer, or by another writer).
    leads: leads.map(withSanitizedNotes),
    moved: moved.map((l) => l.businessName),
    signedUp: await signedUpOnTheirOwn(leads),
    siteUrl: readOpsConfig().siteUrl,
  });
}

/**
 * Leads whose business name matches a client folder: a client who signed up on the website
 * without a close. A hint for the card only (L24, decision 3 option A): it is a guess, so it
 * writes nothing and moves nothing. This replaced the automatic name match, which marked such
 * leads won and linked them to the folder by name alone.
 */
async function signedUpOnTheirOwn(leads: QueuedLead[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  let slugs: Set<string>;
  try {
    slugs = new Set(
      (await listClientContexts({ includeFixtures: false })).flatMap((c) => [c.slug, ...c.sites.map((s) => s.slug)]),
    );
  } catch {
    return out;
  }
  for (const lead of leads) {
    if (lead.stage === 'client' || lead.stage === 'lost') continue;
    const slug = lead.businessName?.trim() ? slugify(lead.businessName) : '';
    if (slug && slugs.has(slug)) out[lead.id] = slug;
  }
  return out;
}

/**
 * Create a lead by hand.
 *
 * The two producers in the agency site cover everyone who reaches you through the funnel; this
 * covers everyone who doesn't — a referral, a text, someone who called your own phone. It takes
 * no body on purpose: the card is born as a placeholder and gets filled in through the modal's
 * click-to-edit fields, which already diff every change into the activity trail. One click to
 * exist, then type.
 *
 * The shape matches enqueueLead's output on the site side exactly, including the convention that
 * absent optional fields are omitted rather than written as null. `name` and `phone` start empty
 * because the type requires them; the call-ingest path already writes phone: '' when Retell has
 * no caller ID, so an empty required string is precedent, not a new idea.
 */
export async function POST() {
  if (!leadQueueConfigured()) {
    return NextResponse.json({ error: 'Lead queue not configured.' }, { status: 503 });
  }

  const now = Date.now();
  const lead: QueuedLead = {
    id: crypto.randomUUID(),
    receivedAt: now,
    source: 'manual',
    stage: 'new',
    name: '',
    businessName: NEW_LEAD_NAME,
    phone: '',
    planInterest: null,
    activity: [{ at: now, kind: 'created', text: 'Added by hand' }],
  };

  try {
    await createLead(lead);
    return NextResponse.json({ lead });
  } catch (e) {
    console.error('[/api/leads] create failed', e);
    return NextResponse.json({ error: 'Could not create that lead.' }, { status: 500 });
  }
}

interface PatchBody extends SalesBody {
  id?: string;
  stage?: string;
  order?: number;
  notes?: string;
  lostReason?: string;
  name?: string;
  businessName?: string;
  phone?: string;
  email?: string | null;
  trade?: string | null;
  planInterest?: string | null;
  /**
   * A notes save from the call script's autosave. One trail entry per debounce tick would bury
   * everything else in Activity, so a silent save writes "Notes updated" at most once every ten
   * minutes (lib/leadActivity.ts). A request flag only: never stored, never reaches patchLead.
   */
  silent?: boolean;
  /** A card action that changes nothing stored, for the trail: lib/leadActivity.ts CARD_EVENTS. */
  event?: string;
}

export async function PATCH(req: Request) {
  if (!leadQueueConfigured()) {
    return NextResponse.json({ error: 'Lead queue not configured.' }, { status: 503 });
  }

  let body: PatchBody;
  try {
    body = (await req.json()) as PatchBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  if (!body?.id || typeof body.id !== 'string') {
    return NextResponse.json({ error: 'id is required.' }, { status: 400 });
  }
  if (body.order !== undefined && !Number.isFinite(body.order)) {
    return NextResponse.json({ error: 'order must be a finite number.' }, { status: 400 });
  }
  // Formatted notes (2026-11-16): sanitized here before saving. A blank never overwrites a stored note.
  const note = parseNoteInput(body.notes, body.id);
  if (!note.ok) return NextResponse.json({ error: note.error }, { status: 400 });
  if (body.lostReason !== undefined && typeof body.lostReason !== 'string') {
    return NextResponse.json({ error: 'lostReason must be a string.' }, { status: 400 });
  }
  for (const f of ['name', 'businessName', 'phone'] as const) {
    if (body[f] !== undefined && (typeof body[f] !== 'string' || !(body[f] as string).trim())) {
      return NextResponse.json({ error: `${f} must be a non-empty string.` }, { status: 400 });
    }
  }
  // A lead's phone is a complete US number (2026-11-15: a half-typed "(407" was saved).
  if (body.phone !== undefined && !isCompleteUsPhone(body.phone)) {
    return NextResponse.json({ error: 'phone must be a complete US number.' }, { status: 400 });
  }
  for (const f of ['email', 'trade'] as const) {
    if (body[f] !== undefined && body[f] !== null && typeof body[f] !== 'string') {
      return NextResponse.json({ error: `${f} must be a string or null.` }, { status: 400 });
    }
  }

  // Read current state to generate diffs for contact-field edits.
  const existing = await getLead(body.id);
  if (!existing) return NextResponse.json({ error: 'Lead not found.' }, { status: 404 });

  // Only the close wizard makes a New client, and a New client never moves (lib/leadStages.ts).
  // patchLead enforces the same rule for every other writer; this answers it before any work.
  const stage = body.stage as MovableStage | undefined;
  if (stage !== undefined && stage !== existing.stage) {
    const refused = stageMoveError(existing, stage);
    if (refused) return NextResponse.json({ error: refused }, { status: 409 });
  }

  // A card action that changes nothing stored is still in the trail (lib/leadActivity.ts).
  if (body.event !== undefined && !isCardEvent(body.event)) {
    return NextResponse.json({ error: 'event is not a card event.' }, { status: 400 });
  }

  // The trail (Xander, 2026-11-18: every card write is recorded). The contact fields, plan, lost
  // reason, stage, notes and card events: lib/leadActivity.ts. The sales fields (website, towns,
  // trades, reviews, photos, the scan tick, services, scanned items, colors, Google numbers, social
  // pages): lib/leadSalesInput.ts. A pure reorder on the board stays silent.
  const activities = routeActivity(body as Record<string, unknown>, existing, { notes: note.notes, stage });
  const sales = parseSalesFields(body, existing);
  if (!sales.ok) return NextResponse.json({ error: sales.error }, { status: 400 });
  activities.push(...sales.activity);

  try {
    const updated = await patchLead(body.id, {
      // A reorder within a column sends its own stage back; only a real change is a move.
      stage: stage !== undefined && stage !== existing.stage ? stage : undefined,
      order: body.order,
      notes: note.notes,
      lostReason: body.lostReason,
      name: body.name,
      businessName: body.businessName,
      phone: body.phone,
      email: body.email,
      trade: body.trade,
      planInterest: body.planInterest as 'website' | 'starter' | 'growth' | 'enterprise' | null | undefined,
      ...sales.patch,
      activity: activities.length > 0 ? activities : undefined,
    });
    if (!updated) return NextResponse.json({ error: 'Lead not found.' }, { status: 404 });
    return NextResponse.json({ lead: withSanitizedNotes(updated) });
  } catch (e) {
    if (e instanceof LeadStageError) return NextResponse.json({ error: e.message }, { status: 409 });
    console.error('[/api/leads] patch failed', e);
    return NextResponse.json({ error: 'Could not save that change.' }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  if (!leadQueueConfigured()) {
    return NextResponse.json({ error: 'Lead queue not configured.' }, { status: 503 });
  }

  let body: { id?: string };
  try {
    body = (await req.json()) as { id?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  if (!body?.id || typeof body.id !== 'string') {
    return NextResponse.json({ error: 'id is required.' }, { status: 400 });
  }

  try {
    const found = await deleteLead(body.id);
    if (!found) return NextResponse.json({ error: 'Lead not found.' }, { status: 404 });
    // Its files go with it (lib/leadFiles.ts): they're kept on this machine only, under its id.
    const purged = purgeLeadFiles(body.id);
    if (purged > 0) {
      appendAudit({ slug: 'leads', action: 'lead.files.purge', ok: true, summary: 'Files of a deleted lead removed', detail: { leadId: body.id, files: purged, reason: 'lead-deleted' } });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error('[/api/leads] delete failed', e);
    return NextResponse.json({ error: 'Could not delete that lead.' }, { status: 500 });
  }
}
