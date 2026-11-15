import type { AttentionRow } from './types';

/**
 * Needs attention rows for client calls missing from their call log (the agency's missed-call
 * reconcile, juneau-digital-designs `app/lib/client-call-reconcile.ts`).
 *
 * An alert means a call that should have a row was replayed once through the client's own Make
 * scenario, and its row still wasn't there on a later check. The likeliest cause is the client's
 * post-call scenario being off: Make deactivates one after repeated errors.
 *
 * Wording approved word for word by Xander on 2026-11-15 (A1 to A6). Don't reword without sign-off.
 * A6 is the source name "client call logs" in sources/callReconcile.ts ("Couldn't check client call logs").
 *   A1 "1 call missing from the call log"
 *   A2 "{n} calls missing from the call log"
 *   (changed by Xander the same day: the list already groups rows under the client's name)
 *   A3 "Replayed once and still not logged. Their post-call scenario may be off."
 *   A4 "Open {Client}" (the row's link label, rendered by the list)
 *   A5 " ({Site label})", enterprise only, appended to the heading
 *
 * Pure, so the console suite can test it: the KV read is sources/callReconcile.ts.
 */

/** The record the agency writes at `jdd:callrecon:v1:alert:{acctScope}:{siteSlug}`. */
export interface CallReconcileAlert {
  v: 1;
  acctScope: string;
  siteSlug: string;
  label: string;
  siteColumn: string | null;
  missing: Array<{ callId: string; startMs: number; replayedAt: number }>;
  firstSeenAt: number;
  updatedAt: number;
}

/** The slice of a console client this needs: its folder slug, brand, and sites. */
export interface ClientForAttention {
  slug: string;
  brandName: string;
  isEnterprise: boolean;
  sites: Array<{ slug: string; brandName: string }>;
}

export const CALL_RECONCILE_DETAIL = 'Replayed once and still not logged. Their post-call scenario may be off.';

export function callReconcileTitle(n: number, siteLabel: string | null): string {
  const head = n === 1 ? '1 call missing from the call log' : `${n} calls missing from the call log`;
  return siteLabel ? `${head} (${siteLabel})` : head;
}

/**
 * One row per site with an open alert, grouped under its client.
 *
 * The client's name comes from the console (so the row sits under the same heading as that
 * client's sweep findings), falling back to the alert's own label for a site whose folder isn't
 * on this machine: a missing call is never dropped for want of a folder.
 */
export function callReconcileRows(alerts: Array<CallReconcileAlert | null>, clients: ClientForAttention[]): AttentionRow[] {
  const rows: AttentionRow[] = [];
  for (const a of alerts) {
    if (!a || !Array.isArray(a.missing) || a.missing.length === 0) continue;
    const client =
      clients.find((c) => !c.isEnterprise && c.slug === a.siteSlug) ??
      clients.find((c) => c.isEnterprise && c.sites.some((s) => s.slug === a.siteSlug)) ??
      null;
    const slug = client?.slug ?? a.siteSlug.replace(/-\d+$/, '');
    const brandName = client?.brandName || a.label || a.siteSlug;
    const enterprise = client ? client.isEnterprise : Boolean(a.siteColumn);
    const siteLabel = enterprise ? client?.sites.find((s) => s.slug === a.siteSlug)?.brandName || a.label || a.siteSlug : null;
    rows.push({
      id: `callrecon:${a.acctScope}:${a.siteSlug}`,
      group: { kind: 'client', slug, brandName },
      severity: 'red',
      area: 'voice',
      title: callReconcileTitle(a.missing.length, siteLabel),
      detail: CALL_RECONCILE_DETAIL,
      href: `/c/${encodeURIComponent(slug)}/manage/overview${enterprise ? `?site=${encodeURIComponent(a.siteSlug)}` : ''}`,
    });
  }
  return rows.sort((x, y) => x.group.kind === 'client' && y.group.kind === 'client' ? x.group.brandName.localeCompare(y.group.brandName) || x.title.localeCompare(y.title) : 0);
}
