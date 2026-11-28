'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowsClockwise, CalendarBlank, CaretLeft, CaretRight, Plus } from '@phosphor-icons/react';
import type { Meeting, MeetingStatus } from '@/lib/meetingTypes';
import { firstConflict, formatTime, monthLabel, todayDay } from '@/lib/meetingTime';
import {
  addDays, addMonths, followUpsFrom, leadSummary, rangeLabel, readyToBook, shortDay, weekStartOf,
  type CalendarLead, type FollowUp,
} from '@/lib/calendarModel';
import { CAL } from '@/lib/calendar-copy';
import type { QueuedLead } from '@/lib/leadTypes';
import RefreshButton from '@/components/shell/RefreshButton';
import WarnBanner from '@/components/shell/WarnBanner';
import WeekGrid from './WeekGrid';
import MonthGrid from './MonthGrid';
import AgendaList, { AGENDA_DAYS } from './AgendaList';
import TodayRail, { ReadyList } from './TodayRail';
import MeetingDetail, { type NextStep } from './MeetingDetail';
import QuickCreate, { type QuickCreateInit, type QuickCreateValues } from './QuickCreate';
import MeetingForm, { type MeetingFormValues } from './MeetingForm';
import { nameOf } from './bits';
import s from './calendar.module.css';

/**
 * The calendar screen (calendar upgrade, 2026-11-27; mockup approved by Xander, "Build it").
 *
 * Week first, with month and agenda one key away; a rail that shows Today (Up next, Needs an
 * outcome, Ready to book) or the open meeting with what its lead card knows. One read,
 * /api/calendar, brings meetings and live lead summaries; writes go where they always did
 * (/api/meetings, PATCH /api/leads).
 *
 * Error discipline is LeadsView's, as before: a failed refresh never replaces the view. You keep
 * the last-known calendar and get a dismissible banner; a hard error only when there is nothing to
 * show. Writes are optimistic and the next refresh reconciles.
 */

type View = 'week' | 'month' | 'agenda';
const VIEWS: View[] = ['week', 'month', 'agenda'];
const VIEW_KEY = 'jdd:calendar:view';

/** The mutable subset a PATCH may carry, mirroring the server's MeetingPatch (server-only). */
type MeetingWrite = Partial<Pick<Meeting, 'day' | 'startMinutes' | 'durationMinutes' | 'kind' | 'status' | 'businessName'>> & {
  contactName?: string | null;
  trade?: string | null;
  phone?: string | null;
  notes?: string | null;
  joinUrl?: string | null;
  leadId?: string | null;
};

function readView(): View {
  try {
    const v = window.localStorage.getItem(VIEW_KEY);
    return VIEWS.includes(v as View) ? (v as View) : 'week';
  } catch {
    return 'week';
  }
}
function storeView(v: View) {
  try { window.localStorage.setItem(VIEW_KEY, v); } catch { /* storage blocked: the view just isn't remembered */ }
}

function nowMinutes(): number {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
}

