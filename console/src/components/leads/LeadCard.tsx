'use client';
// One lead, as a card on the board, in the phone list and in Client Lead Cards (board mockup v4,
// Xander 2026-11-15).
//
// The face: how it came in, the business and contact, the plan, trade chips, the main town, the
// Maine / Utah / California flag, a close in progress, and the last activity with its age. A New
// client card links to its client.
//
// On the board the whole card is both drag handle and click target: the PointerSensor in LeadBoard
// uses `activationConstraint: { distance: 5 }`, so a press that travels under 5px never becomes a
// drag and falls through to onClick. A New client card is locked: it doesn't drag at all.

import Link from 'next/link';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { ArrowRight, DotsThree, EnvelopeSimple, MapPin, PencilSimple, Phone } from '@phosphor-icons/react';
import { LEAD_SOURCE_LABEL, isStale } from '@/lib/lead-meta';
import { leadFaceFacts } from './cardFace';
import { BOARD } from '@/lib/lead-board-copy';
import type { CloseChip } from '@/lib/closeSteps';
import type { LeadSource, QueuedLead } from '@/lib/leadTypes';
import { absoluteTime, relativeTime } from '@/lib/relativeTime';

const PLAN_LABEL: Record<string, string> = {
  starter: 'Starter',
  growth: 'Growth',
  enterprise: 'Enterprise',
};

export const SOURCE_ICON: Record<LeadSource, typeof Phone> = {
  form: EnvelopeSimple,
  call: Phone,
  manual: PencilSimple,
};


export interface FaceExtras {
  /** Arrived since the last visit. */
  unseen?: boolean;
  close?: CloseChip | null;
  /** The business name matches a client folder: it signed up on its own (a hint, L24). */
  signedUp?: boolean;
  /** Client Lead Cards: the foot says when it became a client instead of the last activity. */
  becameClient?: string;
  /** Phone: the Move to button. */
  onMove?: () => void;
}

