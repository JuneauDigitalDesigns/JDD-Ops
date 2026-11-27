import 'server-only';
import { isOrderPaid, type OperatorOrder } from '@jdd/schema';
import { planOfOrder } from '@/lib/closeOrderForm';
import { getLead, markLeadClient, type QueuedLead } from './leadQueue';
import { clientRecordsConfigured, ensureClientRecord } from './clientRecord';
import { carryLeadIntoClient } from './leadCarryoverIo';
import { resolveRepoRoot, seedClientFolder } from './export';
import { agencyOrders } from './salesOrders';
import { appendAudit } from './audit';
import { findMockupHolding, mockupPaths, readSiteFile, writeSiteFile } from './mockupStore';
import { awaitingPaymentOf } from './mockups';

export interface ConvertStepResult {
  id: 'folder' | 'lead' | 'recorded';
  ok: boolean;
  detail: string;
}

/**
 * Turn a paid operator order into a console client: `clients/<slug>/site.ts` from the vertical
 * preset, the lead ↔ client record link, and the agency told it's done.
 *
 * Runs from the wizard's Setup step, and from the Leads page for any order a client paid later
 * from their link. Safe to run twice:
 *
 *   - the folder already existing under THIS order's slug counts as success. The slug was locked
 *     at order time and claimed against every other order, so a folder with that name is this
 *     client's — most likely the intake import got there first (design §3 edge case);
 *   - a lead already converted to this slug is left alone;
 *   - the agency keeps its first `convertedAt`.
 */
export async function convertPaidOrder(
  order: OperatorOrder,
  opts: { fromPromote?: boolean } = {},
): Promise<{ ok: boolean; steps: ConvertStepResult[]; heldBy?: string }> {
  const steps: ConvertStepResult[] = [];
  if (!isOrderPaid(order.status)) {
    return { ok: false, steps: [{ id: 'folder', ok: false, detail: 'The order isn’t paid yet.' }] };
  }
  const slug = order.siteSlug;
  const name = order.client.dba || order.client.legalName;

  // Site builds (2026-11-27): a lead whose site a trade mockup still holds becomes a client through
  // that mockup's Promote step, which creates the folder from the mockup. Converting it here would
  // seed a preset folder under the same Site ID and leave the built site behind, so the sweep
  // leaves it alone and the board shows it as ready to promote (D10).
  if (!opts.fromPromote) {
    const held = await findMockupHolding(resolveRepoRoot(), order.leadId).catch(() => null);
    if (held) return { ok: false, heldBy: held.slug, steps: [{ id: 'folder', ok: false, detail: `Ready to promote from the ${held.label} mockup.` }] };
  }

  try {
    // A legacy web-only order (Starter + declined) becomes the website plan (D14); a website order
    // carries no mode. Every other plan carries the order's, which this call used to drop.
    const plan = planOfOrder(order) ?? order.plan;
    seedClientFolder({
      repoRoot: resolveRepoRoot(),
      slug,
      name,
      plan,
      receptionistMode: plan === 'website' ? undefined : order.receptionistMode,
      vertical: order.vertical,
    });
    steps.push({ id: 'folder', ok: true, detail: `Site ID ${slug}` });
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'EXISTS') {
      // A client promoted before payment (site builds, Promote unpaid) is complete now: its flag
      // comes off, which lets onboard.js run and clears the client board's Awaiting payment chip.
      await clearAwaitingPayment(slug, order.id);
      steps.push({ id: 'folder', ok: true, detail: `Site ID ${slug}` });
    } else {
      const message = e instanceof Error ? e.message : 'Could not create the client folder.';
      steps.push({ id: 'folder', ok: false, detail: message });
      audit(order, false, `Convert failed creating clients/${slug}`);
      return { ok: false, steps };
    }
  }

  const lead = await getLead(order.leadId);
  if (!lead) {
    steps.push({ id: 'lead', ok: false, detail: 'The lead no longer exists.' });
  } else if (lead.convertedSlug === slug) {
    // A rerun: the lead's facts fill anything still empty (a first run that stopped part way).
    await carryLeadSafely(lead, slug);
    steps.push({ id: 'lead', ok: true, detail: 'Moved to Clients' });
  } else {
    const updated = await linkLeadToClient(lead, slug, order.client.email);
    steps.push({ id: 'lead', ok: Boolean(updated), detail: updated ? 'Moved to Clients' : 'Could not update the lead.' });
  }

  const recorded = await agencyOrders(`/${encodeURIComponent(order.id)}/mark-converted`, { method: 'POST', body: {} });
  steps.push({
    id: 'recorded',
    ok: recorded.status < 300,
    detail: recorded.status < 300 ? 'Recorded' : String(recorded.body.error ?? 'Could not record the conversion.'),
  });

  const ok = steps.every((s) => s.ok);
  audit(order, ok, ok ? `Converted to client ${slug}` : `Convert of ${slug} incomplete`);
  return { ok, steps };
}

/**
 * The lead's half of the conversion, and the only way a lead becomes a New client (Xander,
 * 2026-11-15: one funnel, through the close wizard; the simple convert and the name match are
 * gone). Private to the paid close above, which has already refused an unpaid order.
 *
 * Carryover first: the lead's real facts, photos and ticked reviews fill whatever the new
 * clients/<slug>/site.ts has no value for (lib/leadCarryoverIo.ts); it never blocks the conversion.
 * Then the link both ways (`clientRecordId` on the lead, `leadId` on the record, created
 * idempotently, and only when there is an email to key it on), and the lead becomes a New client
 * with the moment stamped.
 */
async function linkLeadToClient(lead: QueuedLead, slug: string, email: string | undefined): Promise<QueuedLead | null> {
  await carryLeadSafely(lead, slug);
  const address = (email ?? lead.email ?? '').trim();
  let clientRecordId: string | undefined;
  if (address && clientRecordsConfigured()) {
    // `stage` here is the client record's own lifecycle field, not a lead stage.
    const record = await ensureClientRecord({ email: address, slug, leadId: lead.id, stage: 'won' });
    clientRecordId = record.id;
  }
  return markLeadClient(lead.id, {
    convertedSlug: slug,
    clientRecordId,
    activity: {
      kind: 'converted',
      text: `Converted to client — ${slug}${clientRecordId ? '' : ' (no email on file, record deferred)'}`,
    },
  });
}

/** Remove `_meta.awaitingPayment` from clients/<slug>/site.ts when it is this order's. */
async function clearAwaitingPayment(slug: string, orderId: string): Promise<void> {
  try {
    const file = mockupPaths(resolveRepoRoot(), slug).siteFile;
    const read = await readSiteFile(file);
    const flag = read ? awaitingPaymentOf(read.site) : null;
    if (!read || !flag || flag.orderId !== orderId) return;
    const meta = { ...(read.site._meta ?? {}) } as Record<string, unknown>;
    delete meta.awaitingPayment;
    writeSiteFile(file, read, { ...read.site, _meta: meta } as typeof read.site);
  } catch (e) {
    console.error('[closeConvert] could not clear awaitingPayment', e);
  }
}

/** Carryover never blocks a conversion: a failure is logged and the conversion goes on. */
async function carryLeadSafely(lead: QueuedLead, slug: string): Promise<void> {
  try {
    await carryLeadIntoClient(resolveRepoRoot(), slug, lead);
  } catch (e) {
    console.error('[closeConvert] carryover failed', e);
  }
}

function audit(order: OperatorOrder, ok: boolean, summary: string) {
  appendAudit({
    slug: order.siteSlug,
    action: 'close.convert',
    ok,
    summary,
    detail: { orderId: order.id, plan: order.plan },
  });
}
