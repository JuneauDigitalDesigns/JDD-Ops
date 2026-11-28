/**
 * A lead's To do list (Xander, 2026-11-18; mockup and every string below approved word for word,
 * "Approve all"). A checklist on the lead card's To do tab:
 *   - tasks are added, edited, checked off, reopened, starred and deleted, each recorded in the
 *     lead's activity (lib/leadActivity.ts, taskActivity);
 *   - at most one task is starred, and only an open one: starring another moves the star, checking
 *     the starred one off clears it, nothing is promoted in its place, and reopening it doesn't
 *     star it again;
 *   - the starred task is what the board card shows on its face (starredTask);
 *   - every lead with open tasks is in Needs attention, longest unopened first
 *     (lib/attention/sources/leadTodosRule.ts).
 *
 * The card names each new task's id (a UUID), so a change can follow the add before its save
 * returns; the server checks it and stamps `createdAt` itself.
 *
 * CLIENT-SAFE: pure, no I/O.
 */
import type { LeadTask, QueuedLead } from './leadTypes';

/** A task's longest text (decided 2026-11-18). */
export const TASK_MAX = 200;
/** The most tasks one lead keeps, done ones included. */
export const TASKS_MAX = 100;

/** NEW UI strings (2026-11-18), approved word for word. */
export const TODO_UI = {
  tab: 'To do',
  addPlaceholder: 'Add a task',
  add: 'Add',
  open: (n: number) => `Open · ${n}`,
  done: (n: number) => `Done · ${n}`,
  shownOnCard: 'Shown on the card',
  noneStarred: 'No task is starred, so the board card shows none. Star one to show it there.',
  star: 'Star this task',
  starred: 'Starred task',
  edit: 'Edit task',
  remove: 'Delete task',
  checkOff: (task: string) => `Check off: ${task}`,
  reopen: (task: string) => `Reopen: ${task}`,
  // Calendar upgrade (2026-11-27): NEW, waiting on approval. A dated task shows on the calendar.
  followUpDate: 'Follow-up date',
} as const;

/* ───────────────────────────── Reading a list ───────────────────────────── */

const isOpen = (t: LeadTask) => !t.doneAt;

/** Open tasks: the starred one first, then the oldest first, as a checklist reads. */
export function openTasks(tasks: readonly LeadTask[] | undefined): LeadTask[] {
  return (tasks ?? []).filter(isOpen).sort((a, b) => Number(Boolean(b.starred)) - Number(Boolean(a.starred)) || a.createdAt - b.createdAt);
}

/** Done tasks: the most recently checked off first. */
export function doneTasks(tasks: readonly LeadTask[] | undefined): LeadTask[] {
  return (tasks ?? []).filter((t) => !isOpen(t)).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
}

/** The task the board card shows: the starred one, if it is still open. */
export function starredTask(lead: Pick<QueuedLead, 'tasks'>): LeadTask | null {
  return (lead.tasks ?? []).find((t) => t.starred && isOpen(t)) ?? null;
}

export const openTaskCount = (lead: Pick<QueuedLead, 'tasks'>) => (lead.tasks ?? []).filter(isOpen).length;

/* ───────────────────────────── Times ───────────────────────────── */

