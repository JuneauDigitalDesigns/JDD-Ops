'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowsClockwise, Browser, CircleNotch, Plus, X } from '@phosphor-icons/react';
import type { DemoCall, LeadStage, QueuedLead } from '@/lib/leadTypes';
import { useBoardOpened } from '@/lib/useBoardOpened';
import { dropAction, inClientCards } from '@/lib/leadStages';
import { BOARD } from '@/lib/lead-board-copy';
import type { CloseChip } from '@/lib/closeSteps';
import CloseDialog from './CloseDialog';
import PhoneBoard from './PhoneBoard';
import type { FaceExtras } from './LeadCard';
import PageHeader from '@/components/shell/PageHeader';
import RefreshButton from '@/components/shell/RefreshButton';
import WarnBanner from '@/components/shell/WarnBanner';
import CallsTab from './CallsTab';
import LeadBoard from './LeadBoard';
import LeadModal from './LeadModal';
import BoardSitePreview from './BoardSitePreview';
import { leadSlugs } from '@/lib/leadSlug';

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

type Tab = 'board' | 'calls';

export default function LeadsView() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [leads, setLeads] = useState<QueuedLead[]>([]);
  /** Each lead's preview address (/leads/live/{slug}); a name two leads share gets a suffix. */
  const previewSlugs = useMemo(() => leadSlugs(leads), [leads]);
  const [calls, setCalls] = useState<DemoCall[]>([]);
  const [siteUrl, setSiteUrl] = useState('https://juneaudigitaldesigns.com');
  const [tab, setTab] = useState<Tab>('board');
  const [openId, setOpenId] = useState<string | null>(null);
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
  /** The board's Site preview window (2026-11-18: it left the sales tool for the board). */
  const [previewOpen, setPreviewOpen] = useState(false);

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
      setOpenId(id);
      // The chooser's + New lead lands here with the new lead's name field already live.
      if (searchParams.get('fresh') === '1') setFreshId(id);
      openParamRead.current = true;
      router.replace('/leads/live');
    }
  }, [loading, leads, searchParams, router]);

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
      signedUp: Boolean(signedUp[lead.id]),
      // The top contender star (2026-11-18): saved on the lead, so it survives a reload and a move,
      // and in its trail (PATCH records it).
      onToggleStar: () => patch(lead.id, { starred: !lead.starred }),
    }),
    [closes, signedUp, patch],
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

  const newLeadButton = (
    <button
      type="button"
      onClick={createLead}
      disabled={creating}
      className="btn btn-sm btn-primary"
    >
      {creating ? (
        <CircleNotch size={13} className="animate-spin" />
      ) : (
        <Plus size={13} weight="bold" />
      )}{' '}
      New lead
    </button>
  );

  const sitePreviewButton = (
    <button type="button" data-open-site-preview="" onClick={() => setPreviewOpen(true)} className="btn btn-sm">
      <Browser size={13} /> {BOARD.sitePreview}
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

  const tabButton = (id: Tab, label: string, count: number) => (
    <button
      key={id}
      type="button"
      onClick={() => setTab(id)}
      className="rounded-[7px] border px-3 py-1 text-xs transition-colors"
      style={{
        borderColor: tab === id ? 'var(--accent)' : 'var(--rule)',
        background: tab === id ? 'var(--accent-glow)' : 'transparent',
        color: tab === id ? 'var(--accent)' : 'var(--fg-2)',
      }}
    >
      {label} <span className="text-fg3">{count}</span>
    </button>
  );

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

      {loading ? (
        <div className="flex flex-1 items-center justify-center">
          <p className="meta text-fg3">Reading the lead queue …</p>
        </div>
      ) : error ? (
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
            <Link href="/leads" className="mb-1 inline-block text-[13px] text-fg2 hover:text-fg">{BOARD.back}</Link>
            <PageHeader title={BOARD.live} lede={lede} actions={<div className="flex items-center gap-2">{live.length > 0 && sitePreviewButton}{newLeadButton}</div>} />

            {moved.length > 0 && (
              <div className="mb-3 flex flex-wrap items-center gap-3 rounded-[10px] border px-3 py-[9px] text-[13px]" style={{ background: 'var(--ok-glow)', borderColor: 'rgba(63,143,92,0.35)' }}>
                <strong className="font-semibold">{BOARD.moved(moved)}</strong>
                <Link href="/leads/clients" className="text-xs font-semibold" style={{ color: 'var(--accent)' }}>{BOARD.clientCards}</Link>
                <button type="button" onClick={() => setMoved([])} aria-label="Dismiss" className="ml-auto text-fg3 hover:text-fg"><X size={13} /></button>
              </div>
            )}

            <div className="mb-5 flex items-center gap-2">
              {tabButton('board', 'Board', live.length)}
              {tabButton('calls', 'Calls', calls.length)}
            </div>

            <div data-board-area="" className="min-h-0 flex-1">
            {tab === 'board' ? (
              live.length === 0 ? (
                <div className="flex flex-col items-center gap-3 py-16">
                  <p className="max-w-sm text-center text-xs text-fg3">
                    No leads yet. They arrive from the site&apos;s interest form and from calls to
                    the demo agent — or add one yourself, for a referral or someone who called you
                    directly.
                  </p>
                  {newLeadButton}
                </div>
              ) : narrow ? (
                <div className="no-scrollbar h-full overflow-y-auto">
                  <PhoneBoard leads={live} onOpen={setOpenId} onMoveTo={moveTo} extrasFor={extrasFor} lastSeenAt={lastSeenAt} />
                </div>
              ) : (
                <LeadBoard
                  leads={live}
                  onOpen={setOpenId}
                  onPlace={patch}
                  onAskClose={setAskClose}
                  extrasFor={extrasFor}
                  lastSeenAt={lastSeenAt}
                />
              )
            ) : (
              <div className="no-scrollbar h-full overflow-y-auto">
                <CallsTab calls={calls} onOpenLead={setOpenId} />
              </div>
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

      {previewOpen && (
        <BoardSitePreview
          leads={live}
          previewSlugs={previewSlugs}
          onPatch={(id, p) => patch(id, p as Partial<QueuedLead> & Record<string, unknown>)}
          onReplace={(next) => setLeads((prev) => prev.map((l) => (l.id === next.id ? next : l)))}
          onClose={() => setPreviewOpen(false)}
        />
      )}

      {openLead && (
        <LeadModal
          lead={openLead}
          call={openCall}
          siteUrl={siteUrl}
          startEditing={freshId === openLead.id ? 'businessName' : undefined}
          canResumeClose={resumable.includes(openLead.id) && openLead.stage !== 'client'}
          onClose={() => {
            setOpenId(null);
            setFreshId(null);
          }}
          // A sales-tool field may be null to clear it (websiteUrl, mainTown), which the lead type
          // spells as absent; the optimistic merge and the server both read it that way.
          onPatch={(p) => patch(openLead.id, p as Partial<QueuedLead> & Record<string, unknown>)}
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
