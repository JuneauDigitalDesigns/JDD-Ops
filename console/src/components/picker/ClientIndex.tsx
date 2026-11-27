'use client';

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SiteBuildTileView } from '@/lib/siteBuildView';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowsClockwise, Warning } from '@phosphor-icons/react';
import { STATUS_ORDER, type ClientContext, type OpsConfig, type RunbookState } from '@/lib/types';
import {
  countByTab, hitsByTab, searchAcrossTabs, tabFor, tabLabel, visibleTabs,
  type ClientTab, type SearchHit,
} from '@/lib/clientTabs';
import SiteBuildsDrawer, { useSiteBuildsDrawer } from './SiteBuildsDrawer';
import type { ClientHealth } from '@/lib/health';
import { collectAttention, type AttentionItem } from '@/lib/attention';
import { effectiveStatus } from '@/lib/kanban';
import { useRunbookState } from '@/lib/useRunbookState';
import { useIntakeQueue, type IntakeSummary } from '@/lib/useIntakeQueue';
import { useBoardOpened } from '@/lib/useBoardOpened';
import PageHeader from '@/components/shell/PageHeader';
import RefreshButton from '@/components/shell/RefreshButton';
import WarnBanner from '@/components/shell/WarnBanner';
import ClientCard from './ClientCard';
import IndexControls, { type SortKey } from './IndexControls';
import IntakeCard from './IntakeCard';
import IntakeImportDialog from './IntakeImportDialog';
import PendingOnboardCard, { type PendingOnboardSummary } from './PendingOnboardCard';

/**
 * The console's front door: every client, searchable, worst-first.
 *
 * This replaced a Kanban board, which is a genuinely good view that was answering the wrong
 * question here. The board showed "where is everyone in onboarding" — a weekly-review
 * question, organised around a phase each client passes through exactly once and then never
 * leaves. As a front door that means the last column becomes a growing pile of the clients
 * you visit most, there is no way to search, and nothing tells you a live site is down.
 *
 * That board is now gone entirely: it survived at /pipeline for a while and turned out to be
 * a second, worse copy of this screen. /leads took the route and the Kanban shape, and points
 * them at the one thing this index structurally cannot show — the people who aren't clients
 * yet.
 *
 * So: search, then one flat list sorted by what you'd most likely want — problems, then
 * whatever you last touched. There used to also be a permanent banner for "something's
 * wrong"; it was removed because the same signal already lives in two other places (the
 * Needs attention chip below, and each card's own top band + reason line), and a banner
 * repeating them became wallpaper. The chip is the whole feature now — it counts, colors
 * itself, and filters to exactly those clients on click.
 */

/**
 * Ordering.
 *
 * Whatever you sort by, clients with something WRONG float to the top first. A sort is a
 * preference about the healthy majority; a down site outranks it. Past that the chosen key
 * decides, and brand name is always the final tiebreak so the grid never shuffles between
 * renders on equal keys.
 */
function compareCards(
  a: ClientContext,
  b: ClientContext,
  sort: SortKey,
  attention: Map<string, AttentionItem>,
  lastTouched: Record<string, string>,
  health: Record<string, ClientHealth>,
  state: RunbookState,
): number {
  const ra = attention.get(a.slug)?.rank ?? Number.MAX_SAFE_INTEGER;
  const rb = attention.get(b.slug)?.rank ?? Number.MAX_SAFE_INTEGER;
  if (ra !== rb) return ra - rb;

  if (sort === 'touched') {
    const ta = lastTouched[a.slug] ?? '';
    const tb = lastTouched[b.slug] ?? '';
    if (ta !== tb) return tb.localeCompare(ta); // ISO strings, newest first
  } else if (sort === 'status') {
    // Earliest pipeline stage first — the ones still needing work lead.
    const d = STATUS_ORDER.indexOf(effectiveStatus(a, state)) - STATUS_ORDER.indexOf(effectiveStatus(b, state));
    if (d !== 0) return d;
  } else if (sort === 'health') {
    // Down, then unknown, then up: worst-first is the only useful direction here.
    const rank = (s: string) => {
      const ok = health[s]?.http?.ok;
      return ok === false ? 0 : ok === undefined ? 1 : 2;
    };
    const d = rank(a.slug) - rank(b.slug);
    if (d !== 0) return d;
  }

  return a.brandName.localeCompare(b.brandName);
}

