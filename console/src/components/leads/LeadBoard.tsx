'use client';
// Live Leads: the funnel as a Kanban board (board mockup v4, Xander 2026-11-15).
//
// Four columns, New, Contacted, Scheduled and New client, with Lost as a slim rail at the right
// edge that opens into a column. The rules are lib/leadStages.ts's, the same ones the server holds:
//
//   - within and between New, Contacted, Scheduled and Lost, cards move freely;
//   - a drop on New client moves nothing. It asks to open the close wizard (onAskClose), and the
//     card stays in its stage; only the wizard's conversion makes a New client;
//   - a New client card is locked: it doesn't drag, and nothing is dropped onto its column's cards.
//
// The ordering maths is imported from lib/kanban rather than reimplemented. A drop writes the
// midpoint of its two new neighbours, so reordering touches exactly ONE record instead of
// reindexing a column.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext, DragOverlay, MeasuringStrategy, PointerSensor, useDroppable, useSensor, useSensors,
  type DragEndEvent, type DragOverEvent, type DragStartEvent,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CaretRight, Tray } from '@phosphor-icons/react';
import { orderAt, renormalise } from '@/lib/kanban';
import { edgeScrollStep } from '@/lib/boardAutoScroll';
import { boardCollision } from '@/lib/boardCollision';
import { LEAD_COLOR, LEAD_LABEL, isUnseen } from '@/lib/lead-meta';
import { BOARD_STAGES, dropAction } from '@/lib/leadStages';
import { BOARD } from '@/lib/lead-board-copy';
import { LEAD_STAGES, type LeadStage, type QueuedLead } from '@/lib/leadTypes';
import LeadCard, { LeadFace, type FaceExtras } from './LeadCard';
import SiteBuildsStrip, { BUILD_DROP_PREFIX } from './SiteBuildsStrip';
import { chipsFor } from '@/lib/leadTrades';
import type { SiteBuildTileView } from '@/lib/siteBuildView';
import Skeleton from '@/components/shell/Skeleton';

const LS_LOST_OPEN = 'jdd:leads:lost-open';

function EmptyColumn({ stage }: { stage: LeadStage }) {
  const text = stage === 'new' ? BOARD.emptyNew : stage === 'client' ? BOARD.emptyClient : BOARD.emptyColumn;
  return (
    <div className="flex flex-col items-center gap-2 rounded-[10px] border border-dashed border-rule px-3 py-[18px] text-center text-[12.5px] text-fg3">
      <Tray size={22} className="opacity-55" />
      {text}
    </div>
  );
}

/** A card's place while the leads load: the card's size, with bars where its lines go. */
export function LeadCardSkeleton() {
  return (
    <div data-card-skeleton="" className="flex h-[136px] shrink-0 flex-col gap-2.5 rounded-[10px] border border-rule p-3.5" style={{ background: 'var(--panel)' }}>
      <Skeleton w="62%" h={13} />
      <Skeleton w="34%" h={10} />
      <Skeleton w={70} h={18} radius={6} />
      <span className="mt-auto flex justify-between">
        <Skeleton w="44%" h={9} />
        <Skeleton w={46} h={9} />
      </span>
    </div>
  );
}

