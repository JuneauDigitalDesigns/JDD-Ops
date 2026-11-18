import type { QueuedLead } from '../../leadTypes';
import type { AttentionRow, AttentionSource } from '../types';

/**
 * Needs attention › Agency: leads with open tasks (Xander, 2026-11-18; wording approved word for word
 * with the To do mockup).
 *
 * Every lead with at least one open task gets one amber row, at once (Xander, 2026-11-18: no more
 * waiting 24 hours). A lead with no open tasks never shows. The clock runs from the last time the
 * To do tab was opened (`todoOpenedAt`, stamped by PATCH /api/leads `todoOpened`), or from the
 * oldest open task for a tab never opened; it says how long it has been ("To do not opened for 26
 * hours", or "To do opened in the last hour") and puts the longest unopened first. Opening the tab
 * restarts it, which changes only the detail and the order. Amber for all: the shared severities have
 * no neutral level, and red means broken (../types.ts stays as it is). The row opens the lead on its
 * To do tab. A lead isn't a client, so the rows sit in the Agency group.
 *
 * Pure: no KV, no clock of its own, so the suite runs it. The source that reads the lead store is
 * ./leadTodos.ts.
 */

export const TODO_ATTENTION = {
  /** The source's name, shown as "Couldn’t check lead tasks" when the lead store can't be read. */
  source: 'lead tasks',
  area: 'leads',
  title: (n: number, business: string) => `${n} open task${n === 1 ? '' : 's'} for ${business}`,
  detail: (stale: string) => `To do not opened for ${stale}`,
  /** NEW UI string (2026-11-18): the detail under an hour. */
  recent: 'To do opened in the last hour',
  label: 'Open the To do tab',
} as const;

/** When this lead's clock started: the tab's last opening, else its oldest open task. Null: no open tasks. */
export function todoClockStart(lead: Pick<QueuedLead, 'tasks' | 'todoOpenedAt'>): number | null {
  const open = (lead.tasks ?? []).filter((t) => !t.doneAt);
  if (!open.length) return null;
  return lead.todoOpenedAt ?? Math.min(...open.map((t) => t.createdAt));
}

const HOUR_MS = 3_600_000;

/** The row's detail: "To do opened in the last hour" under an hour, then "… not opened for 26 hours", then "2 days". */
export function todoDetail(ms: number): string {
  return ms < HOUR_MS ? TODO_ATTENTION.recent : TODO_ATTENTION.detail(staleFor(ms));
}

/** "26 hours" under two days, then "2 days"; from one hour up. */
export function staleFor(ms: number): string {
  const h = Math.floor(ms / 3_600_000);
  if (h < 48) return `${h} hour${h === 1 ? '' : 's'}`;
  const d = Math.floor(h / 24);
  return `${d} days`;
}

export function leadTodoRows(leads: readonly QueuedLead[], now: number): AttentionRow[] {
  const due: { lead: QueuedLead; start: number }[] = [];
  for (const lead of leads) {
    const start = todoClockStart(lead);
    if (start !== null) due.push({ lead, start });
  }
  // Longest unopened first.
  return due
    .sort((a, b) => a.start - b.start)
    .map(({ lead, start }) => ({
      id: `leads.todo:${lead.id}`,
      group: { kind: 'agency' },
      severity: 'amber',
      area: TODO_ATTENTION.area,
      title: TODO_ATTENTION.title((lead.tasks ?? []).filter((t) => !t.doneAt).length, lead.businessName),
      detail: todoDetail(now - start),
      href: `/leads/live?open=${encodeURIComponent(lead.id)}&tab=todo`,
    }));
}

/**
 * What a row's link says on hover, for the home page (BriefingStrip). Keyed on the row id, because
 * the row shape (../types.ts) is shared text and carries no label of its own.
 */
export const todoRowLinkLabel = (rowId: string): string | undefined =>
  rowId.startsWith('leads.todo:') ? TODO_ATTENTION.label : undefined;

/** The source, given how to read every lead. Throws when the store can't be read (run.ts). */
export function makeLeadTodos(readLeads: () => Promise<QueuedLead[]>, now: () => number = Date.now): AttentionSource {
  return {
    name: TODO_ATTENTION.source,
    async read() {
      return leadTodoRows(await readLeads(), now());
    },
  };
}
