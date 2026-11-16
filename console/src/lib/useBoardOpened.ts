'use client';

import { useEffect, useRef, useState } from 'react';
import type { Board, BoardOpened } from './boardOpened';

/**
 * The time a board marks "new" from, for this visit (see boardOpened.ts).
 *
 * `mark` is the board itself: it records the opening and gets back the one before it. `read` is a
 * view that shows the count without clearing it (the Leads chooser).
 *
 * Asked once per mount and then frozen: re-reading while the board is open would clear a card's
 * "new" mark the moment it rendered. The ref guard also keeps React's StrictMode double mount in
 * dev from recording two openings, the second of which would mark nothing new.
 *
 * Null until it answers, and if KV can't be read: the board then marks nothing, never everything.
 */
export function useBoardOpened(board: Board, mode: 'mark' | 'read'): number | null {
  const [since, setSince] = useState<number | null>(null);
  const asked = useRef(false);

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    fetch(`/api/boards/${board}/opened`, { method: mode === 'mark' ? 'POST' : 'GET', cache: 'no-store' })
      .then((r) => r.json() as Promise<BoardOpened>)
      .then((b) => setSince(typeof b.since === 'number' ? b.since : null))
      .catch(() => setSince(null));
  }, [board, mode]);

  return since;
}
