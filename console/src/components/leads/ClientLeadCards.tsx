'use client';
// Client Lead Cards (board mockup v4, Mockup G; Xander 2026-11-15): the lead cards of businesses
// that became clients, newest client first. A New client moves here from Live Leads 24 hours after
// the close wizard converted it. The cards don't drag: they are done moving. Opening one shows the
// lead card with whatever was saved about that client, without the Sales tool (`clientCard`).
//
// Search covers business, contact, phone, email, trade and town, the facts the card shows.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { MagnifyingGlass } from '@phosphor-icons/react';
import PageHeader from '@/components/shell/PageHeader';
import WarnBanner from '@/components/shell/WarnBanner';
import { becameClientAt, inClientCards } from '@/lib/leadStages';
import { leadFaceFacts } from './cardFace';
import { BOARD } from '@/lib/lead-board-copy';
import type { DemoCall, QueuedLead } from '@/lib/leadTypes';
import { LeadFace } from './LeadCard';
import LeadModal from './LeadModal';

const DAY_FORMAT = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' });

function haystack(lead: QueuedLead): string {
  const face = leadFaceFacts(lead);
  return [lead.businessName, lead.name, lead.phone, lead.email ?? '', face.town ?? '', ...face.trades.map((t) => t.label)]
    .join(' ')
    .toLowerCase();
}

export default function ClientLeadCards() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [leads, setLeads] = useState<QueuedLead[] | null>(null);
  const [calls, setCalls] = useState<DemoCall[]>([]);
  const [siteUrl, setSiteUrl] = useState('https://juneaudigitaldesigns.com');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const openParamRead = useRef(false);

  const load = useCallback(async () => {
    try {
      const [leadRes, callRes] = await Promise.all([
        fetch('/api/leads', { cache: 'no-store' }),
        fetch('/api/leads/calls', { cache: 'no-store' }),
      ]);
      const data = (await leadRes.json()) as { leads?: QueuedLead[]; siteUrl?: string; error?: string };
      const callData = (await callRes.json().catch(() => ({}))) as { calls?: DemoCall[] };
      setLeads(data.leads ?? []);
      setCalls(callData.calls ?? []);
      if (data.siteUrl) setSiteUrl(data.siteUrl);
      if (data.error) setWarning(data.error);
    } catch {
      setLeads((prev) => prev ?? []);
      setWarning("Couldn't reach the console dev server (is it still running?).");
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // A link to a lead (/leads?open={id}, sent here by the chooser's page) opens it once loaded.
  useEffect(() => {
    if (openParamRead.current || leads === null) return;
    openParamRead.current = true;
    const id = searchParams.get('open');
    if (id && leads.some((l) => l.id === id)) setOpenId(id);
    if (id) router.replace('/leads/clients');
  }, [leads, searchParams, router]);

  const clients = useMemo(
    () =>
      (leads ?? [])
        .filter(inClientCards)
        .sort((a, b) => (becameClientAt(b) ?? b.clientCardsAt ?? 0) - (becameClientAt(a) ?? a.clientCardsAt ?? 0)),
    [leads],
  );
  const q = query.trim().toLowerCase();
  const shown = q ? clients.filter((l) => haystack(l).includes(q)) : clients;

  const patch = useCallback(
    async (id: string, next: Record<string, unknown>) => {
      setLeads((prev) => (prev ?? []).map((l) => (l.id === id ? ({ ...l, ...next } as QueuedLead) : l)));
      try {
        const res = await fetch('/api/leads', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id, ...next }),
        });
        const data = (await res.json().catch(() => ({}))) as { lead?: QueuedLead; error?: string };
        if (!res.ok) {
          setWarning(data.error ?? "That change didn't save.");
          load();
          return;
        }
        if (data.lead) setLeads((prev) => (prev ?? []).map((l) => (l.id === id ? data.lead! : l)));
      } catch {
        setWarning("That change didn't save.");
      }
    },
    [load],
  );

  const removeLead = useCallback(
    async (id: string) => {
      setOpenId(null);
      const res = await fetch('/api/leads', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      }).catch(() => null);
      if (!res?.ok) setWarning("That lead couldn't be deleted.");
      load();
    },
    [load],
  );

  const openLead = clients.find((l) => l.id === openId) ?? null;
  const openCall = openLead?.callId ? calls.find((c) => c.callId === openLead.callId) ?? null : null;

  return (
    <div className="relative z-10 flex h-full flex-col">
      {warning && <WarnBanner message={warning} onRetry={load} onDismiss={() => setWarning(null)} busy={false} />}
      <div className="no-scrollbar flex-1 overflow-y-auto">
        <div className="w-full px-6 py-6 md:px-8">
          <Link href="/leads" className="mb-1 inline-block text-[13px] text-fg2 hover:text-fg">{BOARD.back}</Link>
          <PageHeader title={BOARD.clientCards} lede={leads === null ? undefined : BOARD.countClients(clients.length)} />

          <label className="mb-4 flex h-[34px] max-w-[420px] items-center gap-2 rounded-[8px] border px-3" style={{ borderColor: 'var(--rule-strong)', background: 'var(--panel)' }}>
            <MagnifyingGlass size={14} className="text-fg3" />
            <input
              id="client-lead-cards-search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={BOARD.searchClientCards}
              aria-label={BOARD.searchClientCards}
              className="min-w-0 flex-1 bg-transparent text-[13.5px] outline-none"
            />
          </label>

          {leads === null ? null : shown.length === 0 ? (
            <p className="rounded-[10px] border border-dashed border-rule px-3 py-[18px] text-center text-[12.5px] text-fg3">
              {clients.length === 0 ? BOARD.noClientCardsYet : BOARD.noClientCardsMatch}
            </p>
          ) : (
            <div className="grid gap-2.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(250px, 100%), 1fr))' }}>
              {shown.map((lead) => {
                const at = becameClientAt(lead) ?? lead.clientCardsAt ?? null;
                return (
                  <div
                    key={lead.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setOpenId(lead.id)}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpenId(lead.id); } }}
                    className="cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                    aria-label={lead.businessName}
                  >
                    <LeadFace lead={lead} extras={at ? { becameClient: DAY_FORMAT.format(at) } : {}} />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {openLead && (
        <LeadModal
          lead={openLead}
          call={openCall}
          siteUrl={siteUrl}
          clientCard
          onClose={() => setOpenId(null)}
          onPatch={(p) => patch(openLead.id, p as Record<string, unknown>)}
          onReplace={(next) => setLeads((prev) => (prev ?? []).map((l) => (l.id === next.id ? next : l)))}
          onDelete={removeLead}
          onAddToCalendar={() => {
            const p = new URLSearchParams({ create: '1', leadId: openLead.id });
            if (openLead.businessName) p.set('business', openLead.businessName);
            if (openLead.name) p.set('name', openLead.name);
            if (openLead.phone) p.set('phone', openLead.phone);
            router.push(`/calendar?${p.toString()}`);
          }}
        />
      )}
    </div>
  );
}