/**
 * One entry in the grid, whichever of the three kinds it is. Searching mixes all three into
 * a single ranked list (see `allEntries` and `hits` below) — this is what makes that possible without three
 * parallel arrays and a render order that has to be kept in sync by hand. `plan` and
 * `receptionistMode` are what files it under a tab (lib/clientTabs.ts).
 */
type GridEntry = { key: string; name: string; slug: string; plan: string; receptionistMode?: string } & (
  | { kind: 'intake'; intake: IntakeSummary }
  | { kind: 'pending'; item: PendingOnboardSummary }
  | { kind: 'client'; ctx: ClientContext }
);

const LS_TAB = 'console:clients:tab';

export default function ClientIndex() {
  const router = useRouter();
  // Opening the Clients board clears the home page's Clients badge (new self-serve signups since
  // the last opening). The stamp lives in console KV so every window agrees (lib/boardOpened).
  useBoardOpened('clients', 'mark');
  const [clients, setClients] = useState<ClientContext[]>([]);
  const [config, setConfig] = useState<OpsConfig>({});
  const [activity, setActivity] = useState<Record<string, string>>({});
  const [health, setHealth] = useState<Record<string, ClientHealth>>({});
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('touched');
  /**
   * The open tab (lib/clientTabs.ts): one per plan, then Test clients. Null until this viewer has
   * picked one, when the first tab with anything in it opens. Remembered per browser.
   */
  const [tab, setTabState] = useState<ClientTab | null>(null);
  const { open: drawerOpen, setOpen: setDrawerOpen } = useSiteBuildsDrawer();
  const [attentionOnly, setAttentionOnly] = useState(false);
  /** The Awaiting payment filter (site builds, P17) and what each unpaid client's order says. */
  const [unpaidOnly, setUnpaidOnly] = useState(false);
  const [unpaid, setUnpaid] = useState<Record<string, React.ComponentProps<typeof ClientCard>['unpaid']>>({});
  const [forms, setForms] = useState<Record<string, 'waiting' | 'received'>>({});
  /** The Site builds row (the six trade mockups), the same tiles as the leads board's strip. */
  const [tiles, setTiles] = useState<SiteBuildTileView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  /**
   * The client Convert just created, from `/clients?new=<slug>`. Held in state and the param
   * stripped straight away, so a refresh doesn't replay the scroll and flash.
   */
  const [highlightSlug, setHighlightSlug] = useState<string | null>(null);
  /** Whether we've ever successfully loaded — decides fatal error vs. soft warning. */
  const hasData = useRef(false);

  const [pendingOnboard, setPendingOnboard] = useState<PendingOnboardSummary[]>([]);

  const { state } = useRunbookState();
  const { intakes, error: intakeError, importIntake } = useIntakeQueue();
  /** The signup whose slug is being confirmed, and the one currently being written. */
  const [pendingIntake, setPendingIntake] = useState<IntakeSummary | null>(null);
  const [importing, setImporting] = useState<string | null>(null);

  // The open tab is a per-viewer convenience. Read after mount: this component server-renders,
  // and localStorage doesn't exist there.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(LS_TAB) as ClientTab | null;
      if (saved) setTabState(saved);
    } catch {
      /* ignore */
    }
  }, []);
  const setTab = useCallback((t: ClientTab) => {
    setTabState(t);
    try {
      localStorage.setItem(LS_TAB, t);
    } catch {
      /* ignore */
    }
  }, []);

  // A refresh failure must NOT destroy the view — keep the last-known clients and surface a
  // dismissible banner. Hard error only when there is nothing to show.
  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      // Test clients included, always (2026-11-27): they have their own tab rather than a
      // per-browser toggle that hid them, and trade mockups are filed in the drawer, in no tab.
      const res = await fetch('/api/runbook/clients?fixtures=1', { cache: 'no-store' });
      const data = (await res.json()) as {
        clients?: ClientContext[];
        config?: OpsConfig;
        activity?: Record<string, string>;
        error?: string;
      };
      const list = data.clients ?? [];
      setClients(list);
      hasData.current = list.length > 0;
      setConfig(data.config ?? {});
      setActivity(data.activity ?? {});
      if (data.error) {
        if (list.length === 0) setError(data.error);
        else setWarning(data.error);
      } else {
        setError(null);
        setWarning(null);
      }
    } catch {
      const msg = 'Couldn’t reach the console dev server (is it still running?).';
      if (hasData.current) setWarning(msg);
      else setError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  /**
   * Live health, fetched SEPARATELY from the client list and never awaited alongside it. The
   * probe inside /api/manage/roster can hang for seconds on an unreachable domain, and the
   * list has to paint immediately — the whole point of this screen is picking someone.
   */
  const loadHealth = useCallback(async () => {
    try {
      const res = await fetch('/api/manage/roster?fixtures=1', { cache: 'no-store' });
      const data = await res.json();
      setHealth(data.health ?? {});
    } catch {
      /* health is supplementary here — a failure just leaves the cells empty */
    }
  }, []);

  const loadPending = useCallback(async () => {
    try {
      const res = await fetch('/api/runbook/pending', { cache: 'no-store' });
      const data = (await res.json()) as { pending?: PendingOnboardSummary[] };
      setPendingOnboard(data.pending ?? []);
    } catch {
      /* supplementary — failure just shows no pending cards */
    }
  }, []);

  /** Readiness lights for clients closed on a call, keyed by slug. Supplementary, like health. */
  const [readiness, setReadiness] = useState<Record<string, React.ComponentProps<typeof ClientCard>['readiness']>>({});
  const loadReadiness = useCallback(async () => {
    try {
      const res = await fetch('/api/sales/readiness', { cache: 'no-store' });
      const data = await res.json();
      setReadiness(data.readiness ?? {});
    } catch {
      /* supplementary — failure just leaves the cards without lights */
    }
  }, []);

  /** Unpaid promoted clients and the Site builds row: supplementary, like the readiness lights. */
  const loadSiteBuilds = useCallback(async () => {
    fetch('/api/clients/unpaid', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setUnpaid(d.unpaid ?? {}))
      .catch(() => {});
    // Which funnel clients are still waiting on their onboarding form (lib/onboardingFormState.ts).
    fetch('/api/clients/onboarding-forms', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => setForms(d.forms ?? {}))
      .catch(() => {});
    fetch('/api/mockups', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { tiles?: SiteBuildTileView[] }) => setTiles(d.tiles ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    load();
    loadHealth();
    loadPending();
    loadReadiness();
    loadSiteBuilds();
  }, [load, loadHealth, loadPending, loadReadiness, loadSiteBuilds]);

  // Read the ?new= param once. window rather than useSearchParams: that hook forces a Suspense
  // boundary around this whole tree for one optional flag.
  useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get('new');
    if (!slug) return;
    setHighlightSlug(slug);
    router.replace('/clients');
  }, [router]);

  // Scroll to the new card once the grid has it, flash it, then let the flash go. Waits on
  // `loading` because the card can't exist before the roster has loaded. A card hidden by an
  // active filter is simply absent, and the scroll is skipped rather than forced.
  // The new client may be on another tab: open that one first, and scroll once it has painted.
  useEffect(() => {
    if (!highlightSlug || loading) return;
    const fresh = clients.find((c) => c.slug === highlightSlug);
    const freshTab = fresh ? tabFor({ slug: fresh.slug, plan: fresh.plan, receptionistMode: fresh.receptionistMode }) : null;
    if (freshTab) setTabState(freshTab);
    const scroll = setTimeout(() => {
      document
        .getElementById(`client-card-${highlightSlug}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
    const t = setTimeout(() => setHighlightSlug(null), 2600);
    return () => {
      clearTimeout(scroll);
      clearTimeout(t);
    };
  }, [highlightSlug, loading, clients]);

  /**
   * Claim a signup and reload the roster so its card converts in place.
   *
   * Deliberately does NOT jump to Build. The import is the moment a signup becomes a client,
   * and the card turning from a teal "Ready for build" tile into a real ClientCard — in the same
   * grid cell — is what shows that. Navigating away means you never see the transition and
   * land in a builder you may not have wanted yet; the new card's own Build link is one
   * click, and now it's a decision rather than a redirect.
   */
  const confirmImport = useCallback(
    async (slug: string, overwrite: boolean): Promise<string | null> => {
      if (!pendingIntake) return 'No signup selected.';
      setImporting(pendingIntake.id);
      const message = await importIntake(pendingIntake.id, slug, overwrite);
      setImporting(null);
      if (message) return message;
      // The folder now exists, so the roster fetch will return it as a real client.
      await Promise.all([load(), loadHealth()]);
      return null;
    },
    [pendingIntake, importIntake, load, loadHealth],
  );

  const attentionItems = useMemo(
    () => collectAttention(clients, state, health, activity),
    [clients, state, health, activity],
  );
  const attentionBySlug = useMemo(
    () => new Map(attentionItems.map((a) => [a.slug, a])),
    [attentionItems],
  );

  /** Any filter narrowing the grid. Decides whether "No matches" vs. the empty state shows. */
  const searching = query.trim() !== '';
  const filtering = searching || attentionOnly || unpaidOnly;

  /**
   * Every roster entry, all three kinds, in grid order, with the attention and awaiting-payment
   * filters applied. Trade mockups are left out: they live in the Site builds drawer.
   *
   * `attentionOnly` excludes intakes and pending-onboarding entirely: attention is computed
   * from disk state, and neither has any — showing them under a filter that means "things
   * that are wrong" would misreport them as a problem.
   *
   * The order is the old grouping — intakes, then pending, then clients ordered by the chosen
   * sort (attention rank always wins first) — so each tab keeps it and the Sort select works
   * within the tab. Pending-onboarding cards used to render unconditionally, surviving every
   * search; they are entries like the rest, so a search or a tab narrows them too.
   */
  const allEntries = useMemo((): GridEntry[] => {
    const intakeEntries: GridEntry[] = (attentionOnly || unpaidOnly ? [] : intakes).map((intake) => ({
      kind: 'intake',
      key: `intake:${intake.id}`,
      name: intake.brandName,
      slug: intake.slugGuess,
      plan: intake.plan,
      intake,
    }));

    // A client closed on a call keeps its slug from the call onwards, so its pending-onboarding
    // record and its clients/ folder share one slug. The folder is the real client; without
    // this the same client showed twice, once as each.
    const clientSlugs = new Set(clients.map((c) => c.slug));
    const pendingEntries: GridEntry[] = (attentionOnly || unpaidOnly ? [] : pendingOnboard)
      .filter((p) => !clientSlugs.has(p.slug))
      .map((item) => ({ kind: 'pending', key: `pending:${item.slug}`, name: item.name, slug: item.slug, plan: item.plan, item }));

    const clientEntries: GridEntry[] = clients
      .filter(
        (c) =>
          (!attentionOnly || attentionBySlug.has(c.slug)) &&
          (!unpaidOnly || Boolean(c.awaitingPayment)),
      )
      .sort((a, b) => compareCards(a, b, sort, attentionBySlug, activity, health, state))
      .map((ctx) => ({
        kind: 'client',
        key: `client:${ctx.slug}`,
        name: ctx.brandName,
        slug: ctx.slug,
        plan: ctx.plan,
        receptionistMode: ctx.receptionistMode,
        ctx,
      }));

    return [...intakeEntries, ...pendingEntries, ...clientEntries].filter((e) => tabFor(e) !== null);
  }, [attentionOnly, unpaidOnly, intakes, pendingOnboard, clients, attentionBySlug, sort, activity, health, state]);

  const tabCounts = useMemo(() => countByTab(allEntries), [allEntries]);
  const tabs = visibleTabs(tabCounts);
  /** The open tab: this viewer's last pick, else the first tab with anything in it. */
  const activeTab: ClientTab = tab && tabs.includes(tab) ? tab : tabs.find((t) => tabCounts[t] > 0) ?? tabs[0];

  /** Clients needing attention, per tab, for the tab strip's warning mark and the chip's count. */
  const attentionByTab = useMemo(() => {
    const out = new Map<ClientTab, number>();
    for (const c of clients) {
      if (!attentionBySlug.has(c.slug)) continue;
      const t = tabFor({ slug: c.slug, plan: c.plan, receptionistMode: c.receptionistMode });
      if (t) out.set(t, (out.get(t) ?? 0) + 1);
    }
    return out;
  }, [clients, attentionBySlug]);

  /**
   * A search looks in every tab, whichever is open (lib/clientTabs.ts searchAcrossTabs): it drops
   * the tab and the grouping, ranks every match by match quality (starts-with beats contains), then
   * name, and labels each card with the tab it is on. The tab and the Sort select resume control
   * the moment the box is cleared.
   */
  const hits = useMemo(() => searchAcrossTabs(allEntries, query), [allEntries, query]);
  const hitCounts = useMemo(() => hitsByTab(hits), [hits]);
  const shown: SearchHit<GridEntry>[] = useMemo(
    () => (searching ? hits : allEntries.filter((e) => tabFor(e) === activeTab).map((entry) => ({ entry, tab: activeTab }))),
    [searching, hits, allEntries, activeTab],
  );
  const attentionShown = searching
    ? attentionItems.filter((a) => hits.some((h) => h.entry.kind === 'client' && h.entry.slug === a.slug)).length
    : attentionByTab.get(activeTab) ?? 0;

  return (
    <div className="relative z-10 flex h-full flex-col">
      {/* Refresh is an icon in the navbar's utility cluster, where every route's refresh lives.
          Archive and SMS consent used to fill a bar of their own above the page; since 2026-11-27
          they sit at the top right of the page's own header, under the navbar. There is
          deliberately no "New client" button: every client starts as a lead and is created by
          Convert on /leads. */}
      <RefreshButton onClick={load} busy={refreshing} />

      {warning && !error && (
        <WarnBanner
          message={warning}
          onRetry={load}
          onDismiss={() => setWarning(null)}
          busy={refreshing}
        />
      )}

      {loading ? (
        <div className="flex flex-1 items-center justify-center">
          <p className="meta text-fg3">Reading clients/ …</p>
        </div>
      ) : error ? (
        <div className="flex flex-1 items-start justify-start px-6 py-10 md:px-10">
          <div className="panel max-w-md p-6">
            <h3 className="mb-1 font-display text-base font-medium" style={{ color: 'var(--danger)' }}>
              Couldn&apos;t load clients
            </h3>
            <p className="text-xs text-fg2">{error}</p>
            <p className="mt-2 text-2xs text-fg3">
              The console runs from <code className="codechip">jdd-ops/console</code> and reads{' '}
              <code className="codechip">../clients</code>. Start it with{' '}
              <code className="codechip">npm run console</code> from the jdd-ops root.
            </p>
            <button type="button" onClick={load} className="btn btn-sm mt-3" disabled={refreshing}>
              <ArrowsClockwise size={13} className={refreshing ? 'animate-spin' : undefined} /> Try
              again
            </button>
          </div>
        </div>
      ) : (
        <div className="no-scrollbar flex-1 overflow-y-auto">
          {/* The roster uses the window's width (2026-11-27): no centred 1180px column, a slim gutter,
              and room on the right for the Mock-up sites tab that hangs on the page's right edge. */}
          <div data-roster="" className="w-full py-5 pl-5 pr-14 md:pl-7">
            <PageHeader
              title="Clients"
              size="lg"
              lede="Everything under clients/, worst first."
              actions={
                <>
                  <Link href="/archive" data-nav-archive="" className="btn btn-sm">
                    Archive
                  </Link>
                  <Link href="/sms-consent" data-nav-sms-consent="" className="btn btn-sm">
                    SMS consent
                  </Link>
                </>
              }
            />

            <IndexControls
              query={query}
              onQuery={setQuery}
              sort={sort}
              onSort={setSort}
              attentionOnly={attentionOnly}
              onToggleAttentionOnly={() => setAttentionOnly((v) => !v)}
              attentionCount={attentionShown}
              unpaidOnly={unpaidOnly}
              onToggleUnpaidOnly={() => setUnpaidOnly((v) => !v)}
              unpaidCount={clients.filter((c) => c.awaitingPayment).length}
              shown={shown.length}
              total={searching ? allEntries.length : tabCounts[activeTab]}
            />

            {/* One tab per plan, named from PLAN_LABELS, then Test clients (lib/clientTabs.ts). While
                searching, each tab shows how many matches it holds and none is open: the results
                below come from every tab. Picking a tab clears the search. */}
            <div role="tablist" aria-label="Plans" data-client-tabs="" className="mb-5 flex flex-wrap items-end gap-1 border-b border-rule">
              {tabs.map((t) => {
                const on = !searching && t === activeTab;
                const count = searching ? hitCounts[t] : tabCounts[t];
                const warn = (attentionByTab.get(t) ?? 0) > 0;
                return (
                  <button
                    key={t}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    data-client-tab={t}
                    onClick={() => {
                      setQuery('');
                      setTab(t);
                    }}
                    className="-mb-px inline-flex h-11 items-center gap-1.5 border-b-2 px-3.5 text-[15px] font-medium transition-colors"
                    style={{
                      borderColor: on ? 'var(--accent)' : 'transparent',
                      color: on ? 'var(--fg)' : 'var(--fg-2)',
                      opacity: searching && count === 0 ? 0.55 : 1,
                    }}
                  >
                    {warn && <Warning size={11} weight="fill" style={{ color: 'var(--warn)' }} aria-label="Needs attention" />}
                    {tabLabel(t)}
                    <span className="mono rounded-full px-1.5 text-[12px] leading-[20px] tabular-nums" style={{ background: on ? 'var(--surface-2)' : 'transparent', color: 'var(--fg-3)' }}>
                      {count}
                    </span>
                  </button>
                );
              })}
              {searching && (
                <span data-search-scope="" className="meta mb-2 ml-auto text-fg3">
                  Results from every tab
                </span>
              )}
            </div>

            {intakeError && (
              <p className="meta mb-3" style={{ color: 'var(--warn)' }}>
                {intakeError}
              </p>
            )}

            {/* One list, three card kinds. With no query: the open tab's unclaimed signups, then
                pending onboarding, then clients — new work first, in the one place your eye already
                goes. A search drops the tab and the grouping (see `hits`) so a match is never
                buried, or hidden on another tab; each result says which tab it is on. */}
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {shown.map(({ entry, tab: entryTab }) => {
                let card: React.ReactNode;
                if (entry.kind === 'intake') {
                  card = (
                    <IntakeCard
                      intake={entry.intake}
                      busy={importing === entry.intake.id}
                      onImport={() => setPendingIntake(entry.intake)}
                    />
                  );
                } else if (entry.kind === 'pending') {
                  card = <PendingOnboardCard item={entry.item} />;
                } else {
                  const c = entry.ctx;
                  card = (
                    <ClientCard
                      ctx={c}
                      clientState={state[c.slug]}
                      config={config}
                      health={health[c.slug]}
                      lastTouched={activity[c.slug]}
                      attention={attentionBySlug.get(c.slug)}
                      highlight={c.slug === highlightSlug}
                      readiness={readiness[c.slug]}
                      formWaiting={forms[c.slug] === 'waiting'}
                      unpaid={c.awaitingPayment ? unpaid[c.slug] ?? { status: null, updatedAt: null, since: c.awaitingPayment.since, mockup: c.awaitingPayment.mockup } : null}
                      onRemoved={() => { load(); loadSiteBuilds(); }}
                      onSelect={() => router.push(`/c/${c.slug}`)}
                    />
                  );
                }
                if (!searching) return <Fragment key={entry.key}>{card}</Fragment>;
                return (
                  <div key={entry.key} data-search-hit={entryTab} className="flex min-w-0 flex-col gap-1.5">
                    <span className="text-xs font-medium text-fg3">{tabLabel(entryTab)}</span>
                    {card}
                  </div>
                );
              })}
            </div>

            {shown.length === 0 && (
              <p className="py-16 text-center text-xs text-fg3">
                {filtering ? (
                  'No matches.'
                ) : allEntries.length > 0 ? (
                  `Nothing in ${tabLabel(activeTab)} yet.`
                ) : (
                  <>
                    No clients yet. Clients start as leads: convert a won lead from the{' '}
                    <Link href="/leads" className="font-medium text-fg2 underline">
                      Leads board
                    </Link>
                    .
                  </>
                )}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Mock-up sites (2026-11-27): the trade mockups, in a drawer over the right of the roster,
          opened and hidden by its tab on the page's right edge. */}
      <SiteBuildsDrawer tiles={tiles} open={drawerOpen} onToggle={setDrawerOpen} />

      {pendingIntake && (
        <IntakeImportDialog
          intake={pendingIntake}
          onConfirm={confirmImport}
          onClose={() => setPendingIntake(null)}
        />
      )}
    </div>
  );
}
