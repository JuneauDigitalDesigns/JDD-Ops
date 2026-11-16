/**
 * The home page's card badges: what each count means and every word it can show.
 *
 * Wording approved word for word by Xander: H4 to H9 (2026-11-15); the Tickets hover and suffix
 * "{n} open, not started" (front-to-back test, 2026-11-15); the Clients badge, H13 and H14
 * (2026-11-16). Client-safe and pure, so the suite checks the exact text.
 *
 * A count is a number, or 'error' when it couldn't be read. A failed read shows a grey "?" rather
 * than no badge, because no badge reads as "nothing new".
 */
export type HomeBadgeKind = 'clients' | 'leads' | 'tickets' | 'calendar';
export type HomeCount = number | 'error';

export interface HomeCounts {
  clients: HomeCount;
  leads: HomeCount;
  tickets: HomeCount;
  calendar: HomeCount;
}

export interface BadgeView {
  /** What the circle shows. */
  text: string;
  /** 'new' is filled coral; 'today' is outlined; 'error' is grey. */
  style: 'new' | 'today' | 'error';
  /** Hover text (H4, H5, H6, H8, H13, H14, and the Tickets one). */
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
      kind === 'clients'
        ? 'Couldn’t check for new signups'
        : kind === 'leads'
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
  if (kind === 'tickets') {
    // State, not arrival: every ticket open and not started. Opening the board doesn't clear it.
    return {
      text: badgeNumber(count),
      style: 'new',
      title: `${count} open, not started`,
      srSuffix: `, ${count} open, not started`,
    };
  }
  if (kind === 'clients') {
    // H13: self-serve signups since the Clients board was last opened.
    return {
      text: badgeNumber(count),
      style: 'new',
      title:
        count === 1
          ? '1 new signup from the agency site since you last opened Clients'
          : `${count} new signups from the agency site since you last opened Clients`,
      srSuffix: `, ${count} new`,
    };
  }
  return {
    text: badgeNumber(count),
    style: 'new',
    title: `${count} new since you last opened Leads`,
    srSuffix: `, ${count} new`,
  };
}

