'use client';
// The month as a drag-and-drop grid (redrawn for the calendar upgrade, 2026-11-27).
//
// Cells are dnd-kit droppables and bars are draggables, with the leads board's PointerSensor
// (distance 5), so a press under 5px is a click. Dropping a bar on another day changes only its day
// and keeps its time; CalendarView checks for overlap and saves. A cell shows three meetings, then
// "+N more", which opens that week. Its open dated follow-ups are counted in the corner.

import { useMemo, useState } from 'react';
import {
  DndContext, DragOverlay, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import type { Meeting } from '@/lib/meetingTypes';
import { compareByStart, formatTime, monthMatrix } from '@/lib/meetingTime';
import type { FollowUp } from '@/lib/calendarModel';
import { CAL } from '@/lib/calendar-copy';
import { colorOf, nameOf, stateClass, type Leads } from './bits';
import s from './calendar.module.css';

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const SHOWN = 3;

export default function MonthGrid({
  ym, meetings, leads, followUps, today, nowMin, onOpen, onCreate, onMove, onShowWeek,
}: {
  /** The shown month, 'YYYY-MM'. */
  ym: string;
  meetings: Meeting[];
  leads: Leads;
  followUps: FollowUp[];
  today: string;
  nowMin: number;
  onOpen: (id: string) => void;
  onCreate: (day: string, x: number, y: number) => void;
  onMove: (id: string, day: string) => void;
  onShowWeek: (day: string) => void;
}) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [y, m0] = useMemo(() => {
    const [yy, mm] = ym.split('-').map(Number);
    return [yy, mm - 1] as const;
  }, [ym]);
  const weeks = useMemo(() => monthMatrix(y, m0), [y, m0]);

  const byDay = useMemo(() => {
    const map = new Map<string, Meeting[]>();
    for (const m of meetings) {
      const arr = map.get(m.day);
      if (arr) arr.push(m);
      else map.set(m.day, [m]);
    }
    for (const arr of map.values()) arr.sort(compareByStart);
    return map;
  }, [meetings]);
  const openFollowUps = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of followUps) if (!f.done) map.set(f.day, (map.get(f.day) ?? 0) + 1);
    return map;
  }, [followUps]);

  const active = activeId ? meetings.find((m) => m.id === activeId) ?? null : null;
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    if (!e.over) return;
    const id = String(e.active.id);
    const day = String(e.over.id);
    const m = meetings.find((x) => x.id === id);
    if (m && m.day !== day) onMove(id, day);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={(e) => setActiveId(String(e.active.id))}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div className={s.scrollx}>
        <div className={s.mo}>
          <div className={s.moHead}>
            {DOW.map((d) => <div key={d}>{d}</div>)}
          </div>
          {weeks.map((week, wi) => (
            <div key={wi} className={s.moRow}>
              {week.map(({ day, inMonth }) => (
                <Cell
                  key={day}
                  day={day}
                  inMonth={inMonth}
                  today={today}
                  nowMin={nowMin}
                  list={byDay.get(day) ?? []}
                  followUps={openFollowUps.get(day) ?? 0}
                  leads={leads}
                  onOpen={onOpen}
                  onCreate={onCreate}
                  onShowWeek={onShowWeek}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <DragOverlay dropAnimation={null}>
        {active && (
          <div style={{ width: 180 }}>
            <BarFace m={active} leads={leads} today={today} nowMin={nowMin} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}

function Cell({
  day, inMonth, today, nowMin, list, followUps, leads, onOpen, onCreate, onShowWeek,
}: {
  day: string;
  inMonth: boolean;
  today: string;
  nowMin: number;
  list: Meeting[];
  followUps: number;
  leads: Leads;
  onOpen: (id: string) => void;
  onCreate: (day: string, x: number, y: number) => void;
  onShowWeek: (day: string) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: day });
  const cls = [s.cell, inMonth ? '' : s.cellOut, day === today ? s.cellToday : '', isOver ? s.cellOver : ''].join(' ');
  return (
    <div ref={setNodeRef} className={cls} onClick={(e) => onCreate(day, e.clientX, e.clientY)}>
      <div className={s.cellTop}>
        <span className={s.dn}>{Number(day.slice(8))}</span>
        {followUps > 0 && <span className={s.fuc}>{CAL.followUpCount(followUps)}</span>}
      </div>
      {list.slice(0, SHOWN).map((m) => (
        <Bar key={m.id} m={m} leads={leads} today={today} nowMin={nowMin} onOpen={() => onOpen(m.id)} />
      ))}
      {list.length > SHOWN && (
        <button type="button" className={s.more} onClick={(e) => { e.stopPropagation(); onShowWeek(day); }}>
          {CAL.more(list.length - SHOWN)}
        </button>
      )}
    </div>
  );
}

function BarFace({ m, leads, today, nowMin }: { m: Meeting; leads: Leads; today: string; nowMin: number }) {
  return (
    <span className={`${s.bar} ${stateClass(m, today, nowMin)}`} style={{ ['--c' as string]: colorOf(m, leads) }}>
      <span className={s.t}>{formatTime(m.startMinutes)}</span>
      <span className={s.n}>{nameOf(m, leads)}</span>
    </span>
  );
}

function Bar({ m, leads, today, nowMin, onOpen }: { m: Meeting; leads: Leads; today: string; nowMin: number; onOpen: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: m.id });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      aria-label={`${formatTime(m.startMinutes)} ${nameOf(m, leads)}`}
      onClick={(e) => { e.stopPropagation(); onOpen(); }}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); }
      }}
      style={{ opacity: isDragging ? 0.35 : 1, touchAction: 'none' }}
    >
      <BarFace m={m} leads={leads} today={today} nowMin={nowMin} />
    </div>
  );
}
