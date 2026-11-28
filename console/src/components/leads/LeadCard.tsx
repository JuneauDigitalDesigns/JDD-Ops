'use client';
// One lead, as a card on the board, in the phone list and in Client Lead Cards (board mockup v4,
// Xander 2026-11-15).
//
// The face (reorganised 2026-11-18, mockup approved by Xander): the business, with its top contender
// star right after the name, and the contact; top right, how it came in and how long ago; the trade
// chips, the main town, the Maine / Utah / California flag and a close in progress; the starred task
// from its To do list (lib/leadTasks.ts), which opens the card on that tab; then the last activity on
// the left and, on the right, whether it has a website over its plan. A New client card links to its
// client.
//
// On the board the whole card is both drag handle and click target: the PointerSensor in LeadBoard
// uses `activationConstraint: { distance: 5 }`, so a press that travels under 5px never becomes a
// drag and falls through to onClick. A New client card is locked: it doesn't drag at all.

import Link from 'next/link';
import { useSortable } from '@dnd-kit/sortable';
import { hasWebsite } from '@/lib/leadFilters';
import { CSS } from '@dnd-kit/utilities';
import { ArrowRight, DotsThree, EnvelopeSimple, MapPin, PencilSimple, Phone, Square, Star } from '@phosphor-icons/react';
import { starredTask } from '@/lib/leadTasks';
import { LEAD_SOURCE_LABEL, isStale } from '@/lib/lead-meta';
import { leadFaceFacts } from './cardFace';
import { BOARD } from '@/lib/lead-board-copy';
import type { CloseChip } from '@/lib/closeSteps';
import type { LeadSource, LeadTask, QueuedLead } from '@/lib/leadTypes';
import { absoluteTime, relativeTime } from '@/lib/relativeTime';
import { PLAN_LABELS } from '@jdd/schema';

// Chips, so the short form (D7).
const PLAN_LABEL: Record<string, string> = Object.fromEntries(
  Object.entries(PLAN_LABELS).map(([id, l]) => [id, l.short]),
);

export const SOURCE_ICON: Record<LeadSource, typeof Phone> = {
  form: EnvelopeSimple,
  call: Phone,
  manual: PencilSimple,
};


export interface FaceExtras {
  /** Arrived since the last visit. */
  unseen?: boolean;
  close?: CloseChip | null;
  /** A trade mockup is building this lead's site (Leads Board v5, M14), paid and not yet promoted (M15). */
  siteBuild?: { trade: string; readyToPromote: boolean } | null;
  /** The business name matches a client folder: it signed up on its own (a hint, L24). */
  signedUp?: boolean;
  /** Client Lead Cards: the foot says when it became a client instead of the last activity. */
  becameClient?: string;
  /** Phone: the Move to button. */
  onMove?: () => void;
  /** The board and phone list: the top contender star's toggle. Without it the star only shows when on. */
  onToggleStar?: () => void;
  /** The board and phone list: the starred task on the face opens the lead on its To do tab. */
  onOpenTodo?: () => void;
}

/** "Website" when the card's website field has a value, "No website" when it's empty (Xander, 2026-11-18). */
// The Website line's rule is the Website filter's (lib/leadFilters.ts): one rule, two places.
export { hasWebsite };

/**
 * The top contender star (Xander, 2026-11-18): outline when off, filled when on. A button of its
 * own inside a card that is itself a drag handle and a button: it stops the pointer press (no drag
 * starts), the click and the Enter or Space (the card doesn't open). A visual marker only.
 */
export function StarToggle({ starred, onToggle }: { starred: boolean; onToggle?: () => void }) {
  const star = <Star size={14} weight={starred ? 'fill' : 'regular'} style={{ color: starred ? 'var(--warn)' : 'var(--fg-3)' }} />;
  if (!onToggle) return starred ? <span data-star="" aria-label={BOARD.topContender} title={BOARD.topContender}>{star}</span> : null;
  return (
    <button
      type="button"
      data-star=""
      aria-pressed={starred}
      aria-label={BOARD.topContender}
      title={BOARD.topContender}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); onToggle(); }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onToggle(); }
      }}
      className="-m-1 grid place-items-center rounded p-1 hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
    >
      {star}
    </button>
  );
}

