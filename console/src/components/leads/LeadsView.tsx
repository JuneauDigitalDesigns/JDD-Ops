'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, ArrowsClockwise, CircleNotch, Plus, X } from '@phosphor-icons/react';
import type { DemoCall, LeadStage, QueuedLead } from '@/lib/leadTypes';
import { useBoardOpened } from '@/lib/useBoardOpened';
import { dropAction, inClientCards } from '@/lib/leadStages';
import { BOARD } from '@/lib/lead-board-copy';
import type { CloseChip } from '@/lib/closeSteps';
import CloseDialog from './CloseDialog';
import PhoneBoard from './PhoneBoard';
import type { FaceExtras } from './LeadCard';
import RefreshButton from '@/components/shell/RefreshButton';
import WarnBanner from '@/components/shell/WarnBanner';
import CallsTab from './CallsTab';
import LeadBoard, { LeadCardSkeleton } from './LeadBoard';
import LeadModal, { type LeadModalTab } from './LeadModal';
import SiteBuildDialog from './SiteBuildDialog';
import { tileForLead, type SiteBuildTileView } from '@/lib/siteBuildView';
import { chipsFor } from '@/lib/leadTrades';
import { tradeLabel } from '@/lib/mockups';
import LeadFiltersBar, { FiltersSkeleton } from './LeadFiltersBar';
import Skeleton from '@/components/shell/Skeleton';
import LeadGrid from './LeadGrid';
import {
  FILTER_UI, applyFilters, filterOptions, filtersToQuery, initialView, parseFilters,
  type BoardView, type LeadFilters,
} from '@/lib/leadFilters';
import { readStoredView, storeView } from '@/lib/leadViewPref';

/**
 * Live Leads (board mockup v4, Xander 2026-11-15): the funnel, and the raw call feed behind it.
 * Leads opens on the chooser (LeadsChooser); this is the first of its two views, and leads that
 * became clients move from here to Client Lead Cards 24 hours after converting.
 *
 * Error discipline is copied deliberately from ClientIndex/PipelineView, because it is the
 * console's house rule and it matters most here: a failed refresh must NEVER replace the
 * view. You keep the last-known leads and get a dismissible banner. A hard error only when
 * there is genuinely nothing to show.
 */

/**
 * The card's site-build chips (Leads Board v5, Mockup E): the trade mockup building its site, and
 * Ready to promote once that lead's order is paid. From the tiles, so the chip and the strip agree.
 */
function siteBuildFor(lead: QueuedLead, tiles: SiteBuildTileView[]): FaceExtras['siteBuild'] {
  const tile = tileForLead(tiles, lead.id);
  if (!tile) return null;
  return { trade: tile.label, readyToPromote: tile.close === 'paid' };
}

