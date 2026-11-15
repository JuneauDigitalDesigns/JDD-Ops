import { NextResponse } from 'next/server';
import { severityRank, type Finding, type ReconcileResult, type Severity, type TicketStatus } from '@jdd/schema';
import { listClientContexts } from '@/lib/clients';
import { reconcileStoreConfigured, getReconcileResults } from '@/lib/reconcileStore';
import { clientRecordsConfigured, listClientRecords } from '@/lib/clientRecord';
import { ticketQueueConfigured, listTickets } from '@/lib/ticketStore';
import { needsAttention } from '@/lib/ticket-meta';
import type { SiteMoney } from '@/lib/reconcile';
import { loadStripeKey } from '@/lib/opsSecrets';
import { accountStoreConfigured, getAccount } from '@/lib/accountStore';
import { fixturesIncludedByDefault } from '@/lib/fixtures';
import { getFinanceOverview, type FinanceOverview } from '@/lib/financeOverview';
import Stripe from 'stripe';
import { ATTENTION_SOURCES } from '@/lib/attention/registry';
import { runAttentionSources } from '@/lib/attention/run';
import type { AttentionRow } from '@/lib/attention/types';

/**
 * The briefing: the strip at the top of the console's home page (Needs attention + Money).
 *
 * READ-ONLY, and cheap on purpose. It reads cached sweep results, client records, the ticket
 * queue and the Needs attention sources (KV only), plus one Stripe subscription list. This is
 * the console's front door, so it has to open fast and cost little; a front door that spends
 * six vendor calls per client would make starting work expensive in a way nothing on screen
 * would explain. The home page's card badges are a separate, smaller read (/api/home/counts),
 * so they never wait on this one.
 *
 * The consequence is that everything here is as fresh as the last sweep, and the payload
 * says so per client. `staleSlugs` names the ones never swept, because a roster showing
 * zero problems is ambiguous otherwise — it could mean "all healthy" or "never looked".
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** A finding plus which client it belongs to, for a cross-roster list. */
export interface BriefingFinding extends Finding {
  slug: string;
  brandName: string;
}

export interface BriefingPayload {
  /** Red and amber across every client, worst first. Grey and unknown are counted, not listed. */
  issues: BriefingFinding[];
  counts: Record<Severity, number>;
  money: {
    /**
     * Sum of subscriptions the console could tie to a client. Kept under its honest name —
     * it used to be called `mrrCents`, which is what made a $594 attribution read as
     * $594 of total revenue when Stripe held $17,478.
     */
    attributedMrrCents: number;
    /** Subscriptions renewing in the next 14 days. */
    renewingSoon: { slug: string; brandName: string; at: number; amountCents: number | null }[];
    failing: { slug: string; brandName: string; status: string }[];
    overageBilledCents: number;
  };
  /** Straight from Stripe: the real total, and how much of it is unaccounted for. */
  stripe: StripeFacts;
  /**
   * The /finances headline figures (net profit, to-set-aside, net YTD, tax reserve), so the
   * briefing's Money panel is a true snapshot of /finances rather than a parallel number.
   * Computed by `getFinanceOverview`, which reuses the same tax math /finances leads with.
   */
  finances: FinanceOverview;
  /**
   * Rows from every feature-owned source in lib/attention/registry.ts, already run: a source that
   * couldn't be read is a grey "Couldn’t check {name}" row here, never a silent gap.
   */
  attention: AttentionRow[];
  /**
   * Support tickets needing an operator, surfaced prominently on the briefing because they are
   * day-to-day critical work. `needsAttention` is the open + waiting_on_client set, newest
   * first, capped; the counts are the full totals behind it.
   */
  tickets: {
    needsAttention: { id: string; subject: string; siteSlug: string; status: TicketStatus; createdAt: number }[];
    openCount: number;
    waitingCount: number;
  };
  clientCount: number;
  /** Clients with no cached sweep — their state is unknown, not healthy. */
  staleSlugs: string[];
  /** Same population as `staleSlugs`, with brand names — for a briefing UI that groups
   *  never-swept clients alongside real findings rather than listing bare slugs. */
  stale: { slug: string; brandName: string }[];
  checkedAt: number | null;
  /** Whether this payload's population includes `_`-prefixed fixtures. */
  includingFixtures: boolean;
}

const RENEW_WINDOW_MS = 14 * 24 * 60 * 60 * 1000;

/** Stop paginating eventually; 500 active subscriptions is far past this roster's scale. */
const MAX_SUB_PAGES = 5;

