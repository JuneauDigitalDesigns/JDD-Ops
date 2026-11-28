'use client';
// One meeting, open in the rail (calendar upgrade, 2026-11-27; mockup approved). It replaced the
// old MeetingModal: the calendar stays in view while you read it.
//
//   - When, and the one action: Join for video, Call and Copy for a call, Open lead or Open client.
//   - Outcome pills. Done or No-show on a linked meeting offers the next step (Book follow-up, Start
//     close, Move to Lost; or Reschedule, Add call-back task), which CalendarView carries out.
//   - What the lead card knows, read live (lib/calendarModel.ts leadSummary). An unlinked meeting
//     can be linked to a lead here.
//   - Meeting notes, saved when the box loses focus. Delete asks first, as before.

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowSquareOut, Copy, Phone, PencilSimple, Star, VideoCamera, X } from '@phosphor-icons/react';
import type { Meeting, MeetingStatus } from '@/lib/meetingTypes';
import { KIND_LABEL, STATUS_LABEL } from '@/lib/meeting-meta';
import { dayLabel, endMinutes, formatTime } from '@/lib/meetingTime';
import { LEAD_LABEL } from '@/lib/lead-meta';
import { PLAN_LABELS } from '@jdd/schema';
import { needsOutcome, whoOf, WHO_COLOR, type CalendarLead } from '@/lib/calendarModel';
import { CAL } from '@/lib/calendar-copy';
import { LeadSearch } from './QuickCreate';
import s from './calendar.module.css';

export type NextStep = 'follow' | 'close' | 'lost' | 'reschedule' | 'task';

/** The outcome pills in the mockup's order. */
const OUTCOMES: MeetingStatus[] = ['scheduled', 'done', 'no-show', 'cancelled'];

const PLAN_NAME: Record<string, string> = Object.fromEntries(Object.entries(PLAN_LABELS).map(([id, l]) => [id, l.name]));