export default function LeadsView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const [leads, setLeads] = useState<QueuedLead[]>([]);
  const [calls, setCalls] = useState<DemoCall[]>([]);
  const [siteUrl, setSiteUrl] = useState('https://juneaudigitaldesigns.com');
  const [openId, setOpenId] = useState<string | null>(null);
  /** The tab the open lead starts on: To do from a board card's task or Needs attention (2026-11-18). */
  const [openTab, setOpenTab] = useState<LeadModalTab | undefined>(undefined);
  const showLead = useCallback((id: string) => { setOpenTab(undefined); setOpenId(id); }, []);
  const showTodo = useCallback((id: string) => { setOpenTab('todo'); setOpenId(id); }, []);
  /** The lead this session just created by hand — opens with its name field already live. */
  const [freshId, setFreshId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  /** New clients the last load moved to Client Lead Cards, for the one-line note (L39, L40). */
  const [moved, setMoved] = useState<string[]>([]);
  /** Lead id → client folder its name matches: signed up on its own (a hint, L24). */
  const [signedUp, setSignedUp] = useState<Record<string, string>>({});
  /** Lead id → its close in progress, from the open orders at the agency (L11, L12). */
  const [closes, setCloses] = useState<Record<string, CloseChip>>({});
  /** Leads with a close under way and unpaid: their card offers Resume close wizard. */
  const [resumable, setResumable] = useState<string[]>([]);
  /** A card dropped on New client, waiting on the one-question dialog. */
  const [askClose, setAskClose] = useState<string | null>(null);
  /** The Site builds tiles (Leads Board v5): the six trade mockups and whose site each holds. */
  const [tiles, setTiles] = useState<SiteBuildTileView[] | null>(null);
  /** A card dropped on a Site builds tile, waiting on the ask. */
  const [askBuild, setAskBuild] = useState<{ id: string; vertical: string } | null>(null);
  /**
   * The filters and the view (Xander, 2026-11-18, lib/leadFilters.ts). The filters live in the URL
   * query and are read from it; the view is the URL's, then this viewer's last (lib/leadViewPref.ts), then
   * Kanban. The demo-call feed the Board / Calls toggle held opens in its own window.
   */
  const query = useMemo(() => parseFilters(new URLSearchParams(searchParams.toString())), [searchParams]);
  const filters = query.filters;
  const [view, setViewState] = useState<BoardView>('kanban');
  const [callsOpen, setCallsOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  /**
   * Four columns and a rail need width: below ~900px the board becomes stage tabs (PhoneBoard).
   * A viewport breakpoint is legitimate here: the board has no rail, so viewport width and
   * available width agree.
   */
  const [narrow, setNarrow] = useState(false);
  const hasData = useRef(false);
  /**
   * When "new" counts from on this board: the opening before this one, kept once in console KV so
   * every window agrees (lib/boardOpened). Opening Live Leads is what clears the home Leads badge.
   */
  const lastSeenAt = useBoardOpened('leads', 'mark');
  /** One-shot guard for the `?open={id}` deep-link (e.g. "View lead" from a meeting). */
  const openParamRead = useRef(false);

  useEffect(() => {
    const check = () => setNarrow(window.innerWidth < 900);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [leadRes, callRes] = await Promise.all([
        fetch('/api/leads', { cache: 'no-store' }),
        fetch('/api/leads/calls', { cache: 'no-store' }),
      ]);
      const data = (await leadRes.json()) as {
        leads?: QueuedLead[];
        moved?: string[];
        signedUp?: Record<string, string>;
        siteUrl?: string;
        error?: string;
      };
      const callData = (await callRes.json().catch(() => ({}))) as { calls?: DemoCall[] };

      const list = data.leads ?? [];
      setLeads(list);
      if (data.moved?.length) setMoved(data.moved);
      setSignedUp(data.signedUp ?? {});
      // The Site builds strip: best-effort too; without it the strip just doesn't show.
      fetch('/api/mockups', { cache: 'no-store' })
        .then((r) => r.json())
        .then((d: { tiles?: SiteBuildTileView[] }) => setTiles(d.tiles ?? []))
        .catch(() => {});
      // Closes in progress: a separate, best-effort read, so the board never waits on the agency.
      fetch('/api/sales/orders?open=1', { cache: 'no-store' })
        .then((r) => r.json())
        .then((d: { closes?: Record<string, CloseChip>; resumable?: string[] }) => {
          setCloses(d.closes ?? {});
          setResumable(d.resumable ?? []);
        })
        .catch(() => {});
      setCalls(callData.calls ?? []);
      if (data.siteUrl) setSiteUrl(data.siteUrl);
      hasData.current = list.length > 0;

      if (data.error) {
        if (list.length === 0) setError(data.error);
        else setWarning(data.error);
      } else {
        setError(null);
        setWarning(null);
      }
    } catch {
      const msg = "Couldn't reach the console dev server (is it still running?).";
      if (hasData.current) setWarning(msg);
      else setError(msg);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // A client closed on a call who paid later from their link is fulfilled by the agency on its
  // own, but only the console can create their clients/ folder. Finish any such close now, and
  // reload if one turned a lead into a client.
  useEffect(() => {
    fetch('/api/sales/sweep', { method: 'POST' })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.converted) && d.converted.length) load();
      })
      .catch(() => {});
  }, [load]);

  // Deep-link: /leads?open={id} opens that lead once it has loaded — the back-link a meeting's
  // "View lead" uses. Waits for the leads to arrive so the id can resolve, then strips the query
  // so a later refresh or close doesn't reopen it. One-shot via the ref guard.
  useEffect(() => {
    if (openParamRead.current || loading) return;
    const id = searchParams.get('open');
    if (!id) {
      openParamRead.current = true;
      return;
    }
    if (leads.some((l) => l.id === id)) {
      // Needs attention's row for open tasks lands on the To do tab (?tab=todo).
      if (searchParams.get('tab') === 'todo') showTodo(id);
      else showLead(id);
      // The chooser's + New lead lands here with the new lead's name field already live.
      if (searchParams.get('fresh') === '1') setFreshId(id);
      openParamRead.current = true;
      // Only the deep-link goes: the view and filters in the query stay.
      const rest = new URLSearchParams(searchParams.toString());
      rest.delete('open');
      rest.delete('fresh');
      rest.delete('tab');
      router.replace(rest.toString() ? `${pathname}?${rest}` : pathname);
    }
  }, [loading, leads, searchParams, router, pathname, showLead, showTodo]);

  /** Writes the view and filters to the URL, keeping anything else in it. */
  const writeQuery = useCallback(
    (nextView: BoardView, nextFilters: LeadFilters) => {
      const q = filtersToQuery(nextView, nextFilters, new URLSearchParams(searchParams.toString())).toString();
      router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
    },
    [router, searchParams, pathname],
  );

  // The view to show: the URL's, else this viewer's last one. A remembered Grid is written to the
  // URL too, so the address always says what's on screen.
  useEffect(() => {
    const v = initialView(query.view, readStoredView());
    setViewState(v);
    if (!query.view && v !== 'kanban') writeQuery(v, filters);
  }, [query.view, filters, writeQuery]);

  const setView = (v: BoardView) => {
    setViewState(v);
    storeView(v);
    writeQuery(v, filters);
  };
  /** A change of filters keeps the view: Kanban stays Kanban, Grid stays Grid. */
  const setFilters = (f: LeadFilters) => writeQuery(view, f);

  useEffect(() => {
    if (!callsOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !e.defaultPrevented) setCallsOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [callsOpen]);

  /**
   * Commit a change to one lead, optimistically.
   *
   * The board must not wait on a round-trip — a card that snaps back for 200ms after every
   * drop feels broken. So state moves first and the request reconciles; a failure surfaces
   * as the warn banner and the next refresh puts things back.
   */
  const patch = useCallback(
    // Accepts any valid lead field subset — including nullable optional fields (email, trade).
    async (id: string, next: Partial<QueuedLead> & Record<string, unknown>) => {
      setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, ...next } as QueuedLead : l)));
      try {
        const res = await fetch('/api/leads', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, ...next }),
        });
        if (!res.ok) {
          // A refused move (a New client stays put; only the wizard makes one) says why, and the
          // reload puts the card back where the server has it.
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          setWarning(res.status === 409 && err.error ? err.error : "That change didn't save.");
          load();
          return;
        }
        const data = (await res.json()) as { lead?: QueuedLead };
        // Take the server's copy — it owns updatedAt and the activity trail.
        if (data.lead) setLeads((prev) => prev.map((l) => (l.id === id ? data.lead! : l)));
      } catch {
        setWarning("That change didn't save.");
      }
    },
    [load],
  );

  /** The phone's Move to sheet, by the board's own rule: New client asks, a client stays. */
  const moveTo = useCallback(
    (id: string, to: LeadStage) => {
      const lead = leads.find((l) => l.id === id);
      if (!lead) return;
      const action = dropAction(lead.stage, to);
      if (action === 'ask-close') setAskClose(id);
      else if (action === 'move' && to !== lead.stage) patch(id, { stage: to });
    },
    [leads, patch],
  );

  const extrasFor = useCallback(
    (lead: QueuedLead): FaceExtras => ({
      close: closes[lead.id] ?? null,
      siteBuild: siteBuildFor(lead, tiles ?? []),
      signedUp: Boolean(signedUp[lead.id]),
      // The top contender star (2026-11-18): saved on the lead, so it survives a reload and a move,
      // and in its trail (PATCH records it).
      onToggleStar: () => patch(lead.id, { starred: !lead.starred }),
      // The starred task on the card face opens the lead on its To do tab.
      onOpenTodo: () => showTodo(lead.id),
    }),
    [closes, signedUp, patch, showTodo, tiles],
  );

  /**
   * Create a lead by hand and open it.
   *
   * Not optimistic, unlike patch: the server owns the id, and inventing one locally would mean
   * every subsequent edit in the modal patched a record that doesn't exist. A round-trip is the
   * right cost here anyway — this is one deliberate click, not a drag.
   */
  const createLead = useCallback(async () => {
    setCreating(true);
    try {
      const res = await fetch('/api/leads', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as { lead?: QueuedLead; error?: string };
      if (!res.ok || !data.lead) {
        setWarning(data.error ?? "That lead couldn't be created.");
        return;
      }
      setLeads((prev) => [data.lead!, ...prev]);
      setFreshId(data.lead.id);
      setOpenId(data.lead.id);
    } catch {
      setWarning("That lead couldn't be created.");
    } finally {
      setCreating(false);
    }
  }, []);

  // New lead (Xander, 2026-11-18): in the brand's coral with a soft glow; on hover it lifts, the glow
  // grows and a sheen crosses it. Still under reduced motion. A size smaller since 2026-11-27, to sit
  // in the one-line header (Live Leads controls mockup A).
  const newLeadButton = (
    <button
      type="button"
      data-new-lead=""
      onClick={createLead}
      disabled={creating}
      className="group relative inline-flex h-9 items-center gap-2 overflow-hidden rounded-[10px] px-4 text-[14px] font-semibold tracking-[0.01em] text-[var(--on-accent-2)] shadow-[0_10px_26px_-12px_var(--accent-glow),inset_0_1px_0_rgba(255,255,255,0.22)] transition-[transform,box-shadow] duration-200 ease-out hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-12px_var(--accent-glow),inset_0_1px_0_rgba(255,255,255,0.22)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-2)] disabled:opacity-70 motion-reduce:transition-none motion-reduce:hover:translate-y-0"
      style={{ background: 'linear-gradient(135deg, var(--accent-2) 0%, color-mix(in srgb, var(--accent-2) 76%, #000) 100%)' }}
    >
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent opacity-0 transition-[left,opacity] duration-700 ease-out group-hover:left-[120%] group-hover:opacity-100 motion-reduce:hidden"
      />
      {creating ? (
        <CircleNotch size={15} className="relative animate-spin" />
      ) : (
        <Plus size={15} weight="bold" className="relative transition-transform duration-200 group-hover:rotate-90 motion-reduce:transition-none motion-reduce:group-hover:rotate-0" />
      )}
      <span className="relative">New lead</span>
    </button>
  );


  const removeLead = useCallback(
    async (id: string) => {
      setLeads((prev) => prev.filter((l) => l.id !== id));
      setOpenId(null);
      try {
        const res = await fetch('/api/leads', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id }),
        });
        if (!res.ok) {
          setWarning("That lead couldn't be deleted.");
          load();
        }
      } catch {
        setWarning("That lead couldn't be deleted.");
        load();
      }
    },
    [load],
  );

  // Live Leads is everything that hasn't moved to Client Lead Cards.
  const live = leads.filter((l) => !inClientCards(l));
  const openLead = leads.find((l) => l.id === openId) ?? null;
  const openCall = openLead?.callId ? calls.find((c) => c.callId === openLead.callId) ?? null : null;

  const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
  const addedThisWeek = live.filter((l) => Date.now() - l.receivedAt < WEEK_MS).length;
  const lede =
    live.length === 0
      ? "No leads yet — they arrive from the site's interest form and the demo agent, or you can add one by hand."
      : `${live.length} lead${live.length !== 1 ? 's' : ''} · ${addedThisWeek} added this week`;

  // What the filters let through, in either view (lib/leadFilters.ts).
  const shown = applyFilters(live, filters, Date.now());
  const options = filterOptions(live, filters);

  return (
    <div className="relative z-10 flex h-full flex-col">
      <RefreshButton onClick={load} busy={refreshing} />

      {warning && !error && (
        <WarnBanner
          message={warning}
          onRetry={load}
          onDismiss={() => setWarning(null)}
          busy={refreshing}
        />
      )}

      {/* No "Reading…" screen (2026-11-27, no layout shift while loading): the page draws its header,
          filters, Mock-up sites row and columns at once, as placeholders the size of what they hold,
          and the leads fill those same places. */}
      {!loading && error ? (
        <div className="flex flex-1 items-start justify-start px-6 py-10 md:px-10">
          <div className="panel max-w-md p-6">
            <h3
              className="mb-1 font-display text-base font-medium"
              style={{ color: 'var(--danger)' }}
            >
              Couldn&apos;t load leads
            </h3>
            <p className="text-xs text-fg2">{error}</p>
            <button type="button" onClick={load} className="btn btn-sm mt-3" disabled={refreshing}>
              <ArrowsClockwise size={13} className={refreshing ? 'animate-spin' : undefined} /> Try
              again
            </button>
          </div>
        </div>
      ) : (
        // The board fits the window (2026-11-18): the header stays put and the board takes the rest
        // of the height, its columns scrolling their own cards (LeadBoard).
        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 w-full flex-1 flex-col px-6 pt-6 pb-3 md:px-8">
            {/* One line (Xander, 2026-11-27, Live Leads controls mockup A): Back, the heading and the
                count on the left, New lead on the right. It was two lines under a 34px heading, and
                with the filters and the Site builds strip it pushed the columns ~255px down. */}
            <header data-live-header="" className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              <Link href="/leads" data-back="" className="btn btn-sm gap-1.5">
                <ArrowLeft size={13} /> {BOARD.backButton}
              </Link>
              <h1 className="font-display text-[26px] font-semibold leading-none tracking-tightish text-fg">{BOARD.live}</h1>
              <span className="text-xs text-fg3">{loading ? <Skeleton w={150} h={10} /> : lede}</span>
              <div className="ml-auto flex shrink-0 items-center gap-2">
                <Link href="/leads/emails" data-cold-emails-link="" className="btn btn-sm">Cold emails</Link>
                {newLeadButton}
              </div>
            </header>

            {moved.length > 0 && (
              <div className="mb-2.5 flex flex-wrap items-center gap-3 rounded-[10px] border px-3 py-1.5 text-[13px]" style={{ background: 'var(--ok-glow)', borderColor: 'rgba(63,143,92,0.35)' }}>
                <strong className="font-semibold">{BOARD.moved(moved)}</strong>
                <Link href="/leads/clients" className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>{BOARD.clientCards}</Link>
                <button type="button" onClick={() => setMoved([])} aria-label="Dismiss" className="ml-auto text-fg3 hover:text-fg"><X size={13} /></button>
              </div>
            )}

            {loading ? (
              <FiltersSkeleton />
            ) : live.length > 0 && (
              <LeadFiltersBar
                filters={filters}
                onChange={setFilters}
                view={view}
                onView={setView}
                shown={shown.length}
                total={live.length}
                options={options}
                callCount={calls.length}
                onShowCalls={() => setCallsOpen(true)}
              />
            )}

            <div data-board-area="" aria-busy={loading || undefined} className="min-h-0 flex-1">
            {loading ? (
              view === 'grid' || narrow ? (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {[0, 1, 2, 3].map((i) => <LeadCardSkeleton key={i} />)}
                </div>
              ) : (
                <LeadBoard
                  leads={[]}
                  loading
                  onOpen={showLead}
                  onPlace={patch}
                  onAskClose={setAskClose}
                  tiles={[]}
                  tilesLoading
                  extrasFor={extrasFor}
                  lastSeenAt={lastSeenAt}
                />
              )
            ) : live.length === 0 ? (
              <div className="flex flex-col items-center gap-3 py-16">
                <p className="max-w-sm text-center text-xs text-fg3">
                  No leads yet. They arrive from the site&apos;s interest form and from calls to
                  the demo agent — or add one yourself, for a referral or someone who called you
                  directly.
                </p>
                {newLeadButton}
              </div>
            ) : view === 'grid' ? (
              // Grid stays Grid when filtered; with no filters it shows every lead.
              <div className="no-scrollbar h-full overflow-y-auto">
                {shown.length > 0 ? (
                  <LeadGrid leads={shown} onOpen={showLead} extrasFor={extrasFor} lastSeenAt={lastSeenAt} />
                ) : (
                  <p data-no-match="" className="py-16 text-center text-xs text-fg3">{FILTER_UI.none}</p>
                )}
              </div>
            ) : narrow ? (
              <div className="no-scrollbar h-full overflow-y-auto">
                <PhoneBoard leads={shown} onOpen={showLead} onMoveTo={moveTo} extrasFor={extrasFor} lastSeenAt={lastSeenAt} />
              </div>
            ) : (
              // Kanban stays Kanban when filtered: only the matching cards, in their columns.
              <LeadBoard
                leads={shown}
                onOpen={showLead}
                onPlace={patch}
                onAskClose={setAskClose}
                onAskBuild={(id, vertical) => setAskBuild({ id, vertical })}
                tiles={tiles ?? []}
                tilesLoading={tiles === null}
                extrasFor={extrasFor}
                lastSeenAt={lastSeenAt}
              />
            )}
            </div>
          </div>
        </div>
      )}

      {askClose && (
        <CloseDialog
          id={askClose}
          business={leads.find((l) => l.id === askClose)?.businessName ?? ''}
          onCancel={() => setAskClose(null)}
        />
      )}

      {callsOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="absolute inset-0" style={{ background: 'rgba(20,18,12,0.42)', backdropFilter: 'blur(2px)' }} onClick={() => setCallsOpen(false)} />
          <div role="dialog" aria-modal="true" aria-label={FILTER_UI.demoCalls} data-demo-calls-window="" className="panel relative flex h-[86vh] w-full max-w-[820px] flex-col overflow-hidden">
            <div className="flex items-center gap-3 border-b border-rule px-4 py-3">
              <h2 className="min-w-0 flex-1 font-display text-xl font-semibold leading-none">{FILTER_UI.demoCalls}</h2>
              <button type="button" onClick={() => setCallsOpen(false)} aria-label="Close" className="rounded p-1 text-fg3 hover:text-fg"><X size={16} /></button>
            </div>
            <div className="no-scrollbar flex-1 overflow-y-auto p-4">
              <CallsTab calls={calls} onOpenLead={(id) => { setCallsOpen(false); showLead(id); }} />
            </div>
          </div>
        </div>
      )}

      {askBuild && (() => {
        const lead = leads.find((l) => l.id === askBuild.id);
        const tile = (tiles ?? []).find((t) => t.vertical === askBuild.vertical);
        if (!lead || !tile) return null;
        const chip = chipsFor(lead).find((t) => t.kind === 'vertical');
        return (
          <SiteBuildDialog
            leadId={lead.id}
            business={lead.businessName}
            leadTrade={chip && chip.kind === 'vertical' ? { id: chip.id, label: tradeLabel(chip.id) } : null}
            tile={tile}
            onCancel={() => setAskBuild(null)}
          />
        );
      })()}

      {openLead && (
        <LeadModal
          lead={openLead}
          initialTab={openTab}
          call={openCall}
          siteUrl={siteUrl}
          startEditing={freshId === openLead.id ? 'businessName' : undefined}
          canResumeClose={resumable.includes(openLead.id) && openLead.stage !== 'client'}
          onClose={() => {
            setOpenId(null);
            setOpenTab(undefined);
            setFreshId(null);
          }}
          // A sales-tool field may be null to clear it (websiteUrl, mainTown), which the lead type
          // spells as absent; the optimistic merge and the server both read it that way.
          onPatch={(p) => patch(openLead.id, p as Partial<QueuedLead> & Record<string, unknown>)}
          onLeadChanged={(l) => setLeads((prev) => prev.map((x) => (x.id === l.id ? l : x)))}
          onDelete={removeLead}
          onAddToCalendar={() => {
            const p = new URLSearchParams({ create: '1', leadId: openLead.id });
            if (openLead.businessName) p.set('business', openLead.businessName);
            if (openLead.name) p.set('name', openLead.name);
            if (openLead.trade) p.set('trade', openLead.trade);
            if (openLead.phone) p.set('phone', openLead.phone);
            router.push(`/calendar?${p.toString()}`);
          }}
        />
      )}

    </div>
  );
}