export interface StripeFacts {
  /** Every active subscription. This is the number that matches the Stripe dashboard. */
  totalMrrCents: number;
  /** The subset tied to a client the console knows about. */
  attributedMrrCents: number;
  unattributedCents: number;
  unattributedCount: number;
  activeCount: number;
  /** True when there were more pages than we were willing to fetch. */
  truncated: boolean;
  mode: 'test' | 'live' | 'unknown' | null;
  error: string | null;
}

/**
 * Total MRR, and how much of it the console can actually account for.
 *
 * ONE Stripe call regardless of how many clients exist — O(1), not O(n) — which is what
 * keeps this affordable on the front door. Everything else the briefing reads is cached.
 *
 * The split is the point. Summing only subscriptions attached to a client site record
 * reported $0 while Stripe held $17,478 across 54 active subscriptions, because almost no
 * site record carries a `stripeSubscriptionId`. A figure labelled "MRR" that silently omits
 * most of the revenue is worse than no figure — and the omitted part is the interesting
 * part: in production, revenue attributable to nobody means people paying with nothing
 * provisioned.
 */
async function loadStripeFacts(subscribed: Map<string, string>): Promise<StripeFacts> {
  const empty: StripeFacts = {
    totalMrrCents: 0,
    attributedMrrCents: 0,
    unattributedCents: 0,
    unattributedCount: 0,
    activeCount: 0,
    truncated: false,
    mode: null,
    error: null,
  };

  const { key, mode } = loadStripeKey();
  if (!key) return { ...empty, mode, error: 'No Stripe key in jdd-ops/.env.' };

  const stripe = new Stripe(key, { apiVersion: '2025-10-29.clover' as Stripe.LatestApiVersion });

  let totalMrrCents = 0;
  let attributedMrrCents = 0;
  let unattributedCents = 0;
  let unattributedCount = 0;
  let activeCount = 0;
  let startingAfter: string | undefined;
  let truncated = false;

  try {
    for (let page = 0; page < MAX_SUB_PAGES; page++) {
      const res = await stripe.subscriptions.list({
        status: 'active',
        limit: 100,
        ...(startingAfter ? { starting_after: startingAfter } : {}),
      });

      for (const sub of res.data) {
        const amount = sub.items?.data?.[0]?.price?.unit_amount ?? 0;
        activeCount++;
        totalMrrCents += amount;
        if (subscribed.has(sub.id)) {
          attributedMrrCents += amount;
        } else {
          unattributedCents += amount;
          unattributedCount++;
        }
      }

      if (!res.has_more) return {
        totalMrrCents, attributedMrrCents, unattributedCents, unattributedCount,
        activeCount, truncated: false, mode, error: null,
      };
      startingAfter = res.data[res.data.length - 1]?.id;
      if (!startingAfter) break;
      truncated = true; // provisional: cleared on the loop that sees has_more === false
    }
  } catch (err) {
    // A partial total is worse than an admitted failure — it would read as a real number.
    return { ...empty, mode, error: err instanceof Error ? err.message : String(err) };
  }

  return {
    totalMrrCents, attributedMrrCents, unattributedCents, unattributedCount,
    activeCount, truncated, mode, error: null,
  };
}