export default function MeetingDetail({
  meeting, leads, allLeads, today, nowMin, showNext, busy,
  onClose, onStatus, onNext, onDismissNext, onNotes, onDelete, onEdit, onLink, onCopy,
}: {
  meeting: Meeting;
  leads: ReadonlyMap<string, CalendarLead>;
  allLeads: readonly CalendarLead[];
  today: string;
  nowMin: number;
  /** Show the Next step box (set after Done or No-show). */
  showNext: boolean;
  busy: boolean;
  onClose: () => void;
  onStatus: (status: MeetingStatus) => void;
  onNext: (step: NextStep, el: HTMLElement) => void;
  onDismissNext: () => void;
  onNotes: (notes: string | null) => void;
  onDelete: () => void;
  onEdit: () => void;
  onLink: (leadId: string) => void;
  onCopy: (value: string) => void;
}) {
  const lead = meeting.leadId ? leads.get(meeting.leadId) : undefined;
  const who = whoOf(meeting, leads);
  const [notes, setNotes] = useState(meeting.notes ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [linking, setLinking] = useState(false);

  useEffect(() => {
    setNotes(meeting.notes ?? '');
    setConfirmDelete(false);
    setLinking(false);
  }, [meeting.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const phone = lead?.phone || meeting.phone;
  const name = lead?.businessName?.trim() || meeting.businessName;
  const contact = lead?.name || meeting.contactName;
  const KindIcon = meeting.kind === 'video' ? VideoCamera : Phone;
  const saveNotes = () => {
    const next = notes.trim();
    if (next !== (meeting.notes ?? '').trim()) onNotes(next || null);
  };
  const linked = Boolean(meeting.leadId);

  return (
    <div className={s.det}>
      <div className={s.hd}>
        <div style={{ minWidth: 0 }}>
          <h2>
            {name}
            {lead?.starred && <Star size={15} weight="fill" style={{ color: 'var(--warn)' }} />}
          </h2>
          <div className={s.hdSub}>
            {contact && <><span>{contact}</span><span style={{ color: 'var(--fg-3)' }}>·</span></>}
            <span style={{ color: WHO_COLOR[who], display: 'inline-flex', gap: 4, alignItems: 'center' }}>
              <KindIcon size={11} weight="fill" />{KIND_LABEL[meeting.kind]}
            </span>
            <span className={`${s.chip} ${who === 'client' ? s.chipGreen : who === 'lead' ? s.chipTeal : ''}`} style={{ fontSize: 11 }}>
              {CAL.who[who]}
            </span>
          </div>
        </div>
        <button type="button" className={s.x} onClick={onClose} aria-label={CAL.close}><X size={16} /></button>
      </div>

      <div>
        <div className={s.lbl}>{CAL.when}</div>
        <div className={s.whenTxt}>
          {dayLabel(meeting.day).replace(/ \d{4}$/, '')} · {formatTime(meeting.startMinutes)} to {formatTime(endMinutes(meeting))}{' '}
          <span className="meta">{CAL.minutes(meeting.durationMinutes)}</span>
        </div>
      </div>

      <div className={s.acts}>
        {meeting.kind === 'video' && meeting.joinUrl && (
          <>
            <a className="btn btn-sm btn-accent" href={meeting.joinUrl} target="_blank" rel="noreferrer"><VideoCamera size={12} weight="fill" />{CAL.join}</a>
            <span className={s.mono} title={meeting.joinUrl}>{meeting.joinUrl.replace(/^https?:\/\//, '')}</span>
          </>
        )}
        {meeting.kind === 'call' && phone && (
          <>
            <a className="btn btn-sm btn-accent" href={`tel:${phone.replace(/[^\d+]/g, '')}`}><Phone size={12} weight="fill" />{phone}</a>
            <button type="button" className="btn btn-sm" onClick={() => onCopy(phone)}><Copy size={12} />{CAL.copy}</button>
          </>
        )}
        {lead && (
          <Link
            className="btn btn-sm"
            href={lead.client && lead.clientSlug ? `/c/${encodeURIComponent(lead.clientSlug)}` : `/leads?open=${encodeURIComponent(lead.id)}`}
          >
            {lead.client ? CAL.openClient : CAL.openLead} <ArrowSquareOut size={12} />
          </Link>
        )}
      </div>

      <div>
        <div className={s.lbl}>
          {CAL.outcome}
          {needsOutcome(meeting, today, nowMin) && <span className={`${s.tag} ${s.tagWarn}`}>{CAL.needsOutcome}</span>}
        </div>
        <div className={s.pills}>
          {OUTCOMES.map((st) => (
            <button
              key={st}
              type="button"
              className={s.pill}
              aria-pressed={meeting.status === st}
              disabled={busy}
              onClick={() => { if (meeting.status !== st) onStatus(st); }}
            >
              {STATUS_LABEL[st]}
            </button>
          ))}
        </div>
      </div>

      {showNext && linked && (meeting.status === 'done' || meeting.status === 'no-show') && (
        <div className={s.follow}>
          <span className={s.followLbl}>{CAL.nextStep}</span>
          <div className={s.acts}>
            {meeting.status === 'done' ? (
              <>
                <button type="button" className="btn btn-xs" onClick={(e) => onNext('follow', e.currentTarget)}>{CAL.bookFollowUp}</button>
                {who === 'lead' && (
                  <>
                    <button type="button" className="btn btn-xs" onClick={(e) => onNext('close', e.currentTarget)}>{CAL.startClose}</button>
                    <button type="button" className="btn btn-xs" onClick={(e) => onNext('lost', e.currentTarget)}>{CAL.moveToLost}</button>
                  </>
                )}
              </>
            ) : (
              <>
                <button type="button" className="btn btn-xs" onClick={(e) => onNext('reschedule', e.currentTarget)}>{CAL.reschedule}</button>
                <button type="button" className="btn btn-xs" onClick={(e) => onNext('task', e.currentTarget)}>{CAL.addCallBack}</button>
              </>
            )}
            <button type="button" className="btn btn-xs" style={{ borderColor: 'transparent', background: 'transparent' }} onClick={onDismissNext}>
              {CAL.notNow}
            </button>
          </div>
        </div>
      )}

      {lead && !lead.client && (
        <div className={s.card}>
          <div className={s.cardHead}>
            <span>{CAL.fromLeadCard}</span>
            <span className={`${s.chip} ${lead.stage === 'scheduled' ? s.chipAmber : ''}`} style={{ fontSize: 11 }}>{LEAD_LABEL[lead.stage]}</span>
          </div>
          {lead.flag && (
            // The lead card's own Maine / Utah / California banner (lib/lead-sales-ui-copy.ts).
            <p className={s.warnline} style={{ margin: '10px 12px 0', color: '#a63d1f', background: 'var(--danger-glow)' }}>{lead.flag}</p>
          )}
          <dl className={s.factsGrid}>
            {lead.trades.length > 0 && (
              <><dt>{CAL.facts.trade}</dt><dd>{lead.trades.map((t) => <span key={t} className={s.chip}>{t}</span>)}</dd></>
            )}
            {lead.town && (
              <><dt>{CAL.facts.town}</dt><dd>{lead.town}</dd></>
            )}
            <dt>{CAL.facts.website}</dt>
            <dd>{lead.website ? CAL.website : <span className={`${s.chip} ${s.chipAmber}`}>{CAL.noWebsite}</span>}</dd>
            {lead.googleRating !== null && (
              <><dt>{CAL.facts.google}</dt><dd className={s.num}><Star size={11} weight="fill" /> {CAL.reviews(lead.googleRating, lead.googleReviewCount)}</dd></>
            )}
            {lead.planInterest && (
              <><dt>{CAL.facts.interestedIn}</dt><dd>{PLAN_NAME[lead.planInterest] ?? lead.planInterest}</dd></>
            )}
            {lead.siteBuild && (
              <>
                <dt>{CAL.facts.siteBuild}</dt>
                <dd>
                  <span className={`${s.chip} ${s.chipViolet}`}>{lead.siteBuild.trade}</span>
                  <Link className={s.link} href={`/c/${encodeURIComponent(lead.siteBuild.mockup)}/build`}>{CAL.openPreview} <ArrowSquareOut size={12} /></Link>
                </dd>
              </>
            )}
            {lead.starredTask && <><dt>{CAL.facts.starredTask}</dt><dd>{lead.starredTask}</dd></>}
            {lead.lastActivity && <><dt>{CAL.facts.last}</dt><dd>{lead.lastActivity.text}</dd></>}
            {lead.notes && <><dt>{CAL.facts.leadNotes}</dt><dd style={{ color: 'var(--fg-2)' }}>{lead.notes}</dd></>}
          </dl>
        </div>
      )}

      {lead && lead.client && (
        <div className={s.card}>
          <div className={s.cardHead}>
            <span>{CAL.fromClientRecord}</span>
            <span className={`${s.chip} ${s.chipGreen}`} style={{ fontSize: 11 }}>{CAL.who.client}</span>
          </div>
          <dl className={s.factsGrid}>
            {lead.planInterest && <><dt>{CAL.facts.plan}</dt><dd>{PLAN_NAME[lead.planInterest] ?? lead.planInterest}</dd></>}
            {lead.trades[0] && <><dt>{CAL.facts.trade}</dt><dd>{lead.trades[0]}</dd></>}
            {lead.town && <><dt>{CAL.facts.town}</dt><dd>{lead.town}</dd></>}
            {lead.lastActivity && <><dt>{CAL.facts.last}</dt><dd>{lead.lastActivity.text}</dd></>}
          </dl>
        </div>
      )}

      {!linked && (
        <div className={s.card}>
          <div className={s.cardHead}><span>{CAL.notLinked}</span></div>
          <div className={s.cardBody} style={{ position: 'relative' }}>
            {linking ? (
              <LeadSearch leads={allLeads} allowOther={false} inline onPick={(p) => { if (p.kind === 'lead') onLink(p.lead.id); setLinking(false); }} />
            ) : (
              <button type="button" className="btn btn-xs" onClick={() => setLinking(true)}>{CAL.linkLead}</button>
            )}
          </div>
        </div>
      )}

      <div>
        <div className={s.lbl}>{CAL.meetingNotes}</div>
        <textarea
          className={s.notes}
          aria-label={CAL.meetingNotes}
          placeholder={CAL.notesPlaceholder}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          onBlur={saveNotes}
        />
      </div>

      <div className={s.ft}>
        {confirmDelete ? (
          <>
            <span className="text-xs text-fg2">{CAL.deleteConfirm}</span>
            <button type="button" className="btn btn-sm" style={{ color: 'var(--danger)' }} disabled={busy} onClick={onDelete}>{CAL.delete}</button>
            <button type="button" className="btn btn-sm" onClick={() => setConfirmDelete(false)}>{CAL.cancel}</button>
          </>
        ) : (
          <button type="button" className={s.del} onClick={() => setConfirmDelete(true)}>{CAL.deleteMeeting}</button>
        )}
        <span className={s.spacer} />
        <button type="button" className="btn btn-sm" onClick={onEdit}><PencilSimple size={13} />{CAL.edit}</button>
      </div>
    </div>
  );
}
