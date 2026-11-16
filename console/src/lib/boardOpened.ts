/**
 * When a board was last opened: the one rule behind every "new since you last opened" in the console.
 *
 * Front-to-back test, run 2 (2026-11-15): the stamp used to live in each browser's localStorage,
 * written when you LEFT a board. A window that had never left a board had no stamp, so its home
 * badges stayed hidden however many leads arrived, and two windows disagreed. Now (Xander):
 *   - one stamp per board, kept once in console KV, so every window agrees;
 *   - read when the board opens and saved straight away, in one step (see markBoardOpened);
 *   - with no stamp yet (a first-ever visit), "new" means the last 7 days.
 * The home badges (Leads, Clients) and the boards' own "new" card marks all read it.
 *
 * Client-safe: the names and the pure rule. The KV half is boardOpenedStore.ts.
 */
export const BOARDS = ['leads', 'tickets', 'clients'] as const;
export type Board = (typeof BOARDS)[number];

export function isBoard(v: unknown): v is Board {
  return typeof v === 'string' && (BOARDS as readonly string[]).includes(v);
}

/** With no stamp yet, "new" covers this far back. */
export const FIRST_VISIT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

/** The time "new" counts from: the last opening, or the last 7 days on a first-ever visit. */
export function newSince(lastOpenedAt: number | null, now: number = Date.now()): number {
  return lastOpenedAt !== null && Number.isFinite(lastOpenedAt) && lastOpenedAt > 0
    ? lastOpenedAt
    : now - FIRST_VISIT_WINDOW_MS;
}

/** What a board's open call returns: the time to mark "new" from, or null if KV couldn't be read. */
export interface BoardOpened {
  since: number | null;
  error?: string;
}
