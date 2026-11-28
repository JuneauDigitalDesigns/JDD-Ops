'use client';
// Quick create (calendar upgrade, 2026-11-27; mockup approved). Opens beside the slot that was
// clicked (centred on a phone), or from New meeting, C, Book, Book follow-up and Reschedule. Chosen
// the lead and the meeting takes its business, contact, trade and phone from the card; a name that
// matches nobody makes an unlinked meeting. Overlap is a warning, never a block, as before.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Phone, VideoCamera, Warning, X } from '@phosphor-icons/react';
import type { Meeting, MeetingKind } from '@/lib/meetingTypes';
import { MEETING_DURATIONS, MEETING_TIME_STEP } from '@/lib/meetingTypes';
import { firstConflict, formatTime } from '@/lib/meetingTime';
import { LEAD_LABEL } from '@/lib/lead-meta';
import { WHO_COLOR, addDays, shortDay, weekStartOf, type CalendarLead } from '@/lib/calendarModel';
import { CAL } from '@/lib/calendar-copy';
import s from './calendar.module.css';

export interface QuickCreateInit {
  day: string;
  startMinutes: number;
  durationMinutes?: number;
  kind?: MeetingKind;
  leadId?: string;
  /** Where to open: the click's viewport point. Centred when absent. */
  x?: number;
  y?: number;
}

export interface QuickCreateValues {
  day: string;
  startMinutes: number;
  durationMinutes: number;
  kind: MeetingKind;
  leadId?: string;
  businessName: string;
  contactName?: string;
  trade?: string;
  phone?: string;
  joinUrl?: string;
}

type Chosen = { kind: 'lead'; lead: CalendarLead } | { kind: 'other'; name: string } | null;

const TIMES: number[] = [];
for (let m = 6 * 60; m <= 21 * 60; m += MEETING_TIME_STEP) TIMES.push(m);

/** One lead as a line under its name: "Dana R. · Scheduled · Roofing · Gainesville". */
export function leadLine(l: CalendarLead): string {
  return [l.name, LEAD_LABEL[l.stage], l.trades[0], l.town].filter(Boolean).join(' · ');
}

/** The search half of the picker: an input and up to five matches, then "Other: …". */
export function LeadSearch({
  leads, onPick, allowOther, inline = false, autoFocus = true,
}: {
  leads: readonly CalendarLead[];
  onPick: (p: Exclude<Chosen, null>) => void;
  allowOther: boolean;
  inline?: boolean;
  autoFocus?: boolean;
}) {
  const [q, setQ] = useState('');
  const [hi, setHi] = useState(0);
  const input = useRef<HTMLInputElement | null>(null);
  useEffect(() => { if (autoFocus) input.current?.focus(); }, [autoFocus]);

  const v = q.trim().toLowerCase();
  const hits = useMemo(
    () =>
      v
        ? leads
            .filter((l) => l.stage !== 'lost' && `${l.businessName} ${l.name} ${l.town ?? ''}`.toLowerCase().includes(v))
            .slice(0, 5)
        : [],
    [leads, v],
  );
  const options: Exclude<Chosen, null>[] = [
    ...hits.map((lead) => ({ kind: 'lead' as const, lead })),
    ...(allowOther && v ? [{ kind: 'other' as const, name: q.trim() }] : []),
  ];

  return (
    <>
      <input
        ref={input}
        className={s.inp}
        autoComplete="off"
        placeholder={CAL.withPlaceholder}
        aria-label={CAL.with}
        value={q}
        onChange={(e) => { setQ(e.target.value); setHi(0); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setHi((h) => Math.min(h + 1, options.length - 1)); }
          if (e.key === 'ArrowUp') { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
          if (e.key === 'Enter' && options[hi]) { e.preventDefault(); onPick(options[hi]); }
        }}
      />
      {options.length > 0 && (
        <div className={`panel ${s.opts} ${inline ? s.optsInline : ''}`} role="listbox">
          {options.map((o, i) => (
            <button
              key={o.kind === 'lead' ? o.lead.id : '_other'}
              type="button"
              role="option"
              aria-selected={i === hi}
              className={`${s.opt} ${i === hi ? s.optHi : ''}`}
              onMouseEnter={() => setHi(i)}
              onClick={() => onPick(o)}
            >
              {o.kind === 'lead' ? (
                <>
                  <b>
                    <i className={s.swatch} style={{ background: WHO_COLOR[o.lead.client ? 'client' : 'lead'], marginRight: 0 }} />
                    {o.lead.businessName}
                  </b>
                  <span>{leadLine(o.lead)}</span>
                </>
              ) : (
                <>
                  <b>{CAL.other(o.name)}</b>
                  <span>{CAL.notLinkedToLead}</span>
                </>
              )}
            </button>
          ))}
        </div>
      )}
    </>
  );
}