/** The visual card. Rendered in a column, in the phone list, in Client Lead Cards and in the DragOverlay. */
export function LeadFace({ lead, dragging, extras = {} }: { lead: QueuedLead; dragging?: boolean; extras?: FaceExtras }) {
  const face = leadFaceFacts(lead);
  const stale = isStale(lead);
  const SourceIcon = SOURCE_ICON[lead.source] ?? EnvelopeSimple;
  const fromCall = lead.source === 'call';
  const client = lead.stage === 'client';
  const act = face.lastActivity.text || LEAD_SOURCE_LABEL[lead.source] || '';
  const borderColor = extras.close?.kind === 'payment' ? 'var(--ok)' : extras.close?.kind === 'started' || stale ? 'var(--warn)' : 'var(--rule)';

  return (
    <div
      className="flex flex-col gap-2 rounded-[12px] border p-3 transition-shadow"
      style={{
        borderColor,
        background: 'var(--panel)',
        boxShadow: dragging
          ? '0 8px 20px rgba(20,18,12,0.10), 0 48px 100px -32px rgba(20,18,12,0.42)'
          : '0 1px 2px rgba(20,18,12,0.04), 0 4px 12px -4px rgba(20,18,12,0.10)',
        transform: dragging ? 'rotate(-2deg)' : undefined,
      }}
    >
      <div className="flex items-start gap-2">
        <span
          title={LEAD_SOURCE_LABEL[lead.source] ?? undefined}
          className="mt-0.5 flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-[6px]"
          style={{
            background: fromCall ? 'rgba(31,111,120,0.10)' : 'var(--surface-2)',
            color: fromCall ? 'var(--accent)' : 'var(--fg-3)',
          }}
        >
          <SourceIcon size={11} weight={fromCall ? 'fill' : 'regular'} />
        </span>

        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="flex min-w-0 items-center gap-1.5 font-display text-[17px] font-semibold leading-tight tracking-tightish">
            {extras.unseen && (
              <span
                className="h-[7px] w-[7px] shrink-0 rounded-full"
                style={{ background: 'var(--accent-2)', boxShadow: '0 0 6px 1px var(--accent-glow)' }}
              />
            )}
            <span className="truncate">{lead.businessName}</span>
          </h3>
          {lead.name && <span className="truncate text-xs text-fg2">{lead.name}</span>}
        </div>

        {lead.planInterest && (
          <span className="mono mt-[3px] shrink-0 text-[10.5px] uppercase tracking-[0.08em]" style={{ color: 'var(--accent)' }}>
            {PLAN_LABEL[lead.planInterest] ?? lead.planInterest}
          </span>
        )}
        {extras.onMove && (
          <button
            type="button"
            aria-label={BOARD.moveToSheet}
            onClick={(e) => { e.stopPropagation(); extras.onMove!(); }}
            className="ml-1 grid h-[26px] w-[26px] shrink-0 place-items-center rounded-[7px] border border-rule text-fg2"
          >
            <DotsThree size={16} weight="bold" />
          </button>
        )}
      </div>

      {(face.trades.length > 0 || face.town || face.flag || extras.close || extras.signedUp) && (
        <div className="flex flex-wrap items-center gap-[5px]">
          {face.trades.map((t) => (
            <span
              key={t.label}
              className={`whitespace-nowrap rounded-[6px] border px-[7px] text-[11px] leading-[19px] ${t.custom ? 'border-dashed border-rule text-fg2' : ''}`}
              style={t.custom ? undefined : { borderColor: 'rgba(31,111,120,0.35)', color: 'var(--accent)', background: 'rgba(31,111,120,0.10)' }}
            >
              {t.label}
            </span>
          ))}
          {face.town && (
            <span className="inline-flex items-center gap-1 text-[11.5px] text-fg2">
              <MapPin size={11} /> {face.town}
            </span>
          )}
          {face.flag && (
            <span
              title={face.flag.title}
              className="mono rounded-[5px] border px-[5px] text-[10.5px] font-medium leading-[17px] tracking-[0.06em]"
              style={{ color: 'var(--danger)', background: 'var(--danger-glow)', borderColor: 'rgba(210,84,47,0.35)' }}
            >
              {face.flag.state}
            </span>
          )}
          {extras.close?.kind === 'started' && (
            <span className="whitespace-nowrap rounded-full px-[7px] text-[11px] font-semibold leading-[19px]" style={{ background: 'var(--warn-glow)', color: '#6b4510' }}>
              {BOARD.closeStarted(extras.close.step)}
            </span>
          )}
          {extras.close?.kind === 'payment' && (
            <span className="whitespace-nowrap rounded-full px-[7px] text-[11px] font-semibold leading-[19px]" style={{ background: 'var(--ok-glow)', color: 'var(--ok)' }}>
              {BOARD.waitingOnPayment}
            </span>
          )}
          {extras.signedUp && (
            <span className="whitespace-nowrap rounded-full border border-rule px-[7px] text-[11px] font-semibold leading-[19px] text-fg2">
              {BOARD.signedUpOnTheirOwn}
            </span>
          )}
        </div>
      )}

      <div className="flex min-w-0 items-center gap-2 border-t pt-[7px] text-[11.5px] text-fg3" style={{ borderColor: 'var(--rule-weak)' }}>
        <span className="min-w-0 flex-1 truncate">{extras.becameClient ? BOARD.becameClient(extras.becameClient) : act}</span>
        {client && lead.convertedSlug ? (
          <Link
            href={`/c/${lead.convertedSlug}`}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold"
            style={{ color: 'var(--accent)' }}
          >
            {BOARD.openClient} <ArrowRight size={11} />
          </Link>
        ) : (
          <span
            className="mono shrink-0 text-[11px] tabular-nums"
            style={stale ? { color: 'var(--warn)' } : undefined}
            title={absoluteTime(face.lastActivity.at)}
          >
            {relativeTime(face.lastActivity.at)}
          </span>
        )}
      </div>
    </div>
  );
}

/** A card on the board. A New client is locked: it renders, opens, and never drags. */
export default function LeadCard({
  lead,
  onOpen,
  extras,
}: {
  lead: QueuedLead;
  onOpen: () => void;
  extras?: FaceExtras;
}) {
  const locked = lead.stage === 'client';
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: lead.id,
    disabled: locked,
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        // The original stays as a dashed ghost while the DragOverlay carries the real card.
        opacity: isDragging ? 0.35 : 1,
      }}
      {...attributes}
      {...listeners}
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className={`${locked ? 'cursor-pointer' : 'cursor-grab'} touch-none outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]`}
      aria-label={lead.businessName}
    >
      <LeadFace lead={lead} extras={extras} />
    </div>
  );
}
