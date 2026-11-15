/**
 * The home page's card badges: what each count means and every word it can show.
 *
 * Wording approved word for word by Xander (2026-11-15), strings H4 to H9. Client-safe and pure,
 * so the suite checks the exact text.
 *
 * A count is a number, or 'error' when it couldn't be read. A failed read shows a grey "?" rather
 * than no badge, because no badge reads as "nothing new".
 */
export type HomeBadgeKind = 'leads' | 'tickets' | 'calendar';
export type HomeCount = number | 'error';

export interface HomeCounts {
  leads: HomeCount;
  tickets: HomeCount;
  calendar: HomeCount;
}

export interface BadgeView {
  /** What the circle shows. */
  text: string;
  /** 'new' is filled coral; 'today' is outlined; 'error' is grey. */
  style: 'new' | 'today' | 'error';
  /** Hover text (H4, H5, H6, H8). */
  title: string;
  /** Appended to the card's accessible name (H7), e.g. ", 3 new". */
  srSuffix: string;
}

/** H9 */
export function badgeNumber(n: number): string {
  return n > 99 ? '99+' : String(n);
}

/** Null when the badge is hidden (a zero count). */
export function badgeView(kind: HomeBadgeKind, count: HomeCount | undefined): BadgeView | null {
  if (count === undefined) return null;
  if (count === 'error') {
    const title =
      kind === 'leads'
        ? 'Couldn’t check for new leads'
        : kind === 'tickets'
          ? 'Couldn’t check for new tickets'
          : 'Couldn’t check today’s meetings';
    return { text: '?', style: 'error', title, srSuffix: '' };
  }
  if (count <= 0) return null;
  if (kind === 'calendar') {
    return {
      text: badgeNumber(count),
      style: 'today',
      title: count === 1 ? '1 meeting today' : `${count} meetings today`,
      srSuffix: `, ${count} today`,
    };
  }
  return {
    text: badgeNumber(count),
    style: 'new',
    title: `${count} new since you last opened ${kind === 'leads' ? 'Leads' : 'Tickets'}`,
    srSuffix: `, ${count} new`,
  };
}

