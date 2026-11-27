/**
 * What the console keeps about a ticket that the client must never see: internal notes, the
 * follow-up date and when the ticket was last read here. Plus the operator's saved replies.
 *
 * WHY THIS IS NOT ON THE TICKET RECORD. The shared record (`@jdd/schema` ticket.ts, key
 * `jdd:ticket:item:{id}`) is read by the agency portal, which shows the client `messages[]`, and
 * every operator reply or status change emails the client from it (lib/emails/ticket-update.ts).
 * A note written into `messages[]`, or any field on that record, is one portal change away from
 * reaching the client. So these live in console-owned keys the portal never reads:
 *
 *   jdd:console:ticket-meta:v1:{ticketId}   — TicketConsoleMeta
 *   jdd:console:ticket-saved-replies:v1     — SavedReply[]
 *
 * No TTL: a note is history, like the ticket. Deleting a ticket deletes its meta.
 *
 * Client-safe: types, keys and pure read-modify-write ops. The KV half is ticketConsoleStore.ts.
 */

export interface TicketNote {
  id: string;
  at: number;
  text: string;
}

export interface TicketConsoleMeta {
  /** Epoch ms of the follow-up, or absent. Drives the Follow-up due view. */
  followUpAt?: number | null;
  /** Internal notes, oldest first. Shown in the thread here; never emailed, never in the portal. */
  notes: TicketNote[];
  /** When this ticket was last opened here, so opening one ticket clears only its own dot. */
  lastReadAt?: number | null;
}

export interface SavedReply {
  id: string;
  text: string;
  createdAt: number;
}

export const TICKET_META_PREFIX = 'jdd:console:ticket-meta:v1:';
export const ticketMetaKey = (ticketId: string) => `${TICKET_META_PREFIX}${ticketId}`;
export const SAVED_REPLIES_KEY = 'jdd:console:ticket-saved-replies:v1';

export const NOTE_MAX = 4000;
export const SAVED_REPLY_MAX = 4000;
export const SAVED_REPLIES_LIMIT = 50;

export function emptyMeta(): TicketConsoleMeta {
  return { notes: [] };
}

/** Any stored value, made safe to render: a pre-field record, or junk, reads as empty. */
export function normalizeMeta(raw: unknown): TicketConsoleMeta {
  if (!raw || typeof raw !== 'object') return emptyMeta();
  const r = raw as Partial<TicketConsoleMeta>;
  const notes = Array.isArray(r.notes)
    ? r.notes.filter((n): n is TicketNote => Boolean(n) && typeof n.text === 'string' && typeof n.at === 'number' && typeof n.id === 'string')
    : [];
  const out: TicketConsoleMeta = { notes };
  if (typeof r.followUpAt === 'number' && Number.isFinite(r.followUpAt)) out.followUpAt = r.followUpAt;
  if (typeof r.lastReadAt === 'number' && Number.isFinite(r.lastReadAt)) out.lastReadAt = r.lastReadAt;
  return out;
}

export function normalizeSavedReplies(raw: unknown): SavedReply[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (s): s is SavedReply => Boolean(s) && typeof s.id === 'string' && typeof s.text === 'string' && typeof s.createdAt === 'number',
  );
}

/** One change to a ticket's meta. The route validates the body into exactly this. */
export type MetaChange =
  | { kind: 'note'; text: string }
  | { kind: 'followUp'; at: number | null }
  | { kind: 'read'; at: number };

/** Validate a request body into a MetaChange, or say what is wrong. */
export function parseMetaChange(body: unknown): MetaChange | { error: string } {
  if (!body || typeof body !== 'object') return { error: 'Invalid body.' };
  const b = body as Record<string, unknown>;
  if ('note' in b) {
    if (typeof b.note !== 'string' || !b.note.trim()) return { error: 'note must be a non-empty string.' };
    if (b.note.length > NOTE_MAX) return { error: `A note is at most ${NOTE_MAX} characters.` };
    return { kind: 'note', text: b.note.trim() };
  }
  if ('followUpAt' in b) {
    if (b.followUpAt === null) return { kind: 'followUp', at: null };
    if (typeof b.followUpAt !== 'number' || !Number.isFinite(b.followUpAt) || b.followUpAt <= 0) {
      return { error: 'followUpAt must be a time or null.' };
    }
    return { kind: 'followUp', at: b.followUpAt };
  }
  if ('read' in b && b.read === true) return { kind: 'read', at: 0 };
  return { error: 'Nothing to update.' };
}

/** Apply one change. Pure: returns a new meta and never touches the ticket. */
export function applyMetaChange(prev: TicketConsoleMeta, change: MetaChange, now: number, id: string): TicketConsoleMeta {
  const base = normalizeMeta(prev);
  switch (change.kind) {
    case 'note':
      return { ...base, notes: [...base.notes, { id, at: now, text: change.text }] };
    case 'followUp': {
      const next = { ...base };
      if (change.at === null) delete next.followUpAt;
      else next.followUpAt = change.at;
      return next;
    }
    case 'read':
      return { ...base, lastReadAt: now };
  }
}

/** Add a saved reply at the end, skipping an exact duplicate. */
export function addSavedReply(list: SavedReply[], text: string, now: number, id: string): SavedReply[] {
  const t = text.trim();
  if (!t || list.some((s) => s.text === t)) return list;
  return [...list, { id, text: t, createdAt: now }].slice(-SAVED_REPLIES_LIMIT);
}

export function removeSavedReply(list: SavedReply[], id: string): SavedReply[] {
  return list.filter((s) => s.id !== id);
}

/** A saved reply's one-line label in the menu: its first line, cut short. */
export function savedReplyLabel(s: Pick<SavedReply, 'text'>, max = 60): string {
  const first = s.text.split('\n')[0].trim();
  return first.length > max ? `${first.slice(0, max - 1).trimEnd()}…` : first;
}
