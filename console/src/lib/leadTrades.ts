/**
 * A lead's trade chips, the template it maps to, and the template's label. (The instant preview that
 * used to hold these was removed on 2026-11-27; the trade mockups replaced it.)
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

/** The template a lead with no trade chip falls back to. */
export const DEFAULT_PREVIEW_VERTICAL: LeadTradeVertical = 'hvac';

/** The template a lead maps to: the first trade chip that has one, else HVAC (Q3). */
export function previewVertical(lead: Pick<QueuedLead, 'trades' | 'trade'>): LeadTradeVertical {
  for (const t of chipsFor(lead)) {
    if (t?.kind === 'vertical' && (LEAD_TRADE_VERTICALS as readonly string[]).includes(t.id)) return t.id;
  }
  return DEFAULT_PREVIEW_VERTICAL;
}

/** The label a vertical goes by ("HVAC", "Lawn Care"). */
export function verticalLabel(id: string): string {
  return VERTICALS.find((v) => v.id === id)?.label ?? id;
}
