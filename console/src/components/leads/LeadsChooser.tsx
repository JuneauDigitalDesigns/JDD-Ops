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
import { ArrowRight, Check, CircleNotch, Plus } from '@phosphor-icons/react';
import PageHeader from '@/components/shell/PageHeader';
import Skeleton from '@/components/shell/Skeleton';
import WarnBanner from '@/components/shell/WarnBanner';
import { isUnseen } from '@/lib/lead-meta';
import { useBoardOpened } from '@/lib/useBoardOpened';
import { inClientCards } from '@/lib/leadStages';
import { BOARD } from '@/lib/lead-board-copy';
import { LEAD_STAGES, type LeadStage, type QueuedLead } from '@/lib/leadTypes';

export default function LeadsChooser() {
  const router = useRouter();
  const [leads, setLeads] = useState<QueuedLead[] | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  // Live Leads' stamp, read only: the chooser shows the count without clearing it.
  const lastSeenAt = useBoardOpened('leads', 'read');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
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

  // Two squarer cards, centred (Xander, 2026-11-18: the strips were tiny and tucked into the top
  // left). Each is mostly its picture, with the title, count and arrow beneath.
  const card = (key: string, href: string, title: string, meta: React.ReactNode, art: React.ReactNode) => (
    <Link
      key={key}
      href={href}
      data-chooser-card={key}
      className="group flex aspect-[9/10] w-[min(360px,100%)] flex-col gap-4 rounded-[20px] border border-rule p-5 transition-[border-color,transform] duration-200 hover:border-[var(--accent)] motion-safe:hover:-translate-y-0.5"
      style={{ background: 'var(--panel)', boxShadow: '0 1px 2px rgba(20,18,12,0.04), 0 18px 40px -22px rgba(20,18,12,0.35)' }}
    >
      <span aria-hidden className="flex min-h-0 flex-1 overflow-hidden rounded-[14px] p-3.5" style={{ background: 'var(--surface-2)' }}>
        {art}
      </span>
      <span className="flex items-end gap-3">
        <span className="flex min-w-0 flex-1 flex-col gap-1.5">
          <span className="font-display text-[30px] font-extrabold leading-none text-fg">{title}</span>
          <span className="flex min-h-[20px] flex-wrap items-center gap-2 text-[13px] text-fg2">{meta}</span>
        </span>
        <ArrowRight size={20} className="mb-0.5 shrink-0 transition-transform motion-safe:group-hover:translate-x-0.5" style={{ color: 'var(--accent)' }} />
      </span>
    </Link>
  );

  // Live Leads' picture: the board itself, small (2026-11-18). Its five columns with the leads in
  // each (at most four drawn), or a sample when there are none yet.
  const SAMPLE: Record<LeadStage, number> = { new: 3, contacted: 2, scheduled: 2, client: 1, lost: 1 };
  const perStage = Object.fromEntries(LEAD_STAGES.map((s) => [s, live.filter((l) => l.stage === s).length])) as Record<LeadStage, number>;
  // Before the leads answer, the columns are drawn empty and fill in place: drawing the sample
  // first and then the real counts made the picture jump (2026-11-27, no layout shift on load).
  const EMPTY: Record<LeadStage, number> = { new: 0, contacted: 0, scheduled: 0, client: 0, lost: 0 };
  const drawn = leads === null ? EMPTY : live.length > 0 ? perStage : SAMPLE;
  const boardArt = (
    <span data-chooser-art="board" className="grid w-full grid-cols-5 gap-1.5">
      {LEAD_STAGES.map((s) => {
        const won = s === 'client';
        return (
          <span key={s} className="flex min-w-0 flex-col gap-1.5 rounded-[8px] p-1.5" style={{ background: 'var(--surface)' }}>
            <span className="truncate text-[9px] font-semibold uppercase tracking-[0.06em]" style={{ color: won ? 'var(--ok)' : 'var(--fg-3)' }}>{BOARD.stage[s]}</span>
            {Array.from({ length: Math.min(drawn[s], 4) }, (_, j) => (
              <span
                key={j}
                className="flex flex-col gap-1 rounded-[5px] border px-1.5 py-1.5"
                style={won ? { borderColor: 'var(--ok)', background: 'var(--ok-glow)' } : { borderColor: 'var(--rule)', background: 'var(--panel)' }}
              >
                <i className="block h-[4px] w-4/5 rounded-full" style={{ background: won ? 'var(--ok)' : 'var(--rule-strong)' }} />
                <i className="block h-[3px] w-1/2 rounded-full" style={{ background: 'var(--rule)' }} />
              </span>
            ))}
            {drawn[s] > 4 && <span className="text-center text-[9px] text-fg3">+{drawn[s] - 4}</span>}
          </span>
        );
      })}
    </span>
  );

  // Client Lead Cards' picture: a stack of green client cards filling it, so it reads as "all of
  // these are clients" (2026-11-18).
  const clientArt = (
    <span data-chooser-art="clients" className="relative block h-full w-full">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="absolute flex flex-col gap-2 rounded-[12px] border-2 p-3"
          style={{
            left: `${4 + i * 7}%`, top: `${4 + i * 9}%`, width: '78%', height: '66%',
            borderColor: 'var(--ok)',
            // Opaque, so a card behind never shows through; the front one tinted green.
            background: i === 2 ? 'linear-gradient(var(--ok-glow), var(--ok-glow)), var(--panel)' : 'var(--panel)',
            boxShadow: '0 10px 22px -16px rgba(20,18,12,0.45)',
          }}
        >
          <span className="flex items-center gap-2">
            <i className="block h-6 w-6 shrink-0 rounded-full" style={{ background: 'var(--ok)', opacity: 0.85 }} />
            <i className="block h-[6px] flex-1 rounded-full" style={{ background: 'var(--ok)', opacity: 0.55 }} />
          </span>
          <i className="block h-[5px] w-4/5 rounded-full" style={{ background: 'var(--rule-strong)' }} />
          <i className="block h-[5px] w-3/5 rounded-full" style={{ background: 'var(--rule)' }} />
          {i === 2 && (
            <span className="mt-auto flex justify-end">
              <span className="grid h-6 w-6 place-items-center rounded-full" style={{ background: 'var(--ok)', color: 'var(--panel)' }}>
                <Check size={14} weight="bold" />
              </span>
            </span>
          )}
        </span>
      ))}
    </span>
  );

  return (
    <div className="relative z-10 flex h-full flex-col">
      {warning && <WarnBanner message={warning} onRetry={() => window.location.reload()} onDismiss={() => setWarning(null)} busy={false} />}
      <div className="no-scrollbar flex-1 overflow-y-auto">
        <div className="flex min-h-full w-full flex-col px-6 py-6 md:px-8">
          <PageHeader
            title="Leads"
            actions={
              <div className="flex flex-wrap gap-2">
                <Link href="/leads/emails" className="btn btn-sm">Cold emails</Link>
                <button type="button" onClick={createLead} disabled={creating} className="btn btn-sm btn-primary">
                  {creating ? <CircleNotch size={13} className="animate-spin" /> : <Plus size={13} weight="bold" />} New lead
                </button>
              </div>
            }
          />
          <div data-chooser="" className="flex flex-1 flex-wrap content-center items-center justify-center gap-7 py-6">
            {card(
              'live',
              '/leads/live',
              BOARD.live,
              leads === null ? <Skeleton w={64} h={10} /> : (
                <>
                  <span>{BOARD.countLeads(live.length)}</span>
                  {unseen > 0 && (
                    <span className="mono rounded-full px-[7px] text-[10.5px] leading-[18px]" style={{ background: 'var(--danger-glow)', color: 'var(--accent-2)' }}>
                      {unseen} new
                    </span>
                  )}
                </>
              ),
              boardArt,
            )}
            {card(
              'clients',
              '/leads/clients',
              BOARD.clientCards,
              leads === null ? <Skeleton w={64} h={10} /> : <span>{BOARD.countClients(clients.length)}</span>,
              clientArt,
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
