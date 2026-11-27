import 'server-only';
/**
 * Site builds, server side: the six tiles with each held lead's close, starting a build from a
 * lead, and clearing a mockup. The files are lib/mockupStore.ts's, the mockup repo lib/mockupGit.ts's.
 */
import { isOrderPaid, type OperatorOrder } from '@jdd/schema';
import { resolveRepoRoot } from '@/lib/export';
import { getLead, patchLead, type QueuedLead } from '@/lib/leadQueue';
import { readOrderByLead } from '@/lib/salesOrders';
import { stageLeadPhotos } from '@/lib/leadPhotos';
import { leadFacts } from '@/lib/leadFacts';
import { chipsFor } from '@/lib/leadTrades';
import { appendAudit } from '@/lib/audit';
import { BOARD } from '@/lib/lead-board-copy';
import { listMockupTiles, readDefaultInfo, startSiteBuild, readSiteFile, mockupPaths, type StartResult } from '@/lib/mockupStore';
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