export default function CalendarView() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [leadList, setLeadList] = useState<CalendarLead[]>([]);
  const [view, setView] = useState<View>('week');
  const [today, setToday] = useState(todayDay);
  const [nowMin, setNowMin] = useState(nowMinutes);
  const [anchor, setAnchor] = useState(todayDay);
  const [selId, setSelId] = useState<string | null>(null);
  const [nextFor, setNextFor] = useState<string | null>(null);
  const [quick, setQuick] = useState<QuickCreateInit | null>(null);
  const [form, setForm] = useState<MeetingFormValues | null>(null);
  const [keysOpen, setKeysOpen] = useState(false);
  const [toast, setToast] = useState<{ msg: string; n: number } | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [warning, setWarning] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [busy, setBusy] = useState(false);
  const hasData = useRef(false);
  const prefillRead = useRef(false);
  const railRef = useRef<HTMLElement | null>(null);

  const leads = useMemo(() => new Map(leadList.map((l) => [l.id, l])), [leadList]);
  const followUps = useMemo(() => followUpsFrom(leadList), [leadList]);
  const ready = useMemo(() => readyToBook(leadList, meetings, today), [leadList, meetings, today]);

  useEffect(() => { setView(readView()); }, []);
  // The clock: the now line, Up next and Needs an outcome keep up while the page is open.
  useEffect(() => {
    const t = setInterval(() => { setNowMin(nowMinutes()); setToday(todayDay()); }, 30_000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const say = useCallback((msg: string) => setToast((p) => ({ msg, n: (p?.n ?? 0) + 1 })), []);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch('/api/calendar', { cache: 'no-store' });
      const data = (await res.json()) as { meetings?: Meeting[]; leads?: CalendarLead[]; error?: string };
      const list = data.meetings ?? [];
      setMeetings(list);
      setLeadList(data.leads ?? []);
      hasData.current = list.length > 0;
      if (data.error) {
        if (list.length === 0 && !(data.leads ?? []).length) setError(data.error);
        else setWarning(data.error);
      } else {
        setError(null);
        setWarning(null);
      }
    } catch {
      if (hasData.current) setWarning(CAL.unreachable);
      else setError(CAL.unreachable);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // "Add to calendar" on a lead card lands here with ?create=1&leadId=…: quick create opens with the
  // lead picked, once the leads have loaded. One-shot, and the query is stripped so a refresh
  // doesn't reopen it.
  useEffect(() => {
    if (loading || prefillRead.current) return;
    if (searchParams.get('create') !== '1') return;
    prefillRead.current = true;
    const leadId = searchParams.get('leadId') ?? undefined;
    setQuick({ day: todayDay(), startMinutes: 9 * 60, leadId });
    router.replace('/calendar');
  }, [loading, searchParams, router]);

  const chooseView = useCallback((v: View) => { setView(v); storeView(v); }, []);

  /* ── Writes ── */

  const patch = useCallback(async (id: string, next: MeetingWrite) => {
    setMeetings((prev) => prev.map((m) => (m.id === id ? ({ ...m, ...next } as Meeting) : m)));
    try {
      const res = await fetch('/api/meetings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...next }),
      });
      if (!res.ok) { setWarning(CAL.didNotSave); return; }
      const data = (await res.json()) as { meeting?: Meeting };
      if (data.meeting) setMeetings((prev) => prev.map((m) => (m.id === id ? data.meeting! : m)));
    } catch {
      setWarning(CAL.didNotSave);
    }
  }, []);

  /** A change to a lead through PATCH /api/leads; its summary is replaced from the answer. */
  const patchLead = useCallback(async (id: string, body: Record<string, unknown>): Promise<boolean> => {
    try {
      const res = await fetch('/api/leads', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...body }),
      });
      if (!res.ok) { setWarning(CAL.didNotSave); return false; }
      const data = (await res.json()) as { lead?: QueuedLead };
      if (data.lead) {
        const sum = leadSummary(data.lead);
        setLeadList((prev) => prev.map((l) => (l.id === id ? sum : l)));
      }
      return true;
    } catch {
      setWarning(CAL.didNotSave);
      return false;
    }
  }, []);

  const create = useCallback(async (v: QuickCreateValues) => {
    setBusy(true);
    try {
      const res = await fetch('/api/meetings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(v),
      });
      const data = (await res.json().catch(() => ({}))) as { meeting?: Meeting; error?: string };
      if (!res.ok || !data.meeting) { setWarning(data.error ?? CAL.createFailed); return; }
      const mtg = data.meeting;
      setMeetings((prev) => [...prev, mtg]);
      const lead = v.leadId ? leads.get(v.leadId) : undefined;
      // The route moves a lead to Scheduled on a confirmed event, never a client or one already there.
      const moved = Boolean(lead && !lead.client && (lead.stage === 'new' || lead.stage === 'contacted'));
      if (moved) setLeadList((prev) => prev.map((l) => (l.id === lead!.id ? { ...l, stage: 'scheduled' } : l)));
      setQuick(null);
      setSelId(mtg.id);
      setNextFor(null);
      setAnchor(mtg.day);
      say(CAL.booked(shortDay(mtg.day), formatTime(mtg.startMinutes), moved));
    } catch {
      setWarning(CAL.createFailed);
    } finally {
      setBusy(false);
    }
  }, [leads, say]);

  const remove = useCallback(async (id: string) => {
    setMeetings((prev) => prev.filter((m) => m.id !== id));
    setSelId(null);
    try {
      const res = await fetch('/api/meetings', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });
      if (!res.ok) { setWarning(CAL.deleteFailed); load(); }
    } catch {
      setWarning(CAL.deleteFailed);
      load();
    }
  }, [load]);

  const move = useCallback((id: string, day: string, startMinutes?: number) => {
    const m = meetings.find((x) => x.id === id);
    if (!m) return;
    const start = startMinutes ?? m.startMinutes;
    const clash = firstConflict({ day, startMinutes: start, durationMinutes: m.durationMinutes }, meetings.filter((x) => x.status !== 'cancelled'), id);
    patch(id, startMinutes === undefined ? { day } : { day, startMinutes: start });
    setSelId(id);
    say(CAL.moved(shortDay(day), formatTime(start), clash ? nameOf(clash, leads) : null));
  }, [meetings, patch, say, leads]);

  const setStatus = useCallback((id: string, status: MeetingStatus) => {
    const m = meetings.find((x) => x.id === id);
    patch(id, { status });
    setSelId(id);
    setNextFor((status === 'done' || status === 'no-show') && m?.leadId ? id : null);
  }, [meetings, patch]);

  const toggleFollowUp = useCallback(async (f: FollowUp) => {
    setLeadList((prev) => prev.map((l) => (l.id !== f.leadId ? l : {
      ...l, datedTasks: l.datedTasks.map((t) => (t.id === f.taskId ? { ...t, done: !f.done } : t)),
    })));
    const ok = await patchLead(f.leadId, { taskOp: { kind: f.done ? 'uncheck' : 'check', id: f.taskId } });
    if (ok) say(f.done ? CAL.reopened(f.text) : CAL.checkedOff(f.text));
    else load();
  }, [patchLead, say, load]);

  const copy = useCallback((value: string) => {
    navigator.clipboard?.writeText(value).then(() => say(CAL.copied(value)), () => {});
  }, [say]);

  const near = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    return { x: r.left - 380, y: r.top };
  };

  const nextStep = useCallback(async (m: Meeting, step: NextStep, el: HTMLElement) => {
    setNextFor(null);
    if (!m.leadId) return;
    if (step === 'follow' || step === 'reschedule') {
      setQuick({ day: addDays(m.day, 2), startMinutes: m.startMinutes, durationMinutes: m.durationMinutes, kind: m.kind, leadId: m.leadId, ...near(el) });
      return;
    }
    if (step === 'close') {
      router.push(`/leads/${encodeURIComponent(m.leadId)}/close`);
      return;
    }
    const name = nameOf(m, leads);
    if (step === 'lost') {
      if (await patchLead(m.leadId, { stage: 'lost' })) say(CAL.movedToLost(name));
      return;
    }
    // A call-back task, due tomorrow, on the lead's To do list.
    const due = addDays(today, 1);
    const ok = await patchLead(m.leadId, {
      taskOp: { kind: 'add', id: globalThis.crypto.randomUUID(), text: CAL.callBackText(name), dueDay: due },
    });
    if (ok) say(CAL.callBackAdded(shortDay(due)));
  }, [leads, patchLead, router, say, today]);

  /* ── Navigation and keys ── */

  const shift = useCallback((dir: 1 | -1) => {
    setAnchor((a) => (view === 'week' ? addDays(a, 7 * dir) : view === 'agenda' ? addDays(a, AGENDA_DAYS * dir) : addMonths(a, dir)));
  }, [view]);

  const openNew = useCallback((init?: Partial<QuickCreateInit>) => {
    setQuick({ day: init?.day ?? (anchor >= today ? anchor : today), startMinutes: init?.startMinutes ?? 10 * 60, ...init });
  }, [anchor, today]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      const tag = el?.tagName?.toLowerCase();
      if (quick || form) return; // their own dialogs own the keys
      if (e.key === 'Escape') {
        if (keysOpen) setKeysOpen(false);
        else if (selId) setSelId(null);
        return;
      }
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || el?.isContentEditable || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === '?') { setKeysOpen((o) => !o); return; }
      if (keysOpen) return;
      const k = e.key.toLowerCase();
      if (k === 't') setAnchor(today);
      else if (k === 'j' || e.key === 'ArrowRight') shift(1);
      else if (k === 'k' || e.key === 'ArrowLeft') shift(-1);
      else if (k === 'w') chooseView('week');
      else if (k === 'm') chooseView('month');
      else if (k === 'a') chooseView('agenda');
      else if (k === 'c') { e.preventDefault(); openNew(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [quick, form, keysOpen, selId, today, shift, chooseView, openNew]);

  // On a narrow screen the rail sits under the grid: bring an opened meeting into view.
  useEffect(() => {
    if (selId && typeof window !== 'undefined' && window.innerWidth < 1000) railRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [selId]);

  const ws = weekStartOf(anchor);
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(ws, i)), [ws]);
  const range =
    view === 'week' ? rangeLabel(days[0], days[6])
      : view === 'month' ? monthLabel(anchor.slice(0, 7))
        : rangeLabel(anchor, addDays(anchor, AGENDA_DAYS - 1));

  const selected = selId ? meetings.find((m) => m.id === selId) ?? null : null;

  const emptyWeek = (
    <div className={s.empty}>
      <div className={`panel ${s.emptyCard}`}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <CalendarBlank size={18} />
          <h3>{CAL.emptyWeekTitle}</h3>
        </div>
        <p>{CAL.emptyWeekBody}</p>
        <div className={s.acts}>
          <button type="button" className="btn btn-primary" onClick={() => openNew({ day: days.find((d) => d >= today) ?? days[0] })}>
            <Plus size={13} /> {CAL.newMeeting} <span className={`${s.kbd} ${s.primaryKbd}`}>C</span>
          </button>
        </div>
        <div>
          <div className={s.lbl}>{CAL.readyToBook}</div>
          <ReadyList ready={ready} onBook={(l, el) => openNew({ leadId: l.id, day: addDays(today, 1), ...near(el) })} />
        </div>
      </div>
    </div>
  );

  return (
    <div className={s.page}>
      <RefreshButton onClick={load} busy={refreshing} />

      {warning && !error && <WarnBanner message={warning} onRetry={load} onDismiss={() => setWarning(null)} busy={refreshing} />}

      {loading ? (
        <div className="flex flex-1 items-center justify-center"><p className="meta text-fg3">{CAL.loading}</p></div>
      ) : error ? (
        <div className="flex flex-1 items-start justify-start px-6 py-10 md:px-10">
          <div className="panel max-w-md p-6">
            <h3 className="mb-1 font-display text-base font-medium" style={{ color: 'var(--danger)' }}>{CAL.loadFailed}</h3>
            <p className="text-xs text-fg2">{error}</p>
            <button type="button" onClick={load} className="btn btn-sm mt-3" disabled={refreshing}>
              <ArrowsClockwise size={13} className={refreshing ? 'animate-spin' : undefined} /> {CAL.tryAgain}
            </button>
          </div>
        </div>
      ) : (
        <div className={`no-scrollbar ${s.scroll}`}>
          <div className={s.frame}>
            <div className={s.tools}>
              <button type="button" className={s.navbtn} onClick={() => shift(-1)} aria-label={CAL.previous}><CaretLeft size={14} /></button>
              <button type="button" className={s.navbtn} onClick={() => shift(1)} aria-label={CAL.next}><CaretRight size={14} /></button>
              <h1 className={s.range}>{range}</h1>
              <button type="button" className="btn btn-sm" onClick={() => setAnchor(today)}>{CAL.today} <span className={s.kbd}>T</span></button>
              <span className={s.seg} role="group" aria-label={CAL.viewGroup}>
                {VIEWS.map((v) => (
                  <button key={v} type="button" aria-pressed={view === v} onClick={() => chooseView(v)}>
                    {CAL.views[v]} <span className={s.kbd}>{v[0].toUpperCase()}</span>
                  </button>
                ))}
              </span>
              <span className={s.spacer} />
              <span className={s.legend} aria-label={CAL.colourKey}>
                <span><i className={s.swatch} style={{ background: 'var(--accent)' }} />{CAL.who.lead}</span>
                <span><i className={s.swatch} style={{ background: 'var(--ok)' }} />{CAL.who.client}</span>
                <span><i className={s.swatch} style={{ background: 'var(--fg-3)' }} />{CAL.who.other}</span>
              </span>
              <button type="button" className="btn btn-sm" style={{ borderColor: 'transparent', background: 'transparent' }} onClick={() => setKeysOpen(true)} aria-label={CAL.shortcuts}>
                <span className={s.kbd}>?</span>
              </button>
              <button type="button" className="btn btn-sm btn-primary" onClick={() => openNew()}>
                <Plus size={13} /> {CAL.newMeeting} <span className={`${s.kbd} ${s.primaryKbd}`}>C</span>
              </button>
            </div>

            <div className={s.stage}>
              <div className={s.main}>
                {view === 'week' && (
                  <WeekGrid
                    days={days}
                    meetings={meetings}
                    leads={leads}
                    followUps={followUps}
                    today={today}
                    nowMin={nowMin}
                    selId={selId}
                    empty={emptyWeek}
                    onOpen={(id) => { setSelId(id); setNextFor(null); }}
                    onCreateAt={(day, startMinutes, x, y) => openNew({ day, startMinutes, x, y })}
                    onMove={(id, day, start) => move(id, day, start)}
                    onToggleFollowUp={toggleFollowUp}
                  />
                )}
                {view === 'month' && (
                  <MonthGrid
                    ym={anchor.slice(0, 7)}
                    meetings={meetings}
                    leads={leads}
                    followUps={followUps}
                    today={today}
                    nowMin={nowMin}
                    onOpen={(id) => { setSelId(id); setNextFor(null); }}
                    onCreate={(day, x, y) => openNew({ day, startMinutes: 10 * 60, x, y })}
                    onMove={(id, day) => move(id, day)}
                    onShowWeek={(day) => { setAnchor(day); chooseView('week'); }}
                  />
                )}
                {view === 'agenda' && (
                  <AgendaList
                    from={anchor}
                    meetings={meetings}
                    leads={leads}
                    followUps={followUps}
                    today={today}
                    nowMin={nowMin}
                    onOpen={(id) => { setSelId(id); setNextFor(null); }}
                    onToggleFollowUp={toggleFollowUp}
                  />
                )}
              </div>

              <aside className={s.rail} aria-label={CAL.railLabel} ref={railRef}>
                {selected ? (
                  <MeetingDetail
                    meeting={selected}
                    leads={leads}
                    allLeads={leadList}
                    today={today}
                    nowMin={nowMin}
                    showNext={nextFor === selected.id}
                    busy={busy}
                    onClose={() => setSelId(null)}
                    onStatus={(st) => setStatus(selected.id, st)}
                    onNext={(step, el) => nextStep(selected, step, el)}
                    onDismissNext={() => setNextFor(null)}
                    onNotes={(notes) => patch(selected.id, { notes })}
                    onDelete={() => remove(selected.id)}
                    onEdit={() => setForm({
                      id: selected.id,
                      day: selected.day,
                      startMinutes: selected.startMinutes,
                      durationMinutes: selected.durationMinutes,
                      kind: selected.kind,
                      businessName: selected.businessName,
                      contactName: selected.contactName ?? '',
                      trade: selected.trade ?? '',
                      phone: selected.phone ?? '',
                      notes: selected.notes ?? '',
                      joinUrl: selected.joinUrl ?? '',
                      leadId: selected.leadId,
                    })}
                    onLink={(leadId) => patch(selected.id, { leadId })}
                    onCopy={copy}
                  />
                ) : (
                  <TodayRail
                    meetings={meetings}
                    leads={leads}
                    ready={ready}
                    today={today}
                    nowMin={nowMin}
                    onOpen={(id) => { setSelId(id); setNextFor(null); }}
                    onOutcome={setStatus}
                    onBook={(l, el) => openNew({ leadId: l.id, day: addDays(today, 1), ...near(el) })}
                    onCopy={copy}
                  />
                )}
              </aside>
            </div>
          </div>
        </div>
      )}

      {quick && (
        <QuickCreate init={quick} leads={leadList} meetings={meetings} busy={busy} onCancel={() => setQuick(null)} onCreate={create} />
      )}

      {form && (
        <MeetingForm
          initial={form}
          allMeetings={meetings}
          busy={busy}
          onCancel={() => setForm(null)}
          onSubmit={async (v) => {
            if (!v.id) return;
            setBusy(true);
            try {
              await patch(v.id, {
                day: v.day,
                startMinutes: v.startMinutes,
                durationMinutes: v.durationMinutes,
                kind: v.kind,
                businessName: v.businessName.trim(),
                contactName: v.contactName.trim() || null,
                trade: v.trade.trim() || null,
                phone: v.phone.trim() || null,
                notes: v.notes.trim() || null,
                joinUrl: v.kind === 'video' && v.joinUrl.trim() ? v.joinUrl.trim() : null,
              });
            } finally {
              setBusy(false);
              setForm(null);
            }
          }}
        />
      )}

      {keysOpen && (
        <>
          <div className={s.scrim} onClick={() => setKeysOpen(false)} />
          <div role="dialog" aria-modal="true" aria-label={CAL.shortcuts} className={`panel ${s.keys}`}>
            <h3>{CAL.shortcuts}</h3>
            <dl>
              {CAL.keys.map(([keys, what]) => (
                <div key={what + keys.join()} style={{ display: 'contents' }}>
                  <dt>{keys.map((k) => <span key={k} className={s.kbd}>{k}</span>)}</dt>
                  <dd>{what}</dd>
                </div>
              ))}
            </dl>
          </div>
        </>
      )}

      {toast && <div key={toast.n} className={s.toast} role="status">{toast.msg}</div>}
    </div>
  );
}
