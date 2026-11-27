import 'server-only';
/**
 * Site builds, server side: the six tiles with each held lead's close, starting a build from a
 * lead, and clearing a mockup. The files are lib/mockupStore.ts's, the mockup repo lib/mockupGit.ts's.
 */
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isOrderPaid, zOperatorOrder, type OperatorOrder } from '@jdd/schema';
import { agencyOrders } from '@/lib/salesOrders';
import { convertPaidOrder } from '@/lib/closeConvert';
import { planOfOrder } from '@/lib/closeOrderForm';
import { readCompositionManifest } from '@/lib/composition-manifest';
import { loadProvisionedFields } from '@/lib/provisionedFields';
import { resolveRepoRoot } from '@/lib/export';
import { getLead, patchLead, type QueuedLead } from '@/lib/leadQueue';
import { readOrderByLead } from '@/lib/salesOrders';
import { stageLeadPhotos } from '@/lib/leadPhotos';
import { leadFacts } from '@/lib/leadFacts';
import { chipsFor } from '@/lib/leadTrades';
import { appendAudit } from '@/lib/audit';
import { BOARD } from '@/lib/lead-board-copy';
import { listMockupTiles, readDefaultInfo, readExportSession, startSiteBuild, readSiteFile, mockupPaths, promoteFiles, type StartResult } from '@/lib/mockupStore';
import { resetMockup, saveDefaultWithRepo, type ResetResult } from '@/lib/mockupGit';
import { mockupSlugFor, previewOf, tradeLabel, verticalOfMockupSlug, MOCKUP_VERTICALS } from '@/lib/mockups';
import type { LeadTradeVertical } from '@/lib/leadTypes';

import type { HolderClose, SiteBuildTileView } from '@/lib/siteBuildView';
export type { HolderClose };

export function closeStateOf(order: OperatorOrder | null): HolderClose {
  if (!order || order.status === 'cancelled' || order.status === 'expired') return 'none';
  if (isOrderPaid(order.status)) return 'paid';
  if (order.status === 'awaiting-payment') return 'awaiting-payment';
  return 'started';
}

export async function siteBuildTiles(): Promise<SiteBuildTileView[]> {
  const tiles = await listMockupTiles(resolveRepoRoot());
  return Promise.all(
    tiles.map(async (t) => ({
      ...t,
      close: t.holder ? closeStateOf(await readOrderByLead(t.holder.leadId).catch(() => null)) : 'none',
    })),
  );
}

export function isTradeVertical(v: unknown): v is LeadTradeVertical {
  return typeof v === 'string' && (MOCKUP_VERTICALS as readonly string[]).includes(v);
}

/** Waiting on payment: the mockup can't be cleared until the order is paid, promoted or cancelled. */
export async function clearBlockedBy(slug: string): Promise<HolderClose | null> {
  const read = await readSiteFile(mockupPaths(resolveRepoRoot(), slug).siteFile);
  const holder = read ? previewOf(read.site) : null;
  if (!holder) return null;
  const close = closeStateOf(await readOrderByLead(holder.leadId).catch(() => null));
  return close === 'awaiting-payment' ? close : null;
}

/**
 * Clear a mockup: its default back on disk and on its live link, and the lead it held let go.
 * Refused while that lead's order is waiting on payment.
 */
export async function clearMockup(slug: string, why: 'clear' | 'promote' | 'restart'): Promise<ResetResult & { blocked?: HolderClose }> {
  const root = resolveRepoRoot();
  const read = await readSiteFile(mockupPaths(root, slug).siteFile);
  const holder = read ? previewOf(read.site) : null;
  if (why !== 'promote') {
    const blocked = await clearBlockedBy(slug);
    if (blocked) return { ok: false, detail: 'Waiting on payment.', blocked };
  }
  const out = await resetMockup(root, slug);
  if (holder && (out.ok || why !== 'restart')) {
    await patchLead(holder.leadId, { siteBuild: null }).catch(() => null);
  }
  appendAudit({ slug, action: 'mockup.clear', ok: out.ok, summary: out.ok ? `Mockup back to its default (${why})` : `Mockup clear incomplete (${why})`, detail: { why, pushed: out.ok ? out.pushed : false } });
  return out;
}

/**
 * Fill the trade's mockup from a lead. A mockup at rest with no saved default has one saved first
 * (its site.ts, draft and repo commit), so the reset after this lead puts back what was there.
 */
export async function startBuildForLead(lead: QueuedLead, vertical: LeadTradeVertical): Promise<StartResult> {
  const root = resolveRepoRoot();
  const slug = mockupSlugFor(vertical);
  const read = await readSiteFile(mockupPaths(root, slug).siteFile);
  if (read && !previewOf(read.site) && !readDefaultInfo(root, slug)) await saveDefaultWithRepo(root, slug);

  const result = await startSiteBuild({
    repoRoot: root,
    slug,
    lead,
    stagePhotos: async (l) => {
      const photos = leadFacts(l).photos;
      return photos.length ? (await stageLeadPhotos(photos)).refs : [];
    },
  });
  if (result.kind === 'started') {
    const trade = tradeLabel(vertical);
    const hasVerticalChip = chipsFor(lead).some((t) => t.kind === 'vertical');
    await patchLead(lead.id, {
      siteBuild: { mockup: slug, vertical, startedAt: result.preview.startedAt },
      // The trade picked on the drop becomes the card's chip when it had none (D6).
      ...(hasVerticalChip ? {} : { trades: [...(lead.trades ?? []), { kind: 'vertical' as const, id: vertical }] }),
      activity: { kind: 'site-build', text: BOARD.siteBuildStarted(trade) },
    });
    appendAudit({ slug, action: 'mockup.start', ok: true, summary: `Site build started for lead ${lead.id}`, detail: { leadId: lead.id, filled: result.filled.length } });
  }
  return result;
}