/** The visual card. Rendered in a column, in the phone list, in Client Lead Cards and in the DragOverlay. */
export function LeadFace({ lead, dragging, extras = {} }: { lead: QueuedLead; dragging?: boolean; extras?: FaceExtras }) {
  const face = leadFaceFacts(lead);
  const stale = isStale(lead);
  const SourceIcon = SOURCE_ICON[lead.source] ?? EnvelopeSimple;
  const fromCall = lead.source === 'call';
  const client = lead.stage === 'client';
  const act = face.lastActivity.text || LEAD_SOURCE_LABEL[lead.source] || '';
  const borderColor = extras.close?.kind === 'payment'
    ? 'var(--ok)'
    : extras.close?.kind === 'started' || stale
      ? 'var(--warn)'
      : extras.siteBuild
        ? 'rgba(106,79,163,0.55)'
        : 'var(--rule)';

  const task = starredTask(lead);

  return (
    <div
      className="flex flex-col gap-2.5 rounded-[12px] border p-3.5 transition-shadow"
      style={{
        borderColor,
        background: 'var(--panel)',
        boxShadow: dragging
          ? '0 8px 20px rgba(20,18,12,0.10), 0 48px 100px -32px rgba(20,18,12,0.42)'
          : '0 1px 2px rgba(20,18,12,0.04), 0 4px 12px -4px rgba(20,18,12,0.10)',
        transform: dragging ? 'rotate(-2deg)' : undefined,
      }}
    >
      <div className="flex items-start gap-2.5">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h3 className="flex min-w-0 items-center gap-1.5 font-display text-[17px] font-semibold leading-tight tracking-tightish">
            {extras.unseen && (
              <span
                className="h-[7px] w-[7px] shrink-0 rounded-full"
                style={{ background: 'var(--accent-2)', boxShadow: '0 0 6px 1px var(--accent-glow)' }}
              />
            )}
            <span className="truncate">{lead.businessName}</span>
            {/* The top contender star, right after the name (Xander, 2026-11-18). */}
            <StarToggle starred={Boolean(lead.starred)} onToggle={extras.onToggleStar} />
          </h3>
          {lead.name && <span className="truncate text-xs text-fg2">{lead.name}</span>}
        </div>

        {/* Top right: how it came in, beside how long ago. */}
        <div data-card-corner="" className="mt-[1px] flex shrink-0 items-center gap-1.5">
          <span
            data-card-source=""
            title={LEAD_SOURCE_LABEL[lead.source] ?? undefined}
            className="flex h-[20px] w-[20px] shrink-0 items-center justify-center rounded-[6px]"
            style={{
              background: fromCall ? 'rgba(31,111,120,0.10)' : 'var(--surface-2)',
              color: fromCall ? 'var(--accent)' : 'var(--fg-3)',
            }}
          >
            <SourceIcon size={11} weight={fromCall ? 'fill' : 'regular'} />
          </span>
          <span
            data-card-age=""
            className="mono shrink-0 text-[11px] tabular-nums text-fg3"
            style={stale ? { color: 'var(--warn)' } : undefined}
            title={absoluteTime(face.lastActivity.at)}
          >
            {relativeTime(face.lastActivity.at)}
          </span>
        </div>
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

      {(face.trades.length > 0 || face.town || face.flag || extras.close || extras.signedUp || extras.siteBuild) && (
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
          {extras.siteBuild && (
            <span data-site-build-chip="" className="whitespace-nowrap rounded-full px-[7px] text-[11px] font-semibold leading-[19px]" style={{ background: 'rgba(106,79,163,0.12)', color: '#6a4fa3' }}>
              {BOARD.siteBuildChip(extras.siteBuild.trade)}
            </span>
          )}
          {extras.siteBuild?.readyToPromote && (
            <span className="whitespace-nowrap rounded-full px-[7px] text-[11px] font-semibold leading-[19px]" style={{ background: 'var(--warn-glow)', color: '#6b4510' }}>
              {BOARD.readyToPromote}
            </span>
          )}
          {extras.close?.kind === 'payment' && !extras.siteBuild?.readyToPromote && (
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

      {/* Where the divider was: the starred task, if there is one (lib/leadTasks.ts starredTask). */}
      {task && <CardTask task={task} onOpen={extras.onOpenTodo} />}

      <div data-card-bottom="" className="flex min-w-0 items-end justify-between gap-2.5">
        <div className="flex min-w-0 flex-1 items-center gap-2 text-[11.5px] text-fg3">
          <span className="min-w-0 truncate">{extras.becameClient ? BOARD.becameClient(extras.becameClient) : act}</span>
          {client && lead.convertedSlug && (
            <Link
              href={`/c/${lead.convertedSlug}`}
              onClick={(e) => e.stopPropagation()}
              onPointerDown={(e) => e.stopPropagation()}
              className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold"
              style={{ color: 'var(--accent)' }}
            >
              {BOARD.openClient} <ArrowRight size={11} />
            </Link>
          )}
        </div>
        {/* Bottom right: whether the card's website field has a value, over the plan. */}
        <div data-card-plan="" className="flex shrink-0 flex-col items-end gap-[3px]">
          {lead.lastColdEmailAt ? (
            // Cold email (2026-11-28): when this lead was last emailed from its card.
            <span data-emailed-line="" className="inline-flex items-center gap-1 text-[10.5px] leading-none" style={{ color: 'var(--accent)' }} title={absoluteTime(lead.lastColdEmailAt)}>
              <EnvelopeSimple size={10} aria-hidden="true" /> Emailed {relativeTime(lead.lastColdEmailAt)}
            </span>
          ) : null}
          <span data-website-line="" className="text-[10.5px] leading-none text-fg3">
            {hasWebsite(lead) ? BOARD.website : BOARD.noWebsite}
          </span>
          {lead.planInterest && (
            <span className="mono text-[10.5px] uppercase leading-none tracking-[0.08em]" style={{ color: 'var(--accent)' }}>
              {PLAN_LABEL[lead.planInterest] ?? lead.planInterest}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * The starred task on the face (2026-11-18): an amber box with a checkbox, two lines at most, the
 * whole text on hover. On the board it is a button of its own that opens the card on its To do tab,
 * and keeps the press, the click and Enter or Space from the card (no drag starts, the card doesn't
 * open on Overview). Where nothing opens it (Client Lead Cards, the drag overlay) it only shows.
 */
export function CardTask({ task, onOpen }: { task: LeadTask; onOpen?: () => void }) {
  const cls = 'flex w-full items-start gap-[7px] rounded-[8px] border px-[9px] py-[7px] text-left';
  const style = { background: 'rgba(200,132,42,0.14)', borderColor: 'rgba(200,132,42,0.32)' };
  const body = (
    <>
      <Square size={13} weight="bold" className="mt-[2px] shrink-0" style={{ color: '#8a5a17' }} />
      <span className="line-clamp-2 text-[12px] leading-[1.4]" style={{ color: 'var(--fg-1)' }}>{task.text}</span>
    </>
  );
  if (!onOpen) return <div data-card-task="" title={task.text} className={cls} style={style}>{body}</div>;
  return (
    <button
      type="button"
      data-card-task=""
      title={task.text}
      className={cls}
      style={style}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => { e.stopPropagation(); onOpen(); }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); onOpen(); }
      }}
    >
      {body}
    </button>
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
