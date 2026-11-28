'use client';
// The week as a time grid (calendar upgrade, 2026-11-27; mockup approved).
//
// Sunday first, like the month. A Follow-ups row of dated To do tasks sits under the day heads. The
// grid runs 8a to 6p, widened for any meeting outside it. Overlapping meetings sit side by side
// (lib/calendarModel.ts layoutDay).
//
// Drag is plain pointer events rather than dnd-kit: a drop here changes the TIME as well as the day,
// snapped to 15 minutes, which dnd-kit's droppables (whole cells) don't give. A press that travels
// under 5px is a click and opens the meeting, the same threshold the leads board uses. A click on
// empty grid opens quick create at that slot.

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, Phone, Star, VideoCamera, Warning } from '@phosphor-icons/react';
import type { Meeting } from '@/lib/meetingTypes';
import { MEETING_TIME_STEP } from '@/lib/meetingTypes';
import { formatTime, overlaps } from '@/lib/meetingTime';
import { gridHours, layoutDay, snapMinutes, weekdayOf, type FollowUp } from '@/lib/calendarModel';
import { CAL } from '@/lib/calendar-copy';
import { colorOf, nameOf, stateClass, stateTag, tradeTown, type Leads } from './bits';
import { KIND_LABEL } from '@/lib/meeting-meta';
import s from './calendar.module.css';

const HH = 64; // px per hour; matches --hh
const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

type Drag = { id: string; x0: number; y0: number; grab: number; moved: boolean; day: string; start: number };

