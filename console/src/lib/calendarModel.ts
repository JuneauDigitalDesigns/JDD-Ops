/**
 * The calendar's reading of meetings and leads (calendar upgrade, 2026-11-27; mockup approved by
 * Xander, "Build it"). Pure and CLIENT-SAFE, like meetingTime.ts beside it: the /api/calendar route
 * builds the lead summaries with it, the calendar screen draws everything from it, and
 * test/calendar-model.test.mjs holds it to worked examples.
 *
 *   - leadSummary: what the calendar shows about a lead, read live from the card (the meeting's own
 *     snapshot stays the fallback when the lead is gone).
 *   - whoOf: lead, client or other, for the colour.
 *   - needsOutcome: a meeting that has ended and is still Scheduled.
 *   - readyToBook: Contacted leads with no Scheduled meeting from today on.
 *   - followUpsFrom: every lead task with a follow-up date.
 *   - layoutDay: side-by-side columns for overlapping meetings in the week grid.
 */
import type { Meeting } from './meetingTypes';
import type { LeadStage, PlanInterest, QueuedLead } from './leadTypes';
import { leadFaceFacts } from '@/components/leads/cardFace';
import { hasWebsite } from './leadFilters';
import { starredTask } from './leadTasks';
import { normaliseStage } from './leadStages';
import { verticalLabel } from './leadTrades';

/** The lead facts the calendar shows on a meeting, the rail and the agenda. */
export interface CalendarLead {
  id: string;
  businessName: string;
  name: string;
  phone: string;
  stage: LeadStage;
  /** A client: a New client or a Client Lead Card. */
  client: boolean;
  /** The client folder a converted lead links to. */
  clientSlug: string | null;
  trades: string[];
  town: string | null;
  /** The Maine / Utah / California flag's tooltip, when the lead is in one of them. */
  flag: string | null;
  website: boolean;
  googleRating: number | null;
  googleReviewCount: number | null;
  planInterest: PlanInterest | null;
  /** A trade mockup building this lead's site: its slug (for /c/{slug}/build) and trade. */
  siteBuild: { mockup: string; trade: string } | null;
  starred: boolean;
  starredTask: string | null;
  lastActivity: { text: string; at: number } | null;
  /** The lead's notes as plain text, at most NOTES_EXCERPT characters. */
  notes: string | null;
  /** Its tasks that carry a follow-up date. */
  datedTasks: { id: string; text: string; dueDay: string; done: boolean }[];
}

export const NOTES_EXCERPT = 280;

/** Notes are formatted HTML; the calendar shows the words only. */
export function notesText(html: string | undefined): string | null {
  if (!html) return null;
  const text = html
    .replace(/<(br|\/p|\/li|\/h\d)\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return null;
  return text.length > NOTES_EXCERPT ? `${text.slice(0, NOTES_EXCERPT - 1).trimEnd()}…` : text;
}

export function leadSummary(lead: QueuedLead): CalendarLead {
  const face = leadFaceFacts(lead);
  const stage = normaliseStage(lead);
  const task = starredTask(lead);
  return {
    id: lead.id,
    businessName: lead.businessName,
    name: lead.name,
    phone: lead.phone,
    stage,
    client: stage === 'client',
    clientSlug: lead.convertedSlug ?? null,
    trades: face.trades.map((t) => t.label),
    town: face.town,
    flag: face.flag?.title ?? null,
    website: hasWebsite(lead),
    googleRating: typeof lead.googleRating === 'number' ? lead.googleRating : null,
    googleReviewCount: typeof lead.googleReviewCount === 'number' ? lead.googleReviewCount : null,
    planInterest: lead.planInterest ?? null,
    siteBuild: lead.siteBuild ? { mockup: lead.siteBuild.mockup, trade: verticalLabel(lead.siteBuild.vertical) } : null,
    starred: Boolean(lead.starred),
    starredTask: task?.text ?? null,
    lastActivity: face.lastActivity.text ? face.lastActivity : null,
    notes: notesText(lead.notes),
    datedTasks: (lead.tasks ?? [])
      .filter((t) => typeof t.dueDay === 'string')
      .map((t) => ({ id: t.id, text: t.text, dueDay: t.dueDay as string, done: Boolean(t.doneAt) })),
  };
}

/* ───────────────────────────── Who a meeting is with ───────────────────────────── */

export type MeetingWho = 'lead' | 'client' | 'other';

export function whoOf(meeting: Pick<Meeting, 'leadId'>, leads: ReadonlyMap<string, CalendarLead>): MeetingWho {
  if (!meeting.leadId) return 'other';
  const lead = leads.get(meeting.leadId);
  if (!lead) return 'lead';
  return lead.client ? 'client' : 'lead';
}

/** The colour token for each, from the console's own palette. */
export const WHO_COLOR: Record<MeetingWho, string> = {
  lead: 'var(--accent)',
  client: 'var(--ok)',
  other: 'var(--fg-3)',
};

/* ───────────────────────────── Outcomes ───────────────────────────── */

/** Ended (on an earlier day, or today before `nowMinutes`) and still Scheduled. */
export function needsOutcome(
  m: Pick<Meeting, 'day' | 'startMinutes' | 'durationMinutes' | 'status'>,
  today: string,
  nowMinutes: number,
): boolean {
  if (m.status !== 'scheduled') return false;
  if (m.day < today) return true;
  return m.day === today && m.startMinutes + m.durationMinutes <= nowMinutes;
}

/** Contacted leads with no Scheduled meeting from today on, most recently touched first. */
export function readyToBook(
  leads: readonly CalendarLead[],
  meetings: readonly Pick<Meeting, 'leadId' | 'day' | 'status'>[],
  today: string,
  touched: ReadonlyMap<string, number> = new Map(),
): CalendarLead[] {
  const booked = new Set<string>();
  for (const m of meetings) if (m.leadId && m.status === 'scheduled' && m.day >= today) booked.add(m.leadId);
  return leads
    .filter((l) => l.stage === 'contacted' && !booked.has(l.id))
    .sort((a, b) => (touched.get(b.id) ?? b.lastActivity?.at ?? 0) - (touched.get(a.id) ?? a.lastActivity?.at ?? 0));
}

export interface FollowUp {
  leadId: string;
  taskId: string;
  businessName: string;
  text: string;
  day: string;
  done: boolean;
}

/** Every dated task on every lead, by day then text. A lost lead's follow-ups are left out. */
export function followUpsFrom(leads: readonly CalendarLead[]): FollowUp[] {
  const out: FollowUp[] = [];
  for (const l of leads) {
    if (l.stage === 'lost') continue;
    for (const t of l.datedTasks) out.push({ leadId: l.id, taskId: t.id, businessName: l.businessName, text: t.text, day: t.dueDay, done: t.done });
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.text.localeCompare(b.text)));
}