function Column({
  stage, count, unseen = 0, hint, onCollapse, children,
}: {
  stage: LeadStage;
  count: number;
  unseen?: number;
  /** The pill shown while a card is over this column (L4, L5). */
  hint?: string | null;
  onCollapse?: () => void;
  children?: React.ReactNode;
}) {
  const { setNodeRef } = useDroppable({ id: stage });
  const client = stage === 'client';
  const over = Boolean(hint);

  return (
    <div
      ref={setNodeRef}
      data-board-column={stage}
      // Full height always (2026-11-18): a card can be dropped on any column whatever the scroll of
      // the one it came from. Its cards scroll inside it.
      className="flex h-full min-h-0 min-w-[236px] flex-1 flex-col rounded-[14px] border transition-colors"
      style={{
        borderColor: over ? (client ? 'var(--ok)' : 'var(--accent)') : 'var(--rule)',
        borderWidth: over ? 1.5 : 1,
        background: over
          ? client ? 'var(--ok-glow)' : 'rgba(31,111,120,0.10)'
          : client ? 'linear-gradient(180deg, var(--ok-glow), var(--surface) 38%)' : 'var(--surface)',
      }}
    >
      <div className="flex items-center gap-2 px-3 pb-2.5 pt-[11px]">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: LEAD_COLOR[stage] }} />
        <span className="truncate font-display text-[17px] font-bold tracking-[0.02em]">{LEAD_LABEL[stage]}</span>
        <span className="ml-auto flex shrink-0 items-center gap-1.5">
          {unseen > 0 && (
            <span className="mono rounded-full px-[7px] text-[10.5px] leading-[18px]" style={{ background: 'var(--danger-glow)', color: 'var(--accent-2)' }}>
              {unseen} new
            </span>
          )}
          <span className="mono rounded-full border px-2 text-[11.5px] leading-5 text-fg2 tabular-nums" style={{ background: 'var(--panel)', borderColor: 'var(--rule-weak)' }}>
            {count}
          </span>
        </span>
        {onCollapse && (
          <button type="button" onClick={onCollapse} aria-label={LEAD_LABEL[stage]} className="rounded p-0.5 text-fg3 hover:text-fg">
            <CaretRight size={12} />
          </button>
        )}
      </div>
      <div className="mx-3 h-[3px] rounded-[3px]" style={{ background: LEAD_COLOR[stage], opacity: stage === 'contacted' ? 0.55 : 1 }} />
      {client && <p className="px-3 pt-2 text-[11.5px] text-fg3">{BOARD.clientNote}</p>}
      <div data-col-scroll="" className="no-scrollbar flex min-h-0 flex-1 flex-col gap-[9px] overflow-y-auto p-2.5">
        {hint && (
          <span
            className="self-center rounded-full px-[11px] py-[3px] text-xs font-semibold"
            style={{ background: client ? 'var(--ok)' : 'var(--accent)', color: client ? '#fff' : 'var(--accent-ink)' }}
          >
            {hint}
          </span>
        )}
        {children}
      </div>
    </div>
  );
}

/** Lost, folded: a slim rail that takes drops and opens into a column (decision 1, option A). */
function LostRail({ count, hint, onOpen }: { count: number; hint: boolean; onOpen: () => void }) {
  const { setNodeRef } = useDroppable({ id: 'lost' });
  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={onOpen}
      title={BOARD.markLost}
      className="flex w-[46px] shrink-0 flex-col items-center gap-2 self-stretch rounded-[14px] border border-dashed py-3 text-fg3 transition-colors"
      style={{
        borderColor: hint ? 'var(--fg-2)' : 'var(--rule-strong)',
        background: hint ? 'var(--surface-2)' : 'transparent',
      }}
    >
      <span className="h-[7px] w-[7px] rounded-full" style={{ background: 'var(--fg-3)' }} />
      <span className="mono text-[11px] uppercase tracking-[0.12em]" style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}>
        {hint ? BOARD.markLost : LEAD_LABEL.lost}
      </span>
      <span className="mono text-[11.5px]">{count}</span>
    </button>
  );
}

/** Lead ids per stage, each sorted: dragged ones first by `order`, then newest first. */
function buildColumns(leads: QueuedLead[]): Record<LeadStage, string[]> {
  const out = {} as Record<LeadStage, string[]>;
  for (const s of LEAD_STAGES) out[s] = [];
  for (const lead of leads) (out[lead.stage] ?? out.new).push(lead.id);

  const byId = new Map(leads.map((l) => [l.id, l]));
  for (const s of LEAD_STAGES) {
    out[s].sort((x, y) => {
      const a = byId.get(x)!;
      const b = byId.get(y)!;
      const ao = a.order ?? Number.POSITIVE_INFINITY;
      const bo = b.order ?? Number.POSITIVE_INFINITY;
      if (ao !== bo) return ao - bo;
      return b.receivedAt - a.receivedAt;
    });
  }
  return out;
}

