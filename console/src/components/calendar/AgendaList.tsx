'use client';
// The next two weeks as a list (calendar upgrade, 2026-11-27; mockup approved). Meetings that need
// an outcome come first, then each day with its follow-ups and meetings. A row's button is the
// meeting's one action: Join for video, the phone number for a call.

import { Phone, VideoCamera } from '@phosphor-icons/react';
import type { Meeting } from '@/lib/meetingTypes';
import { compareByStart, endMinutes, formatTime } from '@/lib/meetingTime';
import { addDays, needsOutcome, shortDay, type FollowUp } from '@/lib/calendarModel';
import { CAL } from '@/lib/calendar-copy';
import { FactChips, colorOf, nameOf, type Leads } from './bits';
import { FollowUpChip } from './WeekGrid';
import s from './calendar.module.css';

const DOWL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function longDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${DOWL[dt.getUTCDay()]}, ${MON[m - 1]} ${d}`;
}

export const AGENDA_DAYS = 14;

export default function AgendaList({
  from, meetings, leads, followUps, today, nowMin, onOpen, onToggleFollowUp,
}: {
  from: string;
  meetings: Meeting[];
  leads: Leads;
  followUps: FollowUp[];
  today: string;
  nowMin: number;
  onOpen: (id: string) => void;
  onToggleFollowUp: (f: FollowUp) => void;
}) {
  const to = addDays(from, AGENDA_DAYS - 1);
  const needs = from <= today ? meetings.filter((m) => needsOutcome(m, today, nowMin)).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : compareByStart(a, b))) : [];
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);

  const groups = days
    .map((d) => ({
      day: d,
      list: meetings.filter((m) => m.day === d && !needsOutcome(m, today, nowMin)).sort(compareByStart),
      fus: followUps.filter((f) => f.day === d),
    }))
    .filter((g) => g.list.length || g.fus.length);

  const row = (m: Meeting, showDay: boolean) => {
    const lead = m.leadId ? leads.get(m.leadId) : undefined;
    const phone = lead?.phone || m.phone;
    return (
      <button
        key={m.id}
        type="button"
        className={`${s.agRow} ${m.status === 'done' ? s.isDone : ''}`}
        style={{ ['--c' as string]: colorOf(m, leads) }}
        onClick={() => onOpen(m.id)}
      >
        <span className={s.when}>
          {showDay && <>{shortDay(m.day)}<br /></>}
          {formatTime(m.startMinutes)} to {formatTime(endMinutes(m))}
        </span>
        <span className={s.stripe} />
        <span className={s.agWho}>
          <b>
            {nameOf(m, leads)}
            {(lead?.name || m.contactName) && (
              <span className={s.agSub}> {lead?.name || m.contactName}{lead?.town ? ` · ${lead.town}` : ''}</span>
            )}
          </b>
          <span className={s.facts}>
            <FactChips lead={lead} />
            {lead?.client && <span className={`${s.chip} ${s.chipGreen}`}>{CAL.who.client}</span>}
            {m.status === 'no-show' && <span className={`${s.chip} ${s.chipCoral}`}>{CAL.noShow}</span>}
          </span>
        </span>
        {m.kind === 'video' ? (
          <span className="btn btn-xs btn-accent"><VideoCamera size={12} weight="fill" />{CAL.join}</span>
        ) : phone ? (
          <span className="btn btn-xs btn-accent"><Phone size={12} weight="fill" />{phone}</span>
        ) : <span />}
      </button>
    );
  };

  return (
    <div className={s.ag}>
      {needs.length > 0 && (
        <div className={s.agDay}>
          <h3>{CAL.needsOutcome} <span className={`${s.count} ${s.countWarn}`}>{needs.length}</span></h3>
          {needs.map((m) => row(m, true))}
        </div>
      )}
      {groups.map((g) => (
        <div key={g.day} className={s.agDay}>
          <h3>{longDay(g.day)}{g.day === today && <span className="meta">{CAL.today}</span>}</h3>
          {g.fus.map((f) => (
            <div key={f.taskId} className={s.agFu}>
              <span style={{ display: 'inline-flex', maxWidth: '100%' }}><FollowUpChip f={f} onToggle={() => onToggleFollowUp(f)} /></span>
            </div>
          ))}
          {g.list.map((m) => row(m, false))}
        </div>
      ))}
      {groups.length === 0 && needs.length === 0 && (
        <div className="panel" style={{ padding: 20, marginTop: 12 }}>
          <h3 style={{ fontSize: 16, fontWeight: 600, marginBottom: 6 }}>{CAL.agendaEmptyTitle}</h3>
          <p className="meta" style={{ fontSize: 13 }}>{CAL.agendaEmptyBody}</p>
        </div>
      )}
    </div>
  );
}
