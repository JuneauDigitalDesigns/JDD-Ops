/**
 * The Live Leads view this viewer chose last, Kanban or Grid (Xander, 2026-11-18): a per-viewer
 * convenience in localStorage, behind the URL's own `view` (lib/leadFilters.ts initialView).
 *
 * Its own module so the board keeps nothing else in the browser: when a board was last opened lives
 * in console KV (lib/boardOpened, test/home-badges-stamp.test.mjs). Storage can be blocked or
 * cleared; then there is simply no remembered view.
 */
import { VIEW_STORAGE_KEY, type BoardView } from '@/lib/leadFilters';

export function readStoredView(): string | null {
  try {
    return window.localStorage.getItem(VIEW_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function storeView(view: BoardView): void {
  try {
    window.localStorage.setItem(VIEW_STORAGE_KEY, view);
  } catch {
    /* storage blocked: the URL still holds the view */
  }
}