export default function LeadBoard({
  leads, onOpen, onPlace, onAskClose, onAskBuild, tiles = [], tilesLoading = false, loading = false, extrasFor, lastSeenAt = null,
}: {
  leads: QueuedLead[];
  onOpen: (id: string) => void;
  onPlace: (id: string, next: { stage?: LeadStage; order?: number }) => void;
  /** A card dropped on New client: ask to open the close wizard. Nothing moves. */
  onAskClose: (id: string) => void;
  /** A card dropped on a Site builds tile: ask to open that trade's mockup. Nothing moves. */
  onAskBuild?: (id: string, vertical: string) => void;
  /** The Site builds tiles (GET /api/mockups); none hides the strip. */
  tiles?: SiteBuildTileView[];
  /** The tiles haven't answered yet: the strip holds its row with placeholders. */
  tilesLoading?: boolean;
  /** The leads haven't answered yet: every column holds placeholder cards instead of its empty note. */
  loading?: boolean;
  extrasFor: (lead: QueuedLead) => FaceExtras;
  /** Epoch-ms of the previous visit, or null on a first-ever one. See isUnseen. */
  lastSeenAt?: number | null;
}) {
  const byId = useMemo(() => new Map(leads.map((l) => [l.id, l])), [leads]);
  const orderMap = useMemo(() => Object.fromEntries(leads.map((l) => [l.id, { order: l.order }])), [leads]);
  const committed = useMemo(() => buildColumns(leads), [leads]);

  const [draft, setDraft] = useState<Record<LeadStage, string[]> | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [overStage, setOverStage] = useState<LeadStage | null>(null);
  /** The Site builds tile under a dragged card. */
  const [overBuild, setOverBuild] = useState<string | null>(null);
  const [lostOpen, setLostOpen] = useState(false);

  useEffect(() => setDraft(null), [committed]);

  // Whether the Lost column is open is a per-viewer convenience, like the old collapse state.
  useEffect(() => {
    try { setLostOpen(localStorage.getItem(LS_LOST_OPEN) === '1'); } catch { /* storage unavailable */ }
  }, []);
  function toggleLost(open: boolean) {
    setLostOpen(open);
    try { localStorage.setItem(LS_LOST_OPEN, open ? '1' : '0'); } catch { /* storage unavailable */ }
  }

  const cols = draft ?? committed;
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  /**
   * Edge scrolling while a card is dragged (2026-11-18, lib/boardAutoScroll.ts): near the top or
   * bottom of the column under the pointer scrolls that column, near the board's left or right
   * scrolls the board. Every frame of the drag, from the last pointer position.
   */
  const boardRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!activeId) return;
    let pointer: { x: number; y: number } | null = null;
    const onMove = (e: PointerEvent) => { pointer = { x: e.clientX, y: e.clientY }; };
    window.addEventListener('pointermove', onMove);
    let frame = 0;
    const tick = () => {
      const board = boardRef.current;
      if (pointer && board) {
        const b = board.getBoundingClientRect();
        if (pointer.y >= b.top && pointer.y <= b.bottom) board.scrollLeft += edgeScrollStep(pointer.x, b.left, b.right);
        const column = [...board.querySelectorAll<HTMLElement>('[data-board-column]')].find((c) => {
          const r = c.getBoundingClientRect();
          return pointer!.x >= r.left && pointer!.x <= r.right;
        });
        const list = column?.querySelector<HTMLElement>('[data-col-scroll]');
        if (list) {
          const r = list.getBoundingClientRect();
          list.scrollTop += edgeScrollStep(pointer.y, r.top, r.bottom);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', onMove);
    };
  }, [activeId]);
  const activeLead = activeId ? byId.get(activeId) ?? null : null;
  /** The dragged card's own trade, whose tile keeps an outline during the drag. */
  const activeTrade = useMemo(() => {
    const chip = activeLead ? chipsFor(activeLead).find((t) => t.kind === 'vertical') : null;
    return chip && chip.kind === 'vertical' ? chip.id : null;
  }, [activeLead]);

  const columnOf = useCallback(
    (id: string, source: Record<LeadStage, string[]>): LeadStage | null =>
      LEAD_STAGES.find((s) => source[s].includes(id)) ?? null,
    [],
  );
  const stageOf = (overId: string, source: Record<LeadStage, string[]>): LeadStage | null =>
    (LEAD_STAGES as string[]).includes(overId) ? (overId as LeadStage) : columnOf(overId, source);

  const onDragOver = (e: DragOverEvent) => {
    const { active, over } = e;
    if (!over) { setOverStage(null); setOverBuild(null); return; }
    const id = String(active.id);
    const source = draft ?? committed;
    const from = columnOf(id, committed);
    const overId = String(over.id);
    // Over a Site builds tile: it lights up and nothing in the columns moves.
    if (overId.startsWith(BUILD_DROP_PREFIX)) {
      setOverStage(null);
      setOverBuild(from === 'client' ? null : overId.slice(BUILD_DROP_PREFIX.length));
      if ((draft ?? committed) !== committed) setDraft(null);
      return;
    }
    setOverBuild(null);
    const to = stageOf(overId, source);
    setOverStage(to && to !== from ? to : null);
    const now = columnOf(id, source);
    if (!from || !to || !now || now === to) return;
    // A lead never lands in New client before it converts, not even in the draft; and a folded
    // Lost rail has no list to show it in.
    if (dropAction(from, to) !== 'move' || (to === 'lost' && !lostOpen)) {
      if (now !== from) setDraft(null);
      return;
    }

    const next: Record<LeadStage, string[]> = { ...source };
    for (const s of LEAD_STAGES) next[s] = [...source[s]];
    next[now] = next[now].filter((x) => x !== id);
    const overIndex = next[to].indexOf(overId);
    next[to].splice(overIndex >= 0 ? overIndex : next[to].length, 0, id);
    setDraft(next);
  };

  const onDragEnd = (e: DragEndEvent) => {
    const { active, over } = e;
    const id = String(active.id);
    setActiveId(null);
    setOverStage(null);
    setOverBuild(null);
    if (!over) { setDraft(null); return; }

    const source = draft ?? committed;
    const overId = String(over.id);
    if (overId.startsWith(BUILD_DROP_PREFIX)) {
      setDraft(null);
      // A New client already has its client; a site build is for a lead.
      if (columnOf(id, committed) !== 'client') onAskBuild?.(id, overId.slice(BUILD_DROP_PREFIX.length));
      return;
    }
    const to = stageOf(overId, source);
    const from = columnOf(id, committed);
    if (!to || !from) { setDraft(null); return; }

    const action = dropAction(from, to);
    if (action === 'ask-close') {
      setDraft(null);
      onAskClose(id);
      return;
    }
    if (action === 'none') { setDraft(null); return; }

    const next = [...source[to]].filter((x) => x !== id);
    const overIndex = next.indexOf(overId);
    const insertAt = (LEAD_STAGES as string[]).includes(overId) || overIndex < 0 ? next.length : overIndex;
    next.splice(insertAt, 0, id);

    const stageChanged = from !== to;
    const { order, renormalise: needsReindex } = orderAt(next, insertAt, orderMap);
    if (needsReindex) {
      for (const { slug: movedId, order: o } of renormalise(next)) {
        onPlace(movedId, { order: o, ...(movedId === id && stageChanged ? { stage: to } : {}) });
      }
    } else {
      onPlace(id, { order, ...(stageChanged ? { stage: to } : {}) });
    }
    setDraft(null);
  };

  const hintFor = (stage: LeadStage) =>
    activeId && overStage === stage ? (stage === 'client' ? BOARD.openCloseWizard : BOARD.moveTo(LEAD_LABEL[stage])) : null;

  const renderColumn = (stage: LeadStage, onCollapse?: () => void) => {
    const ids = cols[stage];
    const unseen = ids.reduce((n, id) => {
      const lead = byId.get(id);
      return lead && isUnseen(lead, lastSeenAt) ? n + 1 : n;
    }, 0);
    return (
      <Column key={stage} stage={stage} count={ids.length} unseen={unseen} hint={hintFor(stage)} onCollapse={onCollapse}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {ids.map((id) => {
            const lead = byId.get(id);
            if (!lead) return null;
            return (
              <LeadCard
                key={id}
                lead={lead}
                extras={{ ...extrasFor(lead), unseen: isUnseen(lead, lastSeenAt) }}
                onOpen={() => onOpen(id)}
              />
            );
          })}
          {ids.length === 0 && (loading
            ? stage !== 'client' && [0, 1].map((i) => <LeadCardSkeleton key={i} />)
            : <EmptyColumn stage={stage} />)}
        </SortableContext>
      </Column>
    );
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={boardCollision}
      // Our own edge scrolling (above) instead of dnd-kit's, which only scrolls the containers around
      // where the drag started; and the columns measured on every move, since they scroll mid-drag.
      autoScroll={false}
      measuring={{ droppable: { strategy: MeasuringStrategy.Always } }}
      onDragStart={(e: DragStartEvent) => setActiveId(String(e.active.id))}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setActiveId(null);
        setOverStage(null);
        setOverBuild(null);
        setDraft(null);
      }}
    >
      <div className="flex h-full min-h-0 flex-col">
        {/* Site builds (Leads Board v5): one tile per trade mockup, above the columns, in one slim
            row since 2026-11-27 (Live Leads controls mockup A) so the columns keep the height. */}
        <SiteBuildsStrip
          layout="slim"
          loading={tilesLoading}
          tiles={tiles}
          dragging={Boolean(activeLead) && activeLead?.stage !== 'client'}
          overVertical={overBuild}
          matchVertical={activeTrade}
        />
        {/* The window's height (2026-11-18): every column runs the full height of the board and
            scrolls its own cards, so any column takes a drop wherever the others are scrolled. */}
        <div ref={boardRef} data-board="" className="flex min-h-0 flex-1 items-stretch gap-3 overflow-x-auto pb-3">
          {BOARD_STAGES.map((stage) => renderColumn(stage))}
          {lostOpen
            ? renderColumn('lost', () => toggleLost(false))
            : <LostRail count={cols.lost.length} hint={Boolean(activeId) && overStage === 'lost'} onOpen={() => toggleLost(true)} />}
        </div>
      </div>

      <DragOverlay dropAnimation={null}>
        {activeLead && (
          <div className="w-[236px] cursor-grabbing">
            <LeadFace lead={activeLead} dragging extras={extrasFor(activeLead)} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
