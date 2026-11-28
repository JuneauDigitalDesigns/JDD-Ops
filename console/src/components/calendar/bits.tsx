'use client';
// Small pieces every calendar view shares: a meeting's colour, its state class, its tag, and the
// lead fact chips. One reading, so the week, month, agenda and rail can't disagree.

import { Check, Star } from '@phosphor-icons/react';
import type { Meeting } from '@/lib/meetingTypes';
import { WHO_COLOR, needsOutcome, whoOf, type CalendarLead } from '@/lib/calendarModel';
import { CAL } from '@/lib/calendar-copy';
import { BOARD } from '@/lib/lead-board-copy';
import s from './calendar.module.css';

export type Leads = ReadonlyMap<string, CalendarLead>;

export function colorOf(m: Meeting, leads: Leads): string {
  return WHO_COLOR[whoOf(m, leads)];
}

export function stateClass(m: Meeting, today: string, nowMin: number): string {
  if (m.status === 'done') return s.isDone;
  if (m.status === 'cancelled') return s.isCancelled;
  if (m.status === 'no-show') return s.isNoShow;
  return needsOutcome(m, today, nowMin) ? s.isNeeds : '';
}

/** The tag a meeting's state earns: No-show, Needs an outcome, Done, or nothing. */
export function StateTag({ m, today, nowMin, short = false }: { m: Meeting; today: string; nowMin: number; short?: boolean }) {
  return stateTag(m, today, nowMin, short);
}

/** The same, as a value: null when the meeting earns no tag. */
export function stateTag(m: Meeting, today: string, nowMin: number, short = false) {
  if (m.status === 'no-show') return <span className={`${s.tag} ${s.tagDanger}`}>{CAL.noShow}</span>;
  if (needsOutcome(m, today, nowMin)) return <span className={`${s.tag} ${s.tagWarn}`}>{short ? CAL.outcomeShort : CAL.needsOutcome}</span>;
  if (m.status === 'done') return <span className={`${s.tag} ${s.tagOk}`}><Check size={10} weight="bold" />{CAL.done}</span>;
  return null;
}

/** The lead's name on a meeting: live from the card, else the meeting's own snapshot. */
export function nameOf(m: Meeting, leads: Leads): string {
  const l = m.leadId ? leads.get(m.leadId) : undefined;
  return l?.businessName?.trim() || m.businessName;
}

/** "Roofing · Gainesville", for a block's second line. */
export function tradeTown(m: Meeting, leads: Leads): string {
  const l = m.leadId ? leads.get(m.leadId) : undefined;
  const trade = l?.trades[0] ?? m.trade ?? null;
  return [trade, l?.town].filter(Boolean).join(' · ');
}

export function FactChips({ lead }: { lead: CalendarLead | undefined }) {
  if (!lead) return null;
  return (
    <>
      {lead.trades[0] && <span className={s.chip}>{lead.trades[0]}</span>}
      {!lead.website && !lead.client && <span className={`${s.chip} ${s.chipAmber}`}>{CAL.noWebsite}</span>}
      {lead.googleRating !== null && (
        <span className={`${s.chip} ${s.num}`}>
          <Star size={11} weight="fill" />
          {lead.googleReviewCount !== null ? `${lead.googleRating} · ${lead.googleReviewCount}` : lead.googleRating}
        </span>
      )}
      {lead.siteBuild && <span className={`${s.chip} ${s.chipViolet}`}>{BOARD.siteBuildChip(lead.siteBuild.trade)}</span>}
    </>
  );
}