export default function QuickCreate({
  init, leads, meetings, busy, onCancel, onCreate,
}: {
  init: QuickCreateInit;
  leads: readonly CalendarLead[];
  meetings: Meeting[];
  busy: boolean;
  onCancel: () => void;
  onCreate: (v: QuickCreateValues) => void;
}) {
  const [day, setDay] = useState(init.day);
  const [start, setStart] = useState(init.startMinutes);
  const [dur, setDur] = useState(init.durationMinutes ?? 30);
  const [kind, setKind] = useState<MeetingKind>(init.kind ?? 'call');
  const [join, setJoin] = useState('');
  const [pick, setPick] = useState<Chosen>(() => {
    const lead = init.leadId ? leads.find((l) => l.id === init.leadId) : undefined;
    return lead ? { kind: 'lead', lead } : null;
  });
  const box = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  // Beside the click on a wide screen, centred on a phone; always inside the viewport.
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const near = init.x !== undefined && init.y !== undefined && vw > 640;
    let left = near ? init.x! + 14 : (vw - w) / 2;
    if (near && left + w > vw - 16) left = init.x! - w - 14;
    const top = near ? init.y! - 60 : (vh - h) / 2;
    setPos({ left: Math.max(16, Math.min(left, vw - w - 16)), top: Math.max(16, Math.min(top, vh - h - 16)) });
  }, [init.x, init.y, pick, kind]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const days = useMemo(() => {
    const ws = weekStartOf(init.day);
    const out: string[] = [];
    for (let i = -7; i < 28; i++) out.push(addDays(ws, i));
    if (!out.includes(day)) out.push(day);
    return out.sort();
  }, [init.day, day]);
  const times = TIMES.includes(start) ? TIMES : [...TIMES, start].sort((a, b) => a - b);

  const clash = firstConflict({ day, startMinutes: start, durationMinutes: dur }, meetings.filter((m) => m.status !== 'cancelled'));

  const submit = () => {
    if (!pick || busy) return;
    const joinUrl = kind === 'video' && join.trim() ? join.trim() : undefined;
    if (pick.kind === 'lead') {
      const l = pick.lead;
      onCreate({
        day, startMinutes: start, durationMinutes: dur, kind, leadId: l.id,
        businessName: l.businessName || l.name, contactName: l.name || undefined, trade: l.trades[0], phone: l.phone || undefined, joinUrl,
      });
    } else {
      onCreate({ day, startMinutes: start, durationMinutes: dur, kind, businessName: pick.name, joinUrl });
    }
  };

  return (
    <>
      <div className={s.scrim} onClick={onCancel} />
      <div
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={CAL.newMeeting}
        className={`panel ${s.pop}`}
        style={pos ? { left: pos.left, top: pos.top } : { left: -9999, top: 0 }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && pick && (e.target as HTMLElement).tagName !== 'INPUT') { e.preventDefault(); submit(); }
        }}
      >
        <h3>
          {CAL.newMeeting}
          <button type="button" className={s.x} onClick={onCancel} aria-label={CAL.close}><X size={14} /></button>
        </h3>

        <div className={s.field}>
          <span className={s.fieldLbl}>{CAL.with}</span>
          {pick ? (
            <div className={s.picked} style={pick.kind === 'lead' ? { borderLeft: `3px solid ${WHO_COLOR[pick.lead.client ? 'client' : 'lead']}` } : undefined}>
              <div className={s.pickedTxt}>
                <b>{pick.kind === 'lead' ? pick.lead.businessName : pick.name}</b>
                <span>{pick.kind === 'lead' ? leadLine(pick.lead) : CAL.notLinkedShort}</span>
              </div>
              <button type="button" className="btn btn-xs" style={{ borderColor: 'transparent', background: 'transparent' }} onClick={() => setPick(null)}>
                {CAL.change}
              </button>
            </div>
          ) : (
            <LeadSearch leads={leads} allowOther onPick={setPick} />
          )}
        </div>

        <div className={s.row2}>
          <label className={s.field}>
            <span className={s.fieldLbl}>{CAL.day}</span>
            <select className={s.inp} value={day} onChange={(e) => setDay(e.target.value)}>
              {days.map((d) => <option key={d} value={d}>{shortDay(d)}</option>)}
            </select>
          </label>
          <label className={s.field}>
            <span className={s.fieldLbl}>{CAL.time}</span>
            <select className={s.inp} value={start} onChange={(e) => setStart(Number(e.target.value))}>
              {times.map((m) => <option key={m} value={m}>{formatTime(m)}</option>)}
            </select>
          </label>
        </div>

        <div className={s.field}>
          <span className={s.fieldLbl}>{CAL.length}</span>
          <div className={s.pills}>
            {MEETING_DURATIONS.map((d) => (
              <button key={d} type="button" className={s.pill} aria-pressed={d === dur} onClick={() => setDur(d)}>{CAL.minutes(d)}</button>
            ))}
          </div>
        </div>

        <div className={s.field}>
          <span className={s.fieldLbl}>{CAL.kind}</span>
          <div className={s.pills}>
            <button type="button" className={s.pill} aria-pressed={kind === 'call'} onClick={() => setKind('call')}><Phone size={12} weight="fill" />{CAL.call}</button>
            <button type="button" className={s.pill} aria-pressed={kind === 'video'} onClick={() => setKind('video')}><VideoCamera size={12} weight="fill" />{CAL.video}</button>
          </div>
        </div>

        {kind === 'video' && (
          <label className={s.field}>
            <span className={s.fieldLbl}>{CAL.joinLink}</span>
            <input className={s.inp} type="url" placeholder="https://" value={join} onChange={(e) => setJoin(e.target.value)} />
          </label>
        )}

        {clash && (
          <div className={s.warnline}><Warning size={12} weight="fill" />{CAL.overlaps(clash.businessName, formatTime(clash.startMinutes))}</div>
        )}

        <div className={`${s.acts} ${s.end}`}>
          <button type="button" className="btn btn-sm" onClick={onCancel}>{CAL.cancel}</button>
          <button type="button" className="btn btn-sm btn-primary" disabled={!pick || busy} onClick={submit}>{CAL.create}</button>
        </div>
      </div>
    </>
  );
}
