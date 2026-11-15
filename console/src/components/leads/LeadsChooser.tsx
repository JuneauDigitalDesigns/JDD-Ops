'use client';
// The first screen of Leads (board mockup v4, Mockup A; Xander 2026-11-15): two cards, "Live Leads"
// (the board) and "Client Lead Cards" (leads that became clients), each with its count. Leads
// always opens here, never on whichever view was used last (his answer on v4).
//
// Loading it also runs the board's GET, so a New client due to move to Client Lead Cards has moved
// by the time the counts show.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight, CircleNotch, Plus } from '@phosphor-icons/react';
import PageHeader from '@/components/shell/PageHeader';
import WarnBanner from '@/components/shell/WarnBanner';
import { LEADS_LAST_SEEN_KEY, isUnseen } from '@/lib/lead-meta';
import { inClientCards } from '@/lib/leadStages';
import { BOARD } from '@/lib/lead-board-copy';
import type { QueuedLead } from '@/lib/leadTypes';

/** The arrival stamp Live Leads keeps, read only: the chooser shows the badge without clearing it. */
function readLastSeen(): number | null {
  try {
    const raw = window.localStorage.getItem(LEADS_LAST_SEEN_KEY);
    const n = raw ? Number(raw) : NaN;
    return Number.isFinite(n) ? n : null;
  } catch {
    return null;
  }
}

export default function LeadsChooser() {
  const router = useRouter();
  const [leads, setLeads] = useState<QueuedLead[] | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [lastSeenAt, setLastSeenAt] = useState<number | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    setLastSeenAt(readLastSeen());
    fetch('/api/leads', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d: { leads?: QueuedLead[]; error?: string }) => {
        setLeads(d.leads ?? []);
        if (d.error) setWarning(d.error);
      })
      .catch(() => {
        setLeads([]);
        setWarning("Couldn't reach the console dev server (is it still running?).");
      });
  }, []);

  async function createLead() {
    setCreating(true);
    try {
      const res = await fetch('/api/leads', { method: 'POST' });
      const data = (await res.json().catch(() => ({}))) as { lead?: QueuedLead; error?: string };
      if (!res.ok || !data.lead) {
        setWarning(data.error ?? "That lead couldn't be created.");
        return;
      }
      router.push(`/leads/live?open=${encodeURIComponent(data.lead.id)}&fresh=1`);
    } catch {
      setWarning("That lead couldn't be created.");
    } finally {
      setCreating(false);
    }
  }

  const live = (leads ?? []).filter((l) => !inClientCards(l));
  const clients = (leads ?? []).filter((l) => inClientCards(l));
  const unseen = live.filter((l) => isUnseen(l, lastSeenAt)).length;

  const card = (href: string, title: string, meta: React.ReactNode, art: React.ReactNode) => (
    <Link
      href={href}
      className="group flex min-w-0 items-center gap-4 rounded-[16px] border border-rule p-[18px] transition-colors hover:border-[var(--accent)]"
      style={{ background: 'var(--panel)', boxShadow: '0 1px 2px rgba(20,18,12,0.04), 0 10px 24px -14px rgba(20,18,12,0.25)' }}
    >
      {art}
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="font-display text-[28px] font-extrabold leading-none text-fg">{title}</span>
        <span className="flex flex-wrap items-center gap-2 text-[13px] text-fg2">{meta}</span>
      </span>
      <ArrowRight size={18} className="shrink-0" style={{ color: 'var(--accent)' }} />
    </Link>
  );

  return (
    <div className="relative z-10 flex h-full flex-col">
      {warning && <WarnBanner message={warning} onRetry={() => window.location.reload()} onDismiss={() => setWarning(null)} busy={false} />}
      <div className="no-scrollbar flex-1 overflow-y-auto">
        <div className="w-full px-6 py-6 md:px-8">
          <PageHeader
            title="Leads"
            actions={
              <button type="button" onClick={createLead} disabled={creating} className="btn btn-sm btn-primary">
                {creating ? <CircleNotch size={13} className="animate-spin" /> : <Plus size={13} weight="bold" />} New lead
              </button>
            }
          />
          <div className="grid max-w-[880px] gap-3.5" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(300px, 100%), 1fr))' }}>
            {card(
              '/leads/live',
              BOARD.live,
              leads === null ? <span className="text-fg3">…</span> : (
                <>
                  <span>{BOARD.countLeads(live.length)}</span>
                  {unseen > 0 && (
                    <span className="mono rounded-full px-[7px] text-[10.5px] leading-[18px]" style={{ background: 'var(--danger-glow)', color: 'var(--accent-2)' }}>
                      {unseen} new
                    </span>
                  )}
                </>
              ),
              <span aria-hidden className="flex shrink-0 gap-1 rounded-[10px] p-2" style={{ background: 'var(--surface-2)' }}>
                {[3, 2, 2, 1].map((n, i) => (
                  <span key={i} className="flex w-4 flex-col gap-[3px]">
                    {Array.from({ length: n }, (_, j) => (
                      <i key={j} className="block h-[9px] rounded-[2px] border" style={i === 3 ? { borderColor: 'var(--ok)', background: 'var(--ok-glow)' } : { borderColor: 'var(--rule)', background: 'var(--panel)' }} />
                    ))}
                  </span>
                ))}
              </span>,
            )}
            {card(
              '/leads/clients',
              BOARD.clientCards,
              leads === null ? <span className="text-fg3">…</span> : <span>{BOARD.countClients(clients.length)}</span>,
              <span aria-hidden className="relative block h-[52px] w-[70px] shrink-0">
                {[0, 1, 2].map((i) => (
                  <i
                    key={i}
                    className="absolute block h-[34px] w-[54px] rounded-[6px] border"
                    style={{ left: i * 7, top: i * 8, borderColor: i === 2 ? 'var(--ok)' : 'var(--rule-strong)', background: i === 2 ? 'var(--ok-glow)' : 'var(--panel)' }}
                  />
                ))}
              </span>,
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
