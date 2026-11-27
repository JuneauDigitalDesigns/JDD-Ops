/**
 * The client a ticket is about, joined on `siteSlug` for the Tickets page: name, plan, and where
 * the side card's links go. Client-safe type plus a pure builder over the roster.
 *
 * The plan is named from PLAN_LABELS, never from the id (the id `starter` is not shown as
 * "Starter" any more).
 */
import { PLAN_LABELS, vercelAppHost } from '@jdd/schema';
import type { ClientContext } from './types';

export interface TicketClient {
  siteSlug: string;
  /** The folder under clients/, which /c/{slug}/manage takes. */
  baseSlug: string;
  name: string;
  planLabel: string;
  /** Set on an enterprise site, so Manage opens that site. */
  site: string | null;
  liveUrl: string | null;
}

export type TicketClients = Record<string, TicketClient>;

function withScheme(v: string): string {
  return v.startsWith('http') ? v : `https://${v}`;
}

export function planLabelOf(plan: string): string {
  return (PLAN_LABELS as Record<string, { name: string } | undefined>)[plan]?.name ?? plan;
}

/** Every site of every client, keyed by site slug. */
export function ticketClientsFrom(contexts: readonly ClientContext[]): TicketClients {
  const out: TicketClients = {};
  for (const ctx of contexts) {
    const many = ctx.sites.length > 1;
    for (const s of ctx.sites) {
      out[s.slug] = {
        siteSlug: s.slug,
        baseSlug: ctx.slug,
        name: s.brandName || ctx.brandName,
        planLabel: planLabelOf(ctx.plan),
        site: many ? s.slug : null,
        // seo.canonical when it is filled in; otherwise the project's vercel.app host, which
        // Vercel keeps live for every deployed site.
        liveUrl: s.canonical ? withScheme(s.canonical) : `https://${vercelAppHost(s.slug)}.vercel.app`,
      };
    }
  }
  return out;
}

export function manageHref(c: Pick<TicketClient, 'baseSlug' | 'site'>): string {
  return `/c/${encodeURIComponent(c.baseSlug)}/manage/overview${c.site ? `?site=${encodeURIComponent(c.site)}` : ''}`;
}

/** The client's portal inbox on the agency site (the operator sees it signed in as the client). */
export function portalInboxHref(siteSlug: string): string {
  return `https://www.juneaudigitaldesigns.com/portal?site=${encodeURIComponent(siteSlug)}`;
}
