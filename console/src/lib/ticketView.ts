/**
 * The Tickets page's rules, as pure functions over the shared ticket record plus the console's own
 * per-ticket meta (lib/ticketConsoleMeta). Client-safe: no I/O, no clock unless passed `now`.
 *
 * Built from the mockup Xander approved on 2026-11-27 (the Top bar filter design). Its labels are
 * his approved wording, so they live here once and the page imports them.
 *
 *   - Whose turn: "Needs reply" when the client wrote last, "Replied" when we did. Resolved and
 *     closed tickets are "done" whoever wrote last. It sits beside the five statuses and replaces
 *     none of them.
 *   - Wait time is measured from the client's LAST message: neutral under a day, amber from one
 *     to three days, red after.
 *   - "New" is a client message since the board was last opened (lib/boardOpened) and since this
 *     ticket was last read here, on a ticket that isn't done.
 *   - The search bar is one string: free text plus qualifiers (`status:`, `is:`, `client:`,
 *     `cat:`, `has:`). Each qualifier shows as a removable chip.
 */
import type { Ticket, TicketCategory, TicketMessage, TicketStatus } from '@jdd/schema';
import type { TicketConsoleMeta, TicketNote } from './ticketConsoleMeta';

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

// ── Whose turn ───────────────────────────────────────────────────────────────

export type Turn = 'needs' | 'replied' | 'done';

export function isDone(t: Pick<Ticket, 'status'>): boolean {
  return t.status === 'resolved' || t.status === 'closed';
}

export function lastMessage(t: Pick<Ticket, 'messages'>): TicketMessage | null {
  const m = t.messages ?? [];
  return m.length ? m[m.length - 1] : null;
}

export function lastClientMessage(t: Pick<Ticket, 'messages'>): TicketMessage | null {
  const m = t.messages ?? [];
  for (let i = m.length - 1; i >= 0; i--) if (m[i].author === 'client') return m[i];
  return null;
}

/**
 * Who has to act next, from who wrote the last message. A ticket with no messages at all (a
 * pre-thread record) is the operator's turn: someone opened it and nobody has answered.
 */
export function turnOf(t: Pick<Ticket, 'status' | 'messages'>): Turn {
  if (isDone(t)) return 'done';
  const last = lastMessage(t);
  return !last || last.author === 'client' ? 'needs' : 'replied';
}

// ── Wait time ────────────────────────────────────────────────────────────────

export type WaitBucket = 'fresh' | 'warn' | 'late';

/** Neutral under a day, amber from one to three days, red after three. */
export function waitBucket(waitedMs: number): WaitBucket {
  if (waitedMs > 3 * DAY) return 'late';
  if (waitedMs > DAY) return 'warn';
  return 'fresh';
}

/** How long the client has been waiting, from their last message; null if they never wrote. */
export function waitedMs(t: Pick<Ticket, 'messages'>, now: number): number | null {
  const c = lastClientMessage(t);
  return c ? Math.max(0, now - c.at) : null;
}

// ── New since the last look ──────────────────────────────────────────────────

/**
 * When "new" counts from for one ticket: the board's last opening, or later if this ticket was
 * read here since. Null (KV unreadable or still loading) marks nothing, never everything.
 */
export function newSinceFor(boardSince: number | null, meta: TicketConsoleMeta | undefined): number | null {
  if (boardSince === null) return null;
  const read = meta?.lastReadAt;
  return typeof read === 'number' && read > boardSince ? read : boardSince;
}

export function isNewTicket(
  t: Pick<Ticket, 'status' | 'messages'>,
  boardSince: number | null,
  meta?: TicketConsoleMeta,
): boolean {
  const since = newSinceFor(boardSince, meta);
  if (since === null || isDone(t)) return false;
  const c = lastClientMessage(t);
  return Boolean(c && c.at > since);
}

// ── Follow-ups ───────────────────────────────────────────────────────────────

/** End of the local day containing `now`: a follow-up dated today is due all day. */
export function endOfDay(now: number): number {
  const d = new Date(now);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

/** Due when its date is today or earlier, on a ticket that isn't done. */
export function isFollowUpDue(t: Pick<Ticket, 'status'>, meta: TicketConsoleMeta | undefined, now: number): boolean {
  const at = meta?.followUpAt;
  return typeof at === 'number' && !isDone(t) && at <= endOfDay(now);
}

export type FollowUpPreset = 'tomorrow' | 'in3' | 'nextWeek';

export const FOLLOW_UP_PRESETS: { id: FollowUpPreset; label: string; days: number }[] = [
  { id: 'tomorrow', label: 'Tomorrow', days: 1 },
  { id: 'in3', label: 'In 3 days', days: 3 },
  { id: 'nextWeek', label: 'Next week', days: 7 },
];

/** 9 in the morning, local, `days` from today. */
export function followUpAtFor(days: number, now: number): number {
  const d = new Date(now);
  d.setHours(9, 0, 0, 0);
  d.setDate(d.getDate() + days);
  return d.getTime();
}

/** A `<input type="date">` value (YYYY-MM-DD) as 9 in the morning local, or null if malformed. */
export function followUpAtFromDate(value: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 9, 0, 0, 0);
  return Number.isFinite(d.getTime()) ? d.getTime() : null;
}