/** "just now", "12 min ago", "3 h ago", "2 days ago". */
export function taskAge(at: number, now: number): string {
  const min = Math.floor(Math.max(0, now - at) / 60_000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.floor(h / 24);
  return `${d} day${d === 1 ? '' : 's'} ago`;
}

const MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "9:40 AM", local time. Built by hand: Intl puts a narrow no-break space before AM on newer ICU. */
function clock(d: Date): string {
  const h = d.getHours();
  return `${h % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** "Added Nov 16, 9:40 AM · 2 days ago", or "Added today, …"; a done task adds "· Done 2 days ago". */
export function taskMeta(task: Pick<LeadTask, 'createdAt' | 'doneAt'>, now: number): string {
  const d = new Date(task.createdAt);
  const n = new Date(now);
  const today = d.getFullYear() === n.getFullYear() && d.getMonth() === n.getMonth() && d.getDate() === n.getDate();
  const day = today ? 'today' : `${MONTH[d.getMonth()]} ${d.getDate()}`;
  const added = `Added ${day}, ${clock(d)} · ${taskAge(task.createdAt, now)}`;
  return task.doneAt ? `${added} · Done ${taskAge(task.doneAt, now)}` : added;
}

/* ───────────────────────────── Changes ───────────────────────────── */

export type TaskOp =
  | { kind: 'add'; id: string; text: string; dueDay?: string }
  | { kind: 'edit'; id: string; text: string }
  | { kind: 'check'; id: string }
  | { kind: 'uncheck'; id: string }
  | { kind: 'star'; id: string }
  | { kind: 'unstar'; id: string }
  | { kind: 'delete'; id: string }
  /** Set a follow-up date (calendar upgrade, 2026-11-27), or clear it with null. */
  | { kind: 'date'; id: string; dueDay: string | null };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KINDS = ['add', 'edit', 'check', 'uncheck', 'star', 'unstar', 'delete', 'date'] as const;

/** A real calendar day, strictly 'YYYY-MM-DD' (Feb 30 is refused). */
export function isDueDay(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** A task's text as saved: one line, spaces collapsed, 1 to TASK_MAX characters; else null. */
export function cleanTaskText(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const s = v.replace(/\s+/g, ' ').trim();
  return s && s.length <= TASK_MAX ? s : null;
}

/** A change the card sent, checked; null when it isn't one. */
export function parseTaskOp(v: unknown): TaskOp | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (!(KINDS as readonly unknown[]).includes(o.kind) || typeof o.id !== 'string' || !UUID.test(o.id)) return null;
  const id = o.id.toLowerCase();
  if (o.kind === 'add') {
    const text = cleanTaskText(o.text);
    if (!text) return null;
    if (o.dueDay === undefined) return { kind: 'add', id, text };
    return isDueDay(o.dueDay) ? { kind: 'add', id, text, dueDay: o.dueDay } : null;
  }
  if (o.kind === 'edit') {
    const text = cleanTaskText(o.text);
    return text ? { kind: 'edit', id, text } : null;
  }
  if (o.kind === 'date') {
    if (o.dueDay === null) return { kind: 'date', id, dueDay: null };
    return isDueDay(o.dueDay) ? { kind: 'date', id, dueDay: o.dueDay } : null;
  }
  return { kind: o.kind as Exclude<TaskOp['kind'], 'add' | 'edit' | 'date'>, id };
}

export type TaskResult =
  | { ok: true; tasks: LeadTask[]; before: LeadTask | null; after: LeadTask | null }
  | { ok: false; error: string };

/**
 * The list after one change. `before` and `after` are the task as it was and as it is (null when
 * it didn't exist or no longer does), for the activity line. A change that changes nothing (check
 * a done task, star the starred one) is ok with before === after's content: the caller writes no line.
 */
export function applyTaskOp(tasks: readonly LeadTask[] | undefined, op: TaskOp, now: number): TaskResult {
  const list = [...(tasks ?? [])];
  const at = list.findIndex((t) => t.id === op.id);
  if (op.kind === 'add') {
    if (at >= 0) return { ok: false, error: 'That task already exists.' };
    if (list.length >= TASKS_MAX) return { ok: false, error: `A lead keeps at most ${TASKS_MAX} tasks.` };
    const task: LeadTask = { id: op.id, text: op.text, createdAt: now, ...(op.dueDay ? { dueDay: op.dueDay } : {}) };
    return { ok: true, tasks: [...list, task], before: null, after: task };
  }
  if (at < 0) return { ok: false, error: 'That task is no longer on this lead.' };
  const before = list[at];
  if (op.kind === 'delete') return { ok: true, tasks: list.filter((t) => t.id !== op.id), before, after: null };
  let after: LeadTask = before;
  if (op.kind === 'edit') after = { ...before, text: op.text };
  if (op.kind === 'date') {
    const { dueDay: _due, ...rest } = before;
    after = op.dueDay ? { ...rest, dueDay: op.dueDay } : rest;
  }
  if (op.kind === 'check' && !before.doneAt) {
    // Checked off: done, and no longer starred. Nothing else is promoted onto the card.
    const { starred: _s, ...rest } = before;
    after = { ...rest, doneAt: now };
  }
  if (op.kind === 'uncheck' && before.doneAt) {
    // Reopened, unstarred: it doesn't take the card back.
    const { doneAt: _d, starred: _s, ...rest } = before;
    after = rest;
  }
  if (op.kind === 'star') {
    if (before.doneAt) return { ok: false, error: 'Only an open task can be starred.' };
    after = { ...before, starred: true };
  }
  if (op.kind === 'unstar') {
    const { starred: _s, ...rest } = before;
    after = rest;
  }
  const next = list.map((t, i) => {
    if (i === at) return after;
    // One star at a time: starring this one takes it off any other.
    if (op.kind === 'star' && t.starred) {
      const { starred: _s, ...rest } = t;
      return rest;
    }
    return t;
  });
  return { ok: true, tasks: next, before, after };
}
