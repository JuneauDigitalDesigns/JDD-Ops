/**
 * A lead's trade chips (moved out of the instant preview's module on 2026-11-27 so the Site builds code can
 * read them without importing the instant preview: nothing that saves imports the preview).
 * Client-safe.
 */
import { VERTICALS } from '@/lib/verticals';
import { LEAD_TRADE_VERTICALS, type LeadTrade, type LeadTradeVertical, type QueuedLead } from '@/lib/leadTypes';

const TRADE_VERTICALS = VERTICALS.filter((v) => (LEAD_TRADE_VERTICALS as readonly string[]).includes(v.id));

/**
 * The trade chips a lead shows: its own, or, for a lead from before chips, its free-text `trade`
 * read as one chip (a template's name or id, else a typed trade). Read only: nothing is saved until
 * the operator changes a chip. The Business tab and the preview both read chips through this, so a
 * lead whose old trade says "Plumbing" shows the Plumbing chip AND previews as plumbing.
 */
export function chipsFor(lead: Pick<QueuedLead, 'trades' | 'trade'>): LeadTrade[] {
  if (lead.trades) return lead.trades;
  const raw = (lead.trade ?? '').trim();
  if (!raw) return [];
  const v = TRADE_VERTICALS.find((c) => c.label.toLowerCase() === raw.toLowerCase() || c.id === raw.toLowerCase());
  return [v ? { kind: 'vertical', id: v.id as LeadTradeVertical } : { kind: 'custom', label: raw }];
}