/** The other way: an epoch as YYYY-MM-DD, local. */
export function dateInputValue(at: number | null | undefined): string {
  if (typeof at !== 'number' || !Number.isFinite(at)) return '';
  const d = new Date(at);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

// ── Labels (approved wording, from the mockup) ───────────────────────────────

export const CATEGORY_LABEL: Record<TicketCategory, string> = {
  billing: 'Billing',
  technical: 'Technical',
  content: 'Content',
  voice_agent: 'Voice agent',
  other: 'Other',
};

export type ViewId = 'needs' | 'replied' | 'follow' | 'done' | 'all';

export const VIEWS: { id: ViewId; label: string; hot?: boolean }[] = [
  { id: 'needs', label: 'Needs reply', hot: true },
  { id: 'replied', label: 'Replied' },
  { id: 'follow', label: 'Follow-up due' },
  { id: 'done', label: 'Resolved and closed' },
  { id: 'all', label: 'All' },
];

export function isViewId(v: unknown): v is ViewId {
  return typeof v === 'string' && VIEWS.some((x) => x.id === v);
}

/** The syntax list shown when the search bar has focus. */
export const SEARCH_HINTS: [string, string][] = [
  ['status:open,waiting', 'Status, one or several'],
  ['is:new', 'Client wrote since the last look'],
  ['is:needs-reply', 'Client wrote last'],
  ['client:example-roofing', 'Site slug or business name'],
  ['cat:voice-agent', 'Billing, technical, content, voice agent, other'],
  ['has:followup', 'Has a follow-up date'],
];

/** The "+ Filter" menu: what each option writes into the bar. */
export const FILTER_MENU: { title: string; options: [string, string][] }[] = [
  { title: 'Status', options: [['status:open', 'Open'], ['status:in-progress', 'In progress'], ['status:waiting', 'Waiting on client']] },
  {
    title: 'Replies',
    options: [['is:new', 'New client reply since last look'], ['is:needs-reply', 'Client wrote last'], ['is:replied', 'Replied, ball with client']],
  },
  {
    title: 'Category',
    options: [['cat:billing', 'Billing'], ['cat:technical', 'Technical'], ['cat:content', 'Content'], ['cat:voice-agent', 'Voice agent']],
  },
  { title: 'Follow-up', options: [['has:followup', 'Has a follow-up date']] },
];

export type SortId = 'wait' | 'recent' | 'opened';
export const SORTS: [SortId, string][] = [
  ['wait', 'Waiting longest'],
  ['recent', 'Latest activity'],
  ['opened', 'Newest opened'],
];

/** An empty view's own message. */
export const VIEW_EMPTY: Record<ViewId, [string, string]> = {
  needs: ['Nothing needs a reply', 'Every open ticket has a reply. Tickets come back here when a client writes again.'],
  replied: ['No tickets waiting on clients', 'Tickets move here after a reply, until the client answers.'],
  follow: ['No follow-ups due', 'Tickets with a follow-up date appear here on that day.'],
  done: ['Nothing resolved yet', 'Resolved and closed tickets stay here as history.'],
  all: ['No tickets', ''],
};

// ── Search: free text plus qualifiers ────────────────────────────────────────

export const QUALIFIER_KEYS = ['status', 'client', 'cat', 'is', 'has'] as const;
export type QualifierKey = (typeof QUALIFIER_KEYS)[number];

export const QUALIFIER_NAME: Record<QualifierKey, string> = {
  status: 'Status',
  client: 'Client',
  cat: 'Category',
  is: 'Show',
  has: 'Has',
};

export interface Qualifier {
  key: QualifierKey;
  /** Lowercased, quotes stripped; may be a comma list ("open,waiting"). */
  value: string;
  /** The token exactly as typed, so removing the chip removes just that token. */
  raw: string;
}

export interface ParsedQuery {
  qualifiers: Qualifier[];
  /** Lowercased free-text words. Every one must match. */
  text: string[];
}

const TOKEN_RE = /(\S+:"[^"]*"|"[^"]*"|\S+)/g;
const QUAL_RE = /^(status|client|cat|is|has):(.+)$/i;

/**
 * Split the bar into qualifiers and free text. A token like `foo:bar` with an unknown key is free
 * text, so a URL or a time typed into the bar still searches. `key:` with nothing after it is
 * ignored while it is being typed.
 */
export function parseQuery(q: string): ParsedQuery {
  const out: ParsedQuery = { qualifiers: [], text: [] };
  for (const tok of q.match(TOKEN_RE) ?? []) {
    const m = QUAL_RE.exec(tok);
    if (m) {
      const value = m[2].replace(/"/g, '').trim().toLowerCase();
      if (value) out.qualifiers.push({ key: m[1].toLowerCase() as QualifierKey, value, raw: tok });
      continue;
    }
    if (/^(status|client|cat|is|has):$/i.test(tok)) continue;
    const word = tok.replace(/"/g, '').trim().toLowerCase();
    if (word) out.text.push(word);
  }
  return out;
}

/** A chip's readable value: "voice-agent" → "voice agent", "open,waiting" → "open, waiting". */
export function chipValue(q: Qualifier): string {
  return q.value.replace(/-/g, ' ').replace(/,/g, ', ');
}

/** Add a qualifier token to the bar once. */
export function addToken(q: string, token: string): string {
  const parts = q.split(/\s+/).filter(Boolean);
  if (!parts.includes(token)) parts.push(token);
  return parts.join(' ');
}

/** Remove one token exactly as typed. */
export function removeToken(q: string, raw: string): string {
  const toks: string[] = [...(q.match(TOKEN_RE) ?? [])];
  const i = toks.indexOf(raw);
  if (i > -1) toks.splice(i, 1);
  return toks.join(' ');
}

const STATUS_ALIAS: Record<string, TicketStatus> = {
  open: 'open',
  in_progress: 'in_progress',
  progress: 'in_progress',
  waiting: 'waiting_on_client',
  waiting_on_client: 'waiting_on_client',
  resolved: 'resolved',
  closed: 'closed',
};

/** What a ticket needs to be filtered: the record, its meta and the client's display name. */
export interface TicketRow {
  ticket: Ticket;
  meta?: TicketConsoleMeta;
  clientName: string;
}

export interface MatchContext {
  boardSince: number | null;
  now: number;
}

function matchOne(row: TicketRow, key: QualifierKey, v: string, ctx: MatchContext): boolean {
  const t = row.ticket;
  switch (key) {
    case 'status':
      return STATUS_ALIAS[v.replace(/-/g, '_')] === t.status;
    case 'client':
      return t.siteSlug.toLowerCase().includes(v) || row.clientName.toLowerCase().includes(v);
    case 'cat':
      return t.category.startsWith(v.replace(/-/g, '_'));
    case 'is':
      if (v === 'new') return isNewTicket(t, ctx.boardSince, row.meta);
      if (v === 'needs-reply' || v === 'needs_reply') return turnOf(t) === 'needs';
      if (v === 'replied') return turnOf(t) === 'replied';
      return false;
    case 'has':
      if (v === 'followup' || v === 'follow-up') return typeof row.meta?.followUpAt === 'number';
      return false;
  }
}

/** A comma list is OR within one qualifier; separate qualifiers are AND. */
export function matchesQualifier(row: TicketRow, q: Qualifier, ctx: MatchContext): boolean {
  return q.value.split(',').map((s) => s.trim()).filter(Boolean).some((v) => matchOne(row, q.key, v, ctx));
}

/** Free text matches the subject, the client (slug or name) and every message's text. */
export function matchesText(row: TicketRow, words: string[]): boolean {
  if (!words.length) return true;
  const t = row.ticket;
  const hay = [t.subject, t.siteSlug, row.clientName, ...(t.messages ?? []).map((m) => m.text)].join(' ').toLowerCase();
  return words.every((w) => hay.includes(w));
}

export function matchesQuery(row: TicketRow, parsed: ParsedQuery, ctx: MatchContext): boolean {
  return parsed.qualifiers.every((q) => matchesQualifier(row, q, ctx)) && matchesText(row, parsed.text);
}

// ── Views and counts ─────────────────────────────────────────────────────────

export function inView(row: TicketRow, view: ViewId, now: number): boolean {
  switch (view) {
    case 'needs':
      return turnOf(row.ticket) === 'needs';
    case 'replied':
      return turnOf(row.ticket) === 'replied';
    case 'follow':
      return isFollowUpDue(row.ticket, row.meta, now);
    case 'done':
      return isDone(row.ticket);
    case 'all':
      return true;
  }
}

/** Each tab's count, with the search applied, so a count always equals what its tab would list. */
export function viewCounts(rows: TicketRow[], parsed: ParsedQuery, ctx: MatchContext): Record<ViewId, number> {
  const out: Record<ViewId, number> = { needs: 0, replied: 0, follow: 0, done: 0, all: 0 };
  for (const r of rows) {
    if (!matchesQuery(r, parsed, ctx)) continue;
    for (const v of VIEWS) if (inView(r, v.id, ctx.now)) out[v.id]++;
  }
  return out;
}

/** The latest thing that happened on a ticket: a message, a status change or the record's own stamp. */
export function lastActivityAt(t: Ticket): number {
  const m = lastMessage(t)?.at ?? 0;
  const a = t.activity?.length ? t.activity[t.activity.length - 1].at : 0;
  return Math.max(m, a, t.updatedAt ?? 0, t.createdAt);
}

export function sortRows(rows: TicketRow[], sort: SortId, now: number): TicketRow[] {
  const out = [...rows];
  if (sort === 'wait') {
    // Oldest client message first; a ticket the client never wrote on goes last.
    const key = (r: TicketRow) => lastClientMessage(r.ticket)?.at ?? now;
    out.sort((a, b) => key(a) - key(b) || b.ticket.createdAt - a.ticket.createdAt);
  } else if (sort === 'recent') {
    out.sort((a, b) => lastActivityAt(b.ticket) - lastActivityAt(a.ticket));
  } else {
    out.sort((a, b) => b.ticket.createdAt - a.ticket.createdAt);
  }
  return out;
}

/** The All view's groups, in the order they display. */
export const ALL_GROUPS: [Turn, string][] = [
  ['needs', 'Needs reply'],
  ['replied', 'Replied'],
  ['done', 'Resolved and closed'],
];

/**
 * The rows a view lists, in display order. In All they are grouped by whose turn it is, so the
 * keyboard cursor and "n of m" follow what is on screen.
 */
export function visibleRows(
  rows: TicketRow[],
  opts: { view: ViewId; query: string; sort: SortId } & MatchContext,
): TicketRow[] {
  const parsed = parseQuery(opts.query);
  const ctx = { boardSince: opts.boardSince, now: opts.now };
  const sorted = sortRows(
    rows.filter((r) => inView(r, opts.view, opts.now) && matchesQuery(r, parsed, ctx)),
    opts.sort,
    opts.now,
  );
  if (opts.view !== 'all') return sorted;
  return ALL_GROUPS.flatMap(([g]) => sorted.filter((r) => turnOf(r.ticket) === g));
}

// ── Row and thread pieces ────────────────────────────────────────────────────

/**
 * The snippet: the last message with who wrote it in front. "New:" on a ticket whose only message
 * is the client's first one, "Client:" on a later client reply, "Replied:" on ours.
 */
export function snippetOf(t: Pick<Ticket, 'messages'>): { who: string; text: string } | null {
  const last = lastMessage(t);
  if (!last) return null;
  if (last.author === 'operator') return { who: 'Replied', text: last.text };
  return { who: (t.messages?.length ?? 0) === 1 ? 'New' : 'Client', text: last.text };
}

export type ThreadItem =
  | { kind: 'message'; at: number; message: TicketMessage }
  | { kind: 'event'; at: number; text: string }
  | { kind: 'note'; at: number; note: TicketNote };

/**
 * The open ticket's thread, for display only: messages, status changes and internal notes in time
 * order. "Ticket opened" is dropped, since the first message says it. Reads its inputs and returns
 * a new list; it never writes a note into `messages`.
 */
export function threadItems(t: Ticket, notes: readonly TicketNote[] = []): ThreadItem[] {
  const items: ThreadItem[] = [
    ...(t.messages ?? []).map((m): ThreadItem => ({ kind: 'message', at: m.at, message: m })),
    ...(t.activity ?? [])
      .filter((a) => a.kind !== 'created' && a.text !== 'Ticket opened')
      .map((a): ThreadItem => ({ kind: 'event', at: a.at, text: a.text })),
    ...notes.map((n): ThreadItem => ({ kind: 'note', at: n.at, note: n })),
  ];
  const rank = { message: 0, event: 1, note: 2 } as const;
  return items.sort((a, b) => a.at - b.at || rank[a.kind] - rank[b.kind]);
}

/** The client wrote after the status was set to Waiting on client. */
export function repliedWhileWaiting(t: Ticket): boolean {
  return t.status === 'waiting_on_client' && lastMessage(t)?.author === 'client';
}

/** Compact relative time: "now", "40m", "5h", "3d". Future times read the same way ("in" is the caller's). */
export function rel(at: number, now: number): string {
  const d = Math.abs(now - at);
  if (d < 60_000) return 'now';
  if (d < HOUR) return `${Math.round(d / 60_000)}m`;
  if (d < DAY) return `${Math.round(d / HOUR)}h`;
  return `${Math.round(d / DAY)}d`;
}

/** "5h ago", or "now" without the "ago". */
export function ago(at: number, now: number): string {
  const r = rel(at, now);
  return r === 'now' ? 'now' : `${r} ago`;
}