export async function GET() {
  /**
   * ONE client list, resolved once, and everything below derives from it.
   *
   * The payload used to mix three populations: `clientCount` counted non-fixture disk
   * folders, `stages` counted every record in KV (including ones with no folder), and
   * `issues`/`money` covered the disk clients. One screen, three denominators, and no way
   * to tell which question any number was answering.
   */
  const includingFixtures = fixturesIncludedByDefault();
  const clients = await listClientContexts({ includeFixtures: includingFixtures }).catch(() => []);
  const knownSlugs = new Set(clients.map((c) => c.slug));

  const results: Record<string, ReconcileResult> = reconcileStoreConfigured()
    ? await getReconcileResults(clients.map((c) => c.slug)).catch(() => ({}))
    : {};

  const issues: BriefingFinding[] = [];
  const counts: Record<Severity, number> = { red: 0, amber: 0, grey: 0, unknown: 0 };
  const money: BriefingPayload['money'] = {
    attributedMrrCents: 0,
    renewingSoon: [],
    failing: [],
    overageBilledCents: 0,
  };
  const staleSlugs: string[] = [];
  const stale: BriefingPayload['stale'] = [];
  let newestCheck: number | null = null;

  for (const ctx of clients) {
    const result = results[ctx.slug];
    if (!result) {
      staleSlugs.push(ctx.slug);
      stale.push({ slug: ctx.slug, brandName: ctx.brandName });
      continue;
    }
    newestCheck = Math.max(newestCheck ?? 0, result.checkedAt);

    for (const f of result.findings) {
      counts[f.severity]++;
      // Only red and amber are listed. Grey is by definition not worth acting on today,
      // and a roster-wide list of unknowns would be dominated by whichever credential is
      // missing — useful as a count, useless as rows.
      if (f.severity === 'red' || f.severity === 'amber') {
        issues.push({ ...f, slug: ctx.slug, brandName: ctx.brandName });
      }
    }

    for (const m of ((result as { money?: SiteMoney[] }).money ?? []) as SiteMoney[]) {
      if (m.amountCents) money.attributedMrrCents += m.amountCents;
      if (m.status && m.status !== 'active') {
        money.failing.push({ slug: ctx.slug, brandName: ctx.brandName, status: m.status });
      }
      if (m.currentPeriodEnd && m.currentPeriodEnd - Date.now() < RENEW_WINDOW_MS) {
        money.renewingSoon.push({
          slug: ctx.slug,
          brandName: ctx.brandName,
          at: m.currentPeriodEnd,
          amountCents: m.amountCents,
        });
      }
    }
  }

  issues.sort(
    (a, b) => severityRank(a.severity) - severityRank(b.severity) || a.brandName.localeCompare(b.brandName),
  );
  money.renewingSoon.sort((a, b) => a.at - b.at);

  // ── Overage history, from the client records ─────────────────────────────
  //
  // Scoped to the SAME client list as everything else, so a record whose folder isn't on this
  // machine can't add to the Money panel's overage total. (The lifecycle stage counts and the
  // record/folder reconciliation that also came from this loop left with the Funnel and
  // Reconciliation panels, when the briefing moved onto the home page.)
  const subscribedSlugs = new Map<string, string>(); // subscriptionId → slug
  if (clientRecordsConfigured()) {
    for (const rec of await listClientRecords().catch(() => [])) {
      if (!rec.slug || !knownSlugs.has(rec.slug)) continue;
      for (const o of rec.ledger?.overages ?? []) money.overageBilledCents += o.billedCents;
    }
  }

  // Every subscription id the console can tie to a client, for the attribution split below.
  // Sourced from the portal account records rather than the sweep cache, so a client that
  // has never been swept still counts as attributed.
  if (accountStoreConfigured()) {
    for (const ctx of clients) {
      const email = ctx.sites[0]?.env.PORTAL_ACCOUNT_EMAIL ?? null;
      const account = email ? await getAccount(email).catch(() => null) : null;
      for (const s of account?.sites ?? []) {
        if (s.stripeSubscriptionId && knownSlugs.has(ctx.slug)) {
          subscribedSlugs.set(s.stripeSubscriptionId, ctx.slug);
        }
      }
    }
  }

  const stripeFacts = await loadStripeFacts(subscribedSlugs);

  // ── Tickets ────────────────────────────────────────────────────────────────
  // The prominent operator surface. listTickets is already newest-first, so the capped slice
  // keeps that ordering. Omitted entirely (zeros, empty list) when the queue isn't configured —
  // the UI hides the panel rather than claiming an all-clear it didn't actually check.
  const tickets: BriefingPayload['tickets'] = { needsAttention: [], openCount: 0, waitingCount: 0 };
  if (ticketQueueConfigured()) {
    const all = await listTickets().catch(() => []);
    for (const t of all) {
      if (t.status === 'open') tickets.openCount++;
      else if (t.status === 'waiting_on_client') tickets.waitingCount++;
    }
    tickets.needsAttention = all
      .filter((t) => needsAttention(t.status))
      .slice(0, 8)
      .map((t) => ({ id: t.id, subject: t.subject, siteSlug: t.siteSlug, status: t.status, createdAt: t.createdAt }));
  }

  // The /finances headline figures. Degrades on its own (see getFinanceOverview) — a Stripe or
  // KV failure leaves `configured: false` rather than breaking the briefing.
  const finances = await getFinanceOverview().catch(() => null);

  // Every feature-owned Needs attention source, each read on its own (see lib/attention).
  const attention = await runAttentionSources(ATTENTION_SOURCES);

  const payload: BriefingPayload = {
    issues,
    counts,
    money,
    attention,
    tickets,
    clientCount: clients.length,
    staleSlugs,
    stale,
    checkedAt: newestCheck,
    includingFixtures,
    stripe: stripeFacts,
    finances: finances ?? {
      configured: false,
      month: new Date().toISOString().slice(0, 7),
      netThisMonthCents: 0,
      setAsideThisMonthCents: 0,
      netYtdCents: 0,
      reserve: { reservedCents: 0, owedCents: 0, state: 'on-track' },
    },
  };

  return NextResponse.json(payload);
}
