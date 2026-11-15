'use client';
// Live Leads on a phone or a narrow window (board mockup v4, Mockup I): stage tabs with counts, one
// column at a time, and a Move to sheet on each card in place of dragging. The sheet takes the
// board's own path (LeadsView's moveTo): New client asks to open the close wizard, and a New client
// card has no Move to at all.

import { useEffect, useState } from 'react';
import { LEAD_COLOR, LEAD_LABEL, isUnseen } from '@/lib/lead-meta';
import { BOARD_STAGES } from '@/lib/leadStages';
import { BOARD } from '@/lib/lead-board-copy';
import type { LeadStage, QueuedLead } from '@/lib/leadTypes';
import { LeadFace, type FaceExtras } from './LeadCard';

const TABS: LeadStage[] = [...BOARD_STAGES, 'lost'];

export default function PhoneBoard({
  leads, onOpen, onMoveTo, extrasFor, lastSeenAt,
}: {
  leads: QueuedLead[];
  onOpen: (id: string) => void;
  onMoveTo: (id: string, to: LeadStage) => void;
  extrasFor: (lead: QueuedLead) => FaceExtras;
  lastSeenAt: number | null;
}) {
  const [tab, setTab] = useState<LeadStage>('new');
  const [moving, setMoving] = useState<QueuedLead | null>(null);
  const list = leads
    .filter((l) => l.stage === tab)
    .sort((a, b) => (a.order ?? Infinity) - (b.order ?? Infinity) || b.receivedAt - a.receivedAt);

  useEffect(() => {
    if (!moving) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); setMoving(null); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moving]);

  return (
    <div className="flex flex-col gap-3">
      <div className="no-scrollbar -mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" role="tablist">
        {TABS.map((s) => {
          const on = s === tab;
          const n = leads.filter((l) => l.stage === s).length;
          return (
            <button
              key={s}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setTab(s)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-[5px] text-[12.5px] font-semibold"
              style={{ background: on ? 'var(--fg)' : 'transparent', color: on ? 'var(--bg)' : 'var(--fg-2)', borderColor: on ? 'var(--fg)' : 'var(--rule)' }}
            >
              {LEAD_LABEL[s]} <span className="mono text-[11px] opacity-70">{n}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-[9px]">
        {list.map((lead) => (
          <div key={lead.id} role="button" tabIndex={0} onClick={() => onOpen(lead.id)} onKeyDown={(e) => { if (e.key === 'Enter') onOpen(lead.id); }} className="cursor-pointer">
            <LeadFace
              lead={lead}
              extras={{
                ...extrasFor(lead),
                unseen: isUnseen(lead, lastSeenAt),
                ...(lead.stage === 'client' ? {} : { onMove: () => setMoving(lead) }),
              }}
            />
          </div>
        ))}
        {list.length === 0 && (
          <p className="rounded-[10px] border border-dashed border-rule px-3 py-[18px] text-center text-[12.5px] text-fg3">
            {tab === 'new' ? BOARD.emptyNew : tab === 'client' ? BOARD.emptyClient : BOARD.emptyColumn}
          </p>
        )}
      </div>

      {moving && (
        <div className="fixed inset-0 z-[125] flex items-end" style={{ background: 'rgba(20,18,12,0.42)' }} onMouseDown={(e) => { if (e.target === e.currentTarget) setMoving(null); }}>
          <div role="dialog" aria-modal="true" aria-label={BOARD.moveToSheet} className="flex w-full flex-col gap-1 rounded-t-[18px] px-3.5 pb-[calc(18px+env(safe-area-inset-bottom,0px))] pt-2.5" style={{ background: 'var(--panel)' }}>
            <span className="mb-2 h-1 w-[38px] self-center rounded" style={{ background: 'var(--rule-strong)' }} />
            <span className="mono px-1 pb-1.5 text-[11px] uppercase tracking-[0.12em] text-fg3">{BOARD.moveToSheet}</span>
            {TABS.map((s) => {
              const here = s === moving.stage;
              return (
                <button
                  key={s}
                  type="button"
                  disabled={here}
                  onClick={() => { const id = moving.id; setMoving(null); onMoveTo(id, s); }}
                  className="flex items-center gap-2.5 rounded-[9px] px-1.5 py-[11px] text-left text-sm font-semibold disabled:text-fg3"
                >
                  <span className="h-2 w-2 rounded-full" style={{ background: LEAD_COLOR[s] }} />
                  {LEAD_LABEL[s]}
                  {here && <small className="ml-auto text-[11.5px] font-medium text-fg3">{BOARD.hereNow}</small>}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
