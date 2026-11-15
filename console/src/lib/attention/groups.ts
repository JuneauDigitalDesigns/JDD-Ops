import type { AttentionRow, AttentionSeverity } from './types';
import { attentionRank } from './run';

/**
 * Needs attention, grouped for display: one group per client, plus one "Agency" group for rows
 * that belong to no client. Tickets are not rows here: they keep their own richer shape (status,
 * site, age) and render as the list's first group, from the payload's `tickets`.
 *
 * Order, inside and between groups, is worst severity first. Between groups with the same worst
 * severity: Agency first, then the client with more rows, then by name. Client-safe and pure.
 */
export type AttentionGroupView =
  | { key: string; kind: 'agency'; rows: AttentionRow[] }
  | { key: string; kind: 'client'; slug: string; brandName: string; rows: AttentionRow[] };

export function groupAttention(rows: readonly AttentionRow[]): AttentionGroupView[] {
  const byKey = new Map<string, AttentionGroupView>();
  for (const r of rows) {
    if (r.group.kind === 'tickets') continue;
    const key = r.group.kind === 'agency' ? 'agency' : `client:${r.group.slug}`;
    let g = byKey.get(key);
    if (!g) {
      g =
        r.group.kind === 'agency'
          ? { key, kind: 'agency', rows: [] }
          : { key, kind: 'client', slug: r.group.slug, brandName: r.group.brandName, rows: [] };
      byKey.set(key, g);
    }
    g.rows.push(r);
  }
  const list = Array.from(byKey.values());
  for (const g of list) g.rows.sort((a, b) => attentionRank(a.severity) - attentionRank(b.severity));
  list.sort((a, b) => {
    const ra = attentionRank(a.rows[0].severity);
    const rb = attentionRank(b.rows[0].severity);
    if (ra !== rb) return ra - rb;
    if (a.kind !== b.kind) return a.kind === 'agency' ? -1 : 1;
    if (a.rows.length !== b.rows.length) return b.rows.length - a.rows.length;
    const na = a.kind === 'client' ? a.brandName : '';
    const nb = b.kind === 'client' ? b.brandName : '';
    return na.localeCompare(nb);
  });
  return list;
}

export function countSeverities(rows: readonly AttentionRow[]): Record<AttentionSeverity, number> {
  const c: Record<AttentionSeverity, number> = { red: 0, amber: 0, unknown: 0 };
  for (const r of rows) if (r.group.kind !== 'tickets') c[r.severity]++;
  return c;
}

/** Ticket rows shown in the strip before the "{n} more in Tickets" link (H2). */
export const TICKET_ROWS_IN_STRIP = 3;
