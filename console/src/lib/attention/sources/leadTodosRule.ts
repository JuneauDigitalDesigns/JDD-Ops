import type { QueuedLead } from '../../leadTypes';
import type { AttentionRow, AttentionSource } from '../types';

/**
 * Needs attention › Agency: leads whose to-dos are going stale (Xander, 2026-11-18; wording approved
 * word for word with the To do mockup).
 *
 * A lead with at least one open task whose To do tab hasn't been opened for 24 hours gets one amber
 * row. The clock runs from the last time the tab was opened (`todoOpenedAt`, stamped by PATCH
 * /api/leads `todoOpened`); a lead whose tab was never opened counts from its oldest open task.
 * Opening the tab restarts it, and a lead with no open tasks never shows. The row opens the lead on
 * its To do tab. A lead isn't a client, so the rows sit in the Agency group.
 *
 * Pure: no KV, no clock of its own, so the suite runs it. The source that reads the lead store is
 * ./leadTodos.ts.
 */

export const TODO_STALE_MS = 24 * 60 * 60 * 1000;

export const TODO_ATTENTION = {
  /** The source's name, shown as "Couldn’t check lead tasks" when the lead store can't be read. */
  source: 'lead tasks',
  area: 'leads',
  title: (n: number, business: string) => `${n} open task${n === 1 ? '' : 's'} for ${business}`,
  detail: (stale: string) => `To do not opened for ${stale}`,
  label: 'Open the To do tab',
} as const;

/** When this lead's clock started: the tab's last opening, else its oldest open task. Null: no open tasks. */
export function todoClockStart(lead: Pick<QueuedLead, 'tasks' | 'todoOpenedAt'>): number | null {
  const open = (lead.tasks ?? []).filter((t) => !t.doneAt);
  if (!open.length) return null;
  return lead.todoOpenedAt ?? Math.min(...open.map((t) => t.createdAt));
}

/** "26 hours" under two days, then "2 days". */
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
    if (start !== null && now - start >= TODO_STALE_MS) due.push({ lead, start });
  }
  // Longest waiting first.
  return due
    .sort((a, b) => a.start - b.start)
    .map(({ lead, start }) => ({
      id: `leads.todo:${lead.id}`,
      group: { kind: 'agency' },
      severity: 'amber',
      area: TODO_ATTENTION.area,
      title: TODO_ATTENTION.title((lead.tasks ?? []).filter((t) => !t.doneAt).length, lead.businessName),
      detail: TODO_ATTENTION.detail(staleFor(now - start)),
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
