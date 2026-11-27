'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { ArrowsClockwise } from '@phosphor-icons/react';
import type { Ticket, TicketStatus } from '@jdd/schema';
import { useBoardOpened } from '@/lib/useBoardOpened';
import type { SavedReply, TicketConsoleMeta } from '@/lib/ticketConsoleMeta';
import type { TicketClients } from '@/lib/ticketClients';
import {
  isNewTicket,
  newSinceFor,
  turnOf,
  visibleRows,
  type SortId,
  type TicketRow,
  type ViewId,
} from '@/lib/ticketView';
import PageHeader from '@/components/shell/PageHeader';
import RefreshButton from '@/components/shell/RefreshButton';
import WarnBanner from '@/components/shell/WarnBanner';
import TicketList from './TicketList';
import TicketDetail from './TicketDetail';
import s from './tickets.module.css';

/**
 * The Tickets page: the operator's support queue as one list with smart views, a qualifier search
 * and a full-view ticket that replaces the list (the approved mockup's Top bar design).
 *
 * Error discipline is the console's house rule (LeadsView): a failed refresh never replaces the
 * view. You keep the last-known tickets and get a dismissible banner; a hard error only when there
 * is genuinely nothing to show.
 *
 * Internal notes, follow-up dates and read stamps are console-only (lib/ticketConsoleMeta) and go
 * through /api/tickets/meta. Only replies and status changes go through /api/tickets, which is the
 * one route that writes the shared ticket and emails the client.
 */

interface ListResponse {
  tickets?: Ticket[];
  meta?: Record<string, TicketConsoleMeta>;
  clients?: TicketClients;
  savedReplies?: SavedReply[];
  sample?: boolean;
  error?: string;
}

export type TicketPatch = { status?: TicketStatus; message?: string };
export type MetaBody = { note: string } | { followUpAt: number | null } | { read: true };

const isTyping = (el: Element | null) => Boolean(el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));