/* ───────────────────────────── Week grid layout ───────────────────────────── */

export interface Placed<T> {
  item: T;
  /** Column within its overlap group, 0-based. */
  col: number;
  /** Columns in its overlap group. */
  cols: number;
}

/**
 * Overlapping meetings sit side by side. Meetings are taken in start order; a group runs while the
 * next one starts before the group's latest end. Each takes the first column free at its start.
 */
export function layoutDay<T extends Pick<Meeting, 'startMinutes' | 'durationMinutes'>>(list: readonly T[]): Placed<T>[] {
  const sorted = [...list].sort((a, b) => a.startMinutes - b.startMinutes || b.durationMinutes - a.durationMinutes);
  const out: Placed<T>[] = [];
  let group: Placed<T>[] = [];
  let ends: number[] = [];
  let groupEnd = -1;
  const flush = () => {
    for (const p of group) p.cols = ends.length;
    out.push(...group);
    group = [];
    ends = [];
    groupEnd = -1;
  };
  for (const m of sorted) {
    if (group.length && m.startMinutes >= groupEnd) flush();
    let col = ends.findIndex((end) => end <= m.startMinutes);
    if (col === -1) col = ends.length;
    ends[col] = m.startMinutes + m.durationMinutes;
    group.push({ item: m, col, cols: 1 });
    groupEnd = Math.max(groupEnd, m.startMinutes + m.durationMinutes);
  }
  if (group.length) flush();
  return out;
}

/** A pointer position in minutes from midnight, snapped to `step`, kept inside [min, max]. */
export function snapMinutes(raw: number, step: number, min: number, max: number): number {
  const snapped = Math.round(raw / step) * step;
  return Math.max(min, Math.min(snapped, max));
}

/** The grid's hours: 8a to 6p, widened to fit any meeting outside them. */
export function gridHours(meetings: readonly Pick<Meeting, 'startMinutes' | 'durationMinutes'>[]): { from: number; to: number } {
  let from = 8;
  let to = 18;
  for (const m of meetings) {
    from = Math.min(from, Math.floor(m.startMinutes / 60));
    to = Math.max(to, Math.ceil((m.startMinutes + m.durationMinutes) / 60));
  }
  return { from, to: Math.min(to, 24) };
}

/* ───────────────────────────── Days ───────────────────────────── */

const pad = (n: number) => String(n).padStart(2, '0');
const utc = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const fmt = (dt: Date) => `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;

export function addDays(day: string, n: number): string {
  const dt = utc(day);
  dt.setUTCDate(dt.getUTCDate() + n);
  return fmt(dt);
}

/** 0 = Sunday. */
export function weekdayOf(day: string): number {
  return utc(day).getUTCDay();
}

/** The Sunday that starts the week holding `day` (the calendar is Sunday first). */
export function weekStartOf(day: string): string {
  return addDays(day, -weekdayOf(day));
}

export function addMonths(day: string, n: number): string {
  const dt = utc(day);
  dt.setUTCDate(1);
  dt.setUTCMonth(dt.getUTCMonth() + n);
  return fmt(dt);
}

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "Tue, Dec 1". */
export function shortDay(day: string): string {
  const dt = utc(day);
  return `${DOW[dt.getUTCDay()]}, ${MON[dt.getUTCMonth()]} ${dt.getUTCDate()}`;
}

/** "Nov 29 to Dec 5, 2026", "Dec 6 to 12, 2026". */
export function rangeLabel(from: string, to: string): string {
  const a = utc(from);
  const b = utc(to);
  const end = a.getUTCMonth() === b.getUTCMonth() ? `${b.getUTCDate()}` : `${MON[b.getUTCMonth()]} ${b.getUTCDate()}`;
  return `${MON[a.getUTCMonth()]} ${a.getUTCDate()} to ${end}, ${b.getUTCFullYear()}`;
}

/** "in 25 min", "in 1 h 5 min", "Now". */
export function untilLabel(minutes: number): string {
  if (minutes <= 0) return 'Now';
  if (minutes < 60) return `in ${minutes} min`;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return m ? `in ${h} h ${m} min` : `in ${h} h`;
}

/** A video meeting's join link: an absolute http(s) URL, at most 500 characters, or null. */
export function cleanJoinUrl(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!s || s.length > 500) return null;
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : null;
  } catch {
    return null;
  }
}
