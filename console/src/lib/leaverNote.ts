/**
 * What a client who cancelled takes with them, from the `exit` the portal records (Terms v9, 9.8).
 * A record from before v9 has no `exit`, and an ordinary leaver keeps their website: no note.
 */
export function leaverNote(exit: string | null | undefined): string | null {
  if (exit === 'trial') return 'No website or number: cancelled during the free trial';
  if (exit === 'refund') return 'No website or number: 30-day refund';
  return null;
}

/** The terms promise call data is deleted within 60 days of leaving, and the saved PDF is call data. */
export const CALLS_PDF_KEEP_DAYS = 60;

export function callsPdfOverdue(savedAt: string, now = Date.now()): boolean {
  return now - Date.parse(savedAt) > CALLS_PDF_KEEP_DAYS * 86_400_000;
}