export { getLead, verticalOfMockupSlug };

// ── Promote ─────────────────────────────────────────────────────────────────

export interface PromoteOutcome {
  ok: boolean;
  slug?: string;
  /** The site paths the order replaced (P10's toast). */
  changed?: string[];
  trade?: string;
  /** The close's own conversion steps (paid only). */
  steps?: { id: string; ok: boolean; detail: string }[];
  reset?: { ok: boolean; detail: string };
  error?: string;
  status?: number;
}

/** The mockup repo's export as a draft, when it is this build's (a Deploy deletes the draft). */
async function draftFromExport(root: string, slug: string, session: string, vertical: string): Promise<Record<string, unknown> | null> {
  if (readExportSession(root, slug) !== session) return null;
  const repoDir = mockupPaths(root, slug).repoDir;
  const manifest = readCompositionManifest(repoDir);
  const file = resolve(repoDir, 'src', 'data', 'site.ts');
  if (!manifest || !existsSync(file)) return null;
  const pf = await loadProvisionedFields();
  const src = readFileSync(file, 'utf8');
  const content = pf.hasConsoleMarker(src) ? pf.extractContentObject(src) : null;
  if (!content) return null;
  return { vertical, imported: content, generated: null, edits: {}, selections: {}, skins: {}, order: [], siteComposition: manifest, intakeStage: 'business' };
}

/**
 * Promote (Site Build and Promote, approved 2026-11-27): the mockup's build becomes the client the
 * order is for, under the order's Site ID. Paid: the close's own conversion then runs (the lead
 * becomes a New client, the client record, the agency told). Unpaid (P8): the client is created
 * flagged Awaiting payment and the conversion waits for the payment (lib/closeConvert.ts). Either
 * way the mockup is put back to its default and its live link redeployed.
 */
export async function promoteMockup(input: { slug: string; session: string; unpaid: boolean }): Promise<PromoteOutcome> {
  const root = resolveRepoRoot();
  const vertical = verticalOfMockupSlug(input.slug);
  if (!vertical) return { ok: false, status: 400, error: 'Not a trade mockup.' };
  const read = await readSiteFile(mockupPaths(root, input.slug).siteFile);
  const holder = read ? previewOf(read.site) : null;
  if (!holder) return { ok: false, status: 409, error: 'The mockup holds no lead.' };
  if (holder.session !== input.session) return { ok: false, status: 409, error: 'This mockup was started again elsewhere. Reload to see it.' };

  const stored = await readOrderByLead(holder.leadId).catch(() => null);
  if (!stored) return { ok: false, status: 409, error: 'Onboard has not saved an order for this lead.' };
  // The agency's copy, not the browser's or the cache's: only what was really paid converts.
  const got = await agencyOrders(`/${encodeURIComponent(stored.id)}`);
  const parsed = zOperatorOrder.safeParse(got.body.order);
  if (got.status >= 300 || !parsed.success) return { ok: false, status: 502, error: String(got.body.error ?? 'Could not read the order.') };
  const order = parsed.data;
  if (input.unpaid ? order.status !== 'awaiting-payment' : !isOrderPaid(order.status)) {
    return { ok: false, status: 409, error: input.unpaid ? 'The order is not waiting on payment.' : 'The order isn’t paid yet.' };
  }

  const plan = planOfOrder(order) ?? order.plan;
  const files = await promoteFiles({
    repoRoot: root,
    mockupSlug: input.slug,
    newSlug: order.siteSlug,
    session: input.session,
    stageDir: resolve(process.cwd(), '.uploads'),
    fallbackDraft: await draftFromExport(root, input.slug, input.session, vertical).catch(() => null),
    promote: {
      leadId: holder.leadId,
      mockup: input.slug,
      orderId: order.id,
      plan,
      receptionistMode: plan === 'website' ? undefined : order.receptionistMode,
      details: {
        name: order.client.dba || order.client.legalName,
        address: order.client.address ?? '',
        phone: order.client.phone ?? '',
        email: order.client.email ?? '',
      },
      unpaid: input.unpaid,
      now: new Date(),
    },
  });

  let steps: PromoteOutcome['steps'];
  if (!input.unpaid) {
    steps = (await convertPaidOrder(order, { fromPromote: true })).steps;
  }
  await patchLead(holder.leadId, {
    promotedSlug: order.siteSlug,
    siteBuild: null,
    ...(input.unpaid ? { activity: { kind: 'site-build', text: BOARD.promotedAwaitingPayment(order.siteSlug) } } : {}),
  }).catch(() => null);
  const reset = await clearMockup(input.slug, 'promote');
  appendAudit({
    slug: order.siteSlug,
    action: 'mockup.promote',
    ok: reset.ok && (!steps || steps.every((s) => s.ok)),
    summary: `Promoted from ${input.slug}${input.unpaid ? ', awaiting payment' : ''}`,
    detail: { mockup: input.slug, orderId: order.id, unpaid: input.unpaid, restaged: files.restaged },
  });
  return { ok: true, slug: order.siteSlug, changed: files.changed, trade: tradeLabel(vertical), steps, reset: { ok: reset.ok, detail: reset.detail } };
}