export default function TicketsView() {
  const searchParams = useSearchParams();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [meta, setMeta] = useState<Record<string, TicketConsoleMeta>>({});
  const [clients, setClients] = useState<TicketClients>({});
  const [savedReplies, setSavedReplies] = useState<SavedReply[]>([]);
  const [sample, setSample] = useState(false);
  const [checkedAt, setCheckedAt] = useState<number | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const hasData = useRef(false);

  const [view, setView] = useState<ViewId>('needs');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortId>('wait');
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [cursor, setCursor] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);
  /** For the open ticket: when its "New" tags count from, frozen at the moment it was opened. */
  const [openSince, setOpenSince] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const searchRef = useRef<HTMLInputElement>(null);
  const replyRef = useRef<HTMLTextAreaElement>(null);

  /** When this board's "new" marks count from: the opening before this one, in console KV (lib/boardOpened). */
  const lastSeenAt = useBoardOpened('tickets', 'mark');
  const deepLinkOpened = useRef(false);

  // Wait times and follow-ups move with the clock.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/tickets', { cache: 'no-store' });
      const data = (await res.json()) as ListResponse;
      const list = data.tickets ?? [];
      setTickets(list);
      setMeta(data.meta ?? {});
      setClients(data.clients ?? {});
      setSavedReplies(data.savedReplies ?? []);
      setSample(Boolean(data.sample));
      setNow(Date.now());
      hasData.current = list.length > 0;

      if (data.error) {
        if (list.length === 0) setError(data.error);
        else setWarning(data.error);
      } else {
        setError(null);
        setWarning(null);
        setCheckedAt(Date.now());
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

  const rows: TicketRow[] = useMemo(
    () => tickets.map((t) => ({ ticket: t, meta: meta[t.id], clientName: clients[t.siteSlug]?.name ?? t.siteSlug })),
    [tickets, meta, clients],
  );
  const shown = useMemo(
    () => visibleRows(rows, { view, query, sort, boardSince: lastSeenAt, now }),
    [rows, view, query, sort, lastSeenAt, now],
  );

  useEffect(() => {
    if (cursor > Math.max(0, shown.length - 1)) setCursor(Math.max(0, shown.length - 1));
  }, [shown.length, cursor]);

  // ── Writes ──

  const changeMeta = useCallback(async (id: string, body: MetaBody) => {
    // Optimistic for the date and the read stamp; a note waits for the server's stamped copy.
    if ('followUpAt' in body || 'read' in body) {
      setMeta((prev) => {
        const cur = prev[id] ?? { notes: [] };
        const next = { ...cur };
        if ('read' in body) next.lastReadAt = Date.now();
        else if (body.followUpAt === null) delete next.followUpAt;
        else next.followUpAt = body.followUpAt;
        return { ...prev, [id]: next };
      });
    }
    try {
      const res = await fetch('/api/tickets/meta', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...body }),
      });
      if (!res.ok) {
        if (!('read' in body)) setWarning("That change didn't save.");
        return false;
      }
      const data = (await res.json()) as { meta?: TicketConsoleMeta };
      if (data.meta) setMeta((prev) => ({ ...prev, [id]: data.meta! }));
      return true;
    } catch {
      if (!('read' in body)) setWarning("That change didn't save.");
      return false;
    }
  }, []);

  /**
   * A reply or status change, optimistically for the status. A reply is left to the server echo
   * so the thread shows the stamped message. This route emails the client.
   */
  const patch = useCallback(async (id: string, next: TicketPatch) => {
    if (next.status !== undefined) {
      setTickets((prev) => prev.map((t) => (t.id === id ? { ...t, status: next.status! } : t)));
    }
    try {
      const res = await fetch('/api/tickets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...next }),
      });
      if (!res.ok) {
        setWarning("That change didn't save.");
        return false;
      }
      const data = (await res.json()) as { ticket?: Ticket };
      if (data.ticket) setTickets((prev) => prev.map((t) => (t.id === id ? data.ticket! : t)));
      return true;
    } catch {
      setWarning("That change didn't save.");
      return false;
    }
  }, []);

  const setStatusMany = useCallback(
    async (ids: string[], status: TicketStatus) => {
      setSelected(new Set());
      await Promise.all(ids.map((id) => patch(id, { status })));
    },
    [patch],
  );

  const removeTicket = useCallback(
    async (id: string) => {
      setTickets((prev) => prev.filter((t) => t.id !== id));
      setOpenId(null);
      try {
        const res = await fetch('/api/tickets', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id }),
        });
        if (!res.ok) {
          setWarning("That ticket couldn't be deleted.");
          load();
        }
      } catch {
        setWarning("That ticket couldn't be deleted.");
        load();
      }
    },
    [load],
  );

  const savedReplyCall = useCallback(async (method: 'POST' | 'DELETE', body: { text: string } | { id: string }) => {
    try {
      const res = await fetch('/api/tickets/saved-replies', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { savedReplies?: SavedReply[] };
      if (!res.ok || !data.savedReplies) {
        setWarning("That change didn't save.");
        return;
      }
      setSavedReplies(data.savedReplies);
    } catch {
      setWarning("That change didn't save.");
    }
  }, []);

  // ── Opening and moving ──

  const open = useCallback(
    (id: string) => {
      const m = meta[id];
      setOpenSince(newSinceFor(lastSeenAt, m));
      setOpenId(id);
      const i = shown.findIndex((r) => r.ticket.id === id);
      if (i > -1) setCursor(i);
      // Opening reads it: its dot clears, and only its own.
      const t = tickets.find((x) => x.id === id);
      if (t && isNewTicket(t, lastSeenAt, m)) changeMeta(id, { read: true });
      try {
        const url = new URL(window.location.href);
        url.searchParams.set('open', id);
        window.history.replaceState(null, '', url);
      } catch {}
      window.scrollTo({ top: 0 });
    },
    [meta, lastSeenAt, shown, tickets, changeMeta],
  );

  const back = useCallback(() => {
    setOpenId(null);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('open');
      window.history.replaceState(null, '', url);
    } catch {}
  }, []);

  const step = useCallback(
    (d: number) => {
      if (!shown.length) return;
      const i = shown.findIndex((r) => r.ticket.id === openId);
      const nextI = i === -1 ? 0 : (i + d + shown.length) % shown.length;
      open(shown[nextI].ticket.id);
    },
    [shown, openId, open],
  );

  // Honour ?open={id} (the briefing and the client email link here) once, after the first load.
  useEffect(() => {
    if (deepLinkOpened.current || loading) return;
    const want = searchParams.get('open');
    if (want && tickets.some((t) => t.id === want)) {
      deepLinkOpened.current = true;
      open(want);
    }
  }, [loading, tickets, searchParams, open]);

  const openTicket = tickets.find((t) => t.id === openId) ?? null;

  // ── Keyboard ──

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(document.activeElement)) {
        if (e.key === 'Escape') (document.activeElement as HTMLElement).blur();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (openTicket) {
        if (e.key === 'Escape') back();
        else if (e.key === 'j') step(1);
        else if (e.key === 'k') step(-1);
        else if (e.key === 'r') {
          e.preventDefault();
          replyRef.current?.focus();
        } else if (e.key === 'e' && openTicket.status !== 'resolved') patch(openTicket.id, { status: 'resolved' });
        return;
      }

      if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }
      if (!shown.length) return;
      if (e.key === 'j' || e.key === 'ArrowDown') {
        e.preventDefault();
        setCursor((c) => Math.min(shown.length - 1, c + 1));
      } else if (e.key === 'k' || e.key === 'ArrowUp') {
        e.preventDefault();
        setCursor((c) => Math.max(0, c - 1));
      } else if (e.key === 'Enter' || e.key === 'r') {
        // r opens the ticket with the reply box focused.
        const r = shown[cursor];
        if (!r) return;
        e.preventDefault();
        open(r.ticket.id);
        if (e.key === 'r') setTimeout(() => replyRef.current?.focus(), 0);
      } else if (e.key === 'x') {
        const r = shown[cursor];
        if (r) toggleSelect(r.ticket.id);
      } else if (e.key === 'e') {
        const r = shown[cursor];
        if (r && r.ticket.status !== 'resolved') patch(r.ticket.id, { status: 'resolved' });
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [openTicket, shown, cursor, back, step, open, patch]);

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  // ── Header ──

  const needCount = tickets.filter((t) => turnOf(t) === 'needs').length;
  const newCount = tickets.filter((t) => isNewTicket(t, lastSeenAt, meta[t.id])).length;
  const lede =
    tickets.length === 0
      ? 'Queue connected, no tickets'
      : `${tickets.length} ticket${tickets.length !== 1 ? 's' : ''} · ${needCount} needing a reply · ${newCount} new since the last look`;

  return (
    <div className="relative z-10 flex h-full flex-col">
      <RefreshButton onClick={load} busy={refreshing} />

      {warning && !error && (
        <WarnBanner message={warning} onRetry={load} onDismiss={() => setWarning(null)} busy={refreshing} />
      )}

      {loading ? (
        <div className="flex flex-1 items-center justify-center">
          <p className="meta text-fg3">Reading the ticket queue …</p>
        </div>
      ) : error ? (
        <div className="flex flex-1 items-start justify-start px-6 py-10 md:px-10">
          <div className="panel max-w-md p-6">
            <h3 className="mb-1 font-display text-base font-medium" style={{ color: 'var(--danger)' }}>
              Couldn&apos;t load tickets
            </h3>
            <p className="text-xs text-fg2">{error}</p>
            <button type="button" onClick={load} className="btn btn-sm mt-3" disabled={refreshing}>
              <ArrowsClockwise size={13} className={refreshing ? 'animate-spin' : undefined} /> Try again
            </button>
          </div>
        </div>
      ) : (
        <div className="no-scrollbar flex-1 overflow-y-auto">
          <div className="w-full px-4 py-6 md:px-8">
            <PageHeader
              title="Tickets"
              lede={lede}
              actions={
                sample ? (
                  <span className="rounded-full border border-rule px-2.5 py-0.5 text-2xs font-semibold text-fg3" style={{ background: 'var(--surface)' }}>
                    Sample data
                  </span>
                ) : undefined
              }
            />
            <div className={s.page}>
              {openTicket ? (
                <TicketDetail
                  ticket={openTicket}
                  meta={meta[openTicket.id]}
                  client={clients[openTicket.siteSlug]}
                  clients={clients}
                  allTickets={tickets}
                  position={shown.findIndex((r) => r.ticket.id === openTicket.id)}
                  total={shown.length}
                  newSince={openSince}
                  now={now}
                  savedReplies={savedReplies}
                  replyRef={replyRef}
                  onBack={back}
                  onStep={step}
                  onOpen={open}
                  onPatch={(p) => patch(openTicket.id, p)}
                  onMeta={(b) => changeMeta(openTicket.id, b)}
                  onDelete={() => removeTicket(openTicket.id)}
                  onSaveReply={(text) => savedReplyCall('POST', { text })}
                  onRemoveReply={(id) => savedReplyCall('DELETE', { id })}
                />
              ) : (
                <TicketList
                  rows={rows}
                  shown={shown}
                  view={view}
                  query={query}
                  sort={sort}
                  cursor={cursor}
                  selected={selected}
                  boardSince={lastSeenAt}
                  now={now}
                  checkedAt={checkedAt}
                  searchRef={searchRef}
                  onView={(v) => {
                    setView(v);
                    setCursor(0);
                  }}
                  onQuery={(q) => {
                    setQuery(q);
                    setCursor(0);
                  }}
                  onSort={setSort}
                  onOpen={open}
                  onToggle={toggleSelect}
                  onClearSelection={() => setSelected(new Set())}
                  onBulk={(status) => setStatusMany([...selected], status)}
                />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
