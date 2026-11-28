'use client';
// The rail's resting state (calendar upgrade, 2026-11-27; mockup approved): Today with Up next,
// the rest of today, Needs an outcome (past meetings still Scheduled, with Done and No-show right
// there) and Ready to book (Contacted leads with nothing booked).

import { Copy, Phone, Star, VideoCamera } from '@phosphor-icons/react';
import type { Meeting, MeetingStatus } from '@/lib/meetingTypes';
import { compareByStart, endMinutes, formatTime } from '@/lib/meetingTime';
import { KIND_LABEL } from '@/lib/meeting-meta';
import { needsOutcome, shortDay, untilLabel, type CalendarLead } from '@/lib/calendarModel';
import { CAL } from '@/lib/calendar-copy';
import { FactChips, StateTag, colorOf, nameOf, tradeTown, type Leads } from './bits';
import s from './calendar.module.css';

export function ReadyList({ ready, onBook }: { ready: CalendarLead[]; onBook: (lead: CalendarLead, el: HTMLElement) => void }) {
  if (ready.length === 0) return <p className={s.quiet}>{CAL.allBooked}</p>;
  return (
    <div className={s.stack}>
      {ready.map((l) => (
        <div key={l.id} className={s.item}>
          <div className={s.itemTxt}>
            <b>{l.businessName || l.name}</b>
            <span>{[l.trades[0], l.town].filter(Boolean).join(' · ')}</span>
          </div>
          <button type="button" className="btn btn-xs" onClick={(e) => onBook(l, e.currentTarget)}>{CAL.book}</button>
        </div>
      ))}
    </div>
  );
}

export default function TodayRail({
  meetings, leads, ready, today, nowMin, onOpen, onOutcome, onBook, onCopy,
}: {
  meetings: Meeting[];
  leads: Leads;
  ready: CalendarLead[];
  today: string;
  nowMin: number;
  onOpen: (id: string) => void;
  onOutcome: (id: string, status: MeetingStatus) => void;
  onBook: (lead: CalendarLead, el: HTMLElement) => void;
  onCopy: (value: string) => void;
}) {
  const todays = meetings.filter((m) => m.day === today).sort(compareByStart);
  const next = todays.find((m) => m.status === 'scheduled' && endMinutes(m) > nowMin) ?? null;
  const rest = todays.filter((m) => m !== next);
  const needs = meetings
    .filter((m) => needsOutcome(m, today, nowMin))
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : compareByStart(a, b)));

  return (
    <>
      <section className={s.rsec}>
        <header className={s.rsecHead}>
          <h2>{CAL.today} <span className="meta">{shortDay(today)}</span></h2>
          <span className="meta">{CAL.meetingCount(todays.length)}</span>
        </header>

        {next ? (
          <UpNext m={next} leads={leads} nowMin={nowMin} onOpen={onOpen} onCopy={onCopy} />
        ) : (
          <div className="panel" style={{ padding: 14 }}>
            <p className={s.quiet} style={{ padding: 0 }}>{todays.length ? CAL.nothingElseToday : CAL.nothingToday}</p>
          </div>
        )}

        {rest.length > 0 && (
          <div className={s.list}>
            {rest.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`${s.rowbtn} ${m.status === 'done' ? s.isDone : ''}`}
                style={{ ['--c' as string]: colorOf(m, leads) }}
                onClick={() => onOpen(m.id)}
              >
                <span className={s.t}>{formatTime(m.startMinutes)}</span>
                <span className={s.rowS} />
                <span className={s.rowTxt}>
                  <span className={s.rowN}>{nameOf(m, leads)}</span>
                  <span className={s.rowD}>{tradeTown(m, leads) || KIND_LABEL[m.kind]}</span>
                </span>
                <StateTag m={m} today={today} nowMin={nowMin} short />
              </button>
            ))}
          </div>
        )}
      </section>

      <section className={s.rsec}>
        <header className={s.rsecHead}>
          <h2>{CAL.needsOutcome} {needs.length > 0 && <span className={`${s.count} ${s.countWarn}`}>{needs.length}</span>}</h2>
        </header>
        {needs.length ? (
          <div className={s.stack}>
            {needs.map((m) => (
              <div key={m.id} className={`${s.item} ${s.itemNeeds}`}>
                <button type="button" className={s.itemTxt} style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer', color: 'inherit' }} onClick={() => onOpen(m.id)}>
                  <b>{nameOf(m, leads)}</b>
                  <span>{shortDay(m.day)} · {formatTime(m.startMinutes)}</span>
                </button>
                <button type="button" className="btn btn-xs" onClick={() => onOutcome(m.id, 'done')}>{CAL.done}</button>
                <button type="button" className="btn btn-xs" onClick={() => onOutcome(m.id, 'no-show')}>{CAL.noShow}</button>
              </div>
            ))}
          </div>
        ) : (
          <p className={s.quiet}>{CAL.allHaveOutcome}</p>
        )}
      </section>

      <section className={s.rsec}>
        <header className={s.rsecHead}>
          <h2>{CAL.readyToBook}</h2>
          <span className="meta">{CAL.readyHint}</span>
        </header>
        <ReadyList ready={ready} onBook={onBook} />
      </section>
    </>
  );
}

function UpNext({
  m, leads, nowMin, onOpen, onCopy,
}: {
  m: Meeting;
  leads: Leads;
  nowMin: number;
  onOpen: (id: string) => void;
  onCopy: (value: string) => void;
}) {
  const lead = m.leadId ? leads.get(m.leadId) : undefined;
  const phone = lead?.phone || m.phone;
  const sub = [lead?.name || m.contactName, lead?.trades[0] ?? m.trade, lead?.town].filter(Boolean).join(' · ');
  return (
    <div className={`panel ${s.next}`} style={{ ['--c' as string]: colorOf(m, leads) }}>
      <div className={s.nextTop}>
        <span className="meta">{CAL.upNext}</span>
        <span className={`meta ${s.num}`}>{formatTime(m.startMinutes)} to {formatTime(endMinutes(m))}</span>
      </div>
      <div className={s.in}>{untilLabel(m.startMinutes - nowMin)}</div>
      <div>
        <div className={s.biz}>
          {nameOf(m, leads)}
          {lead?.starred && <Star size={14} weight="fill" style={{ color: 'var(--warn)' }} />}
        </div>
        {sub && <div className={s.sub}>{sub}</div>}
      </div>
      <div className={s.facts}><FactChips lead={lead} /></div>
      {m.notes && <p className={s.nextNotes}>{m.notes}</p>}
      <div className={s.acts}>
        {m.kind === 'video' && m.joinUrl ? (
          <a className="btn btn-sm btn-accent" href={m.joinUrl} target="_blank" rel="noreferrer"><VideoCamera size={12} weight="fill" />{CAL.join}</a>
        ) : phone ? (
          <>
            <a className="btn btn-sm btn-accent" href={`tel:${phone.replace(/[^\d+]/g, '')}`}><Phone size={12} weight="fill" />{phone}</a>
            <button type="button" className="btn btn-xs" onClick={() => onCopy(phone)} aria-label={CAL.copy}><Copy size={12} /></button>
          </>
        ) : null}
        <button type="button" className="btn btn-xs" onClick={() => onOpen(m.id)}>{CAL.details}</button>
      </div>
    </div>
  );
}