export default function WeekGrid({
  days, meetings, leads, followUps, today, nowMin, selId, empty,
  onOpen, onCreateAt, onMove, onToggleFollowUp,
}: {
  days: string[];
  meetings: Meeting[];
  leads: Leads;
  followUps: FollowUp[];
  today: string;
  nowMin: number;
  selId: string | null;
  /** Shown over the grid when the week has no meetings. */
  empty: ReactNode;
  onOpen: (id: string) => void;
  onCreateAt: (day: string, startMinutes: number, x: number, y: number) => void;
  onMove: (id: string, day: string, startMinutes: number) => void;
  onToggleFollowUp: (f: FollowUp) => void;
}) {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const [ghost, setGhost] = useState<{ id: string; day: string; start: number } | null>(null);

  const inWeek = useMemo(() => meetings.filter((m) => m.day >= days[0] && m.day <= days[6]), [meetings, days]);
  const shown = useMemo(
    () => inWeek.map((m) => (ghost && ghost.id === m.id ? { ...m, day: ghost.day, startMinutes: ghost.start } : m)),
    [inWeek, ghost],
  );
  const { from, to } = useMemo(() => gridHours(inWeek), [inWeek]);
  const top0 = from * 60;

  // Window listeners for the drag, so a re-render under the pointer can't drop it.
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current;
      if (!d) return;
      if (!d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 5) return;
      d.moved = true;
      const body = bodyRef.current;
      if (!body) return;
      const cols = Array.from(body.querySelectorAll<HTMLElement>('[data-day]'));
      const m = meetings.find((x) => x.id === d.id);
      if (!m || cols.length === 0) return;
      let day = d.day;
      for (const c of cols) {
        const r = c.getBoundingClientRect();
        if (e.clientX >= r.left && e.clientX < r.right) day = c.dataset.day!;
      }
      const top = cols[0].getBoundingClientRect().top;
      const raw = top0 + ((e.clientY - top) / HH) * 60 - d.grab;
      const start = snapMinutes(raw, MEETING_TIME_STEP, top0, to * 60 - m.durationMinutes);
      if (day !== d.day || start !== d.start) {
        d.day = day;
        d.start = start;
        setGhost({ id: d.id, day, start });
      }
    };
    const up = () => {
      const d = drag.current;
      if (!d) return;
      drag.current = null;
      suppressClick.current = true;
      setTimeout(() => { suppressClick.current = false; }, 0);
      if (!d.moved) {
        setGhost(null);
        onOpen(d.id);
        return;
      }
      const m = meetings.find((x) => x.id === d.id);
      if (m && (m.day !== d.day || m.startMinutes !== d.start)) onMove(d.id, d.day, d.start);
      setGhost(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [meetings, onMove, onOpen, top0, to]);

  const hours: number[] = [];
  for (let h = from; h < to; h++) hours.push(h);

  return (
    <>
      <div className={s.scrollx}>
        <div className={s.wk}>
          <div className={s.wkHead}>
            <div />
            {days.map((d) => (
              <div key={d} className={d === today ? s.isToday : undefined}>
                {DOW[weekdayOf(d)]} <b>{Number(d.slice(8))}</b>
              </div>
            ))}
          </div>

          <div className={s.wkAll}>
            <div>{CAL.followUps}</div>
            {days.map((d) => (
              <div key={d}>
                {followUps.filter((f) => f.day === d).map((f) => (
                  <FollowUpChip key={f.taskId} f={f} onToggle={() => onToggleFollowUp(f)} />
                ))}
              </div>
            ))}
          </div>

          <div className={s.wkBodyWrap}>
            <div className={s.wkBody} ref={bodyRef}>
              <div className={s.hours}>
                {hours.map((h) => (
                  <div key={h} style={{ height: HH }}>{h === from ? '' : formatTime(h * 60).replace(':00', '')}</div>
                ))}
              </div>
              {days.map((d) => {
                const wd = weekdayOf(d);
                const cls = [
                  s.col,
                  d < today ? s.colPast : '',
                  d === today ? s.colToday : '',
                  (wd === 0 || wd === 6) && d !== today ? s.colWeekend : '',
                ].join(' ');
                const list = shown.filter((m) => m.day === d);
                return (
                  <div
                    key={d}
                    data-day={d}
                    className={cls}
                    style={{ height: (to - from) * HH }}
                    onClick={(e) => {
                      if (suppressClick.current) return;
                      if ((e.target as HTMLElement).closest('[data-ev]')) return;
                      const r = e.currentTarget.getBoundingClientRect();
                      const raw = top0 + Math.floor((((e.clientY - r.top) / HH) * 60) / MEETING_TIME_STEP) * MEETING_TIME_STEP;
                      onCreateAt(d, Math.min(raw, to * 60 - MEETING_TIME_STEP), e.clientX, e.clientY);
                    }}
                  >
                    {d === today && nowMin >= top0 && nowMin <= to * 60 && (
                      <div className={s.nowline} style={{ top: ((nowMin - top0) / 60) * HH }} />
                    )}
                    {layoutDay(list).map(({ item: m, col, cols }) => {
                      const clash = shown.some((o) => o.id !== m.id && o.status !== 'cancelled' && m.status !== 'cancelled' && overlaps(m, o));
                      return (
                        <Block
                          key={m.id}
                          m={m}
                          leads={leads}
                          today={today}
                          nowMin={nowMin}
                          top={((m.startMinutes - top0) / 60) * HH}
                          col={col}
                          cols={cols}
                          clash={clash}
                          selected={selId === m.id}
                          dragging={ghost?.id === m.id}
                          onPointerDown={(e) => {
                            if (e.button !== 0) return;
                            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
                            drag.current = {
                              id: m.id, x0: e.clientX, y0: e.clientY, grab: ((e.clientY - r.top) / HH) * 60, moved: false,
                              day: m.day, start: m.startMinutes,
                            };
                          }}
                          onOpen={() => onOpen(m.id)}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      {inWeek.length === 0 && empty}
    </>
  );
}

export function FollowUpChip({ f, onToggle }: { f: FollowUp; onToggle: () => void }) {
  const showBiz = !f.text.toLowerCase().includes(f.businessName.trim().toLowerCase());
  const label = showBiz ? `${f.text} · ${f.businessName}` : f.text;
  return (
    <button
      type="button"
      className={`${s.fu} ${f.done ? s.fuDone : ''}`}
      title={label}
      aria-pressed={f.done}
      onClick={(e) => { e.stopPropagation(); onToggle(); }}
    >
      <span className={s.box}>{f.done && <Check size={8} weight="bold" />}</span>
      <span className={s.fuText}>
        {f.text}
        {showBiz && <span className={s.fuBiz}> · {f.businessName}</span>}
      </span>
    </button>
  );
}

function Block({
  m, leads, today, nowMin, top, col, cols, clash, selected, dragging, onPointerDown, onOpen,
}: {
  m: Meeting;
  leads: Leads;
  today: string;
  nowMin: number;
  top: number;
  col: number;
  cols: number;
  clash: boolean;
  selected: boolean;
  dragging: boolean;
  onPointerDown: (e: React.PointerEvent) => void;
  onOpen: () => void;
}) {
  const h = Math.max((m.durationMinutes / 60) * HH - 2, 20);
  const w = 100 / cols;
  const lead = m.leadId ? leads.get(m.leadId) : undefined;
  const Icon = m.kind === 'video' ? VideoCamera : Phone;
  const name = nameOf(m, leads);
  const second = tradeTown(m, leads);
  const tag = stateTag(m, today, nowMin);
  const cls = [s.ev, stateClass(m, today, nowMin), selected ? s.sel : '', dragging ? s.dragging : ''].join(' ');
  return (
    <div
      data-ev={m.id}
      role="button"
      tabIndex={0}
      aria-label={`${formatTime(m.startMinutes)} ${name}`}
      className={cls}
      style={{
        ['--c' as string]: colorOf(m, leads),
        top,
        height: h,
        left: `calc(${col * w}% + 2px)`,
        width: `calc(${w}% - 5px)`,
      }}
      onPointerDown={onPointerDown}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); }
      }}
    >
      <div className={s.l1}>
        <span className={s.t}>{formatTime(m.startMinutes)}</span>
        <span className={s.n}>{name}</span>
        {lead?.starred && <Star size={11} weight="fill" className={s.star} />}
        {clash && <span className={s.ovl} title={CAL.overlapsAnother}><Warning size={11} weight="fill" /></span>}
        <Icon size={11} weight="fill" className={s.k} />
      </div>
      {h >= 40 && (
        <div className={s.l2}>
          {h < 54 && tag}
          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{second || KIND_LABEL[m.kind]}</span>
        </div>
      )}
      {h >= 54 && tag && <div>{tag}</div>}
    </div>
  );
}
