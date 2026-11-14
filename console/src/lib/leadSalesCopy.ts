/**
 * Operator-visible words added by the lead sales tool's data side (2026-11-14).
 *
 * Approved word for word by Xander on 2026-11-14 (through the orchestrator session); don't reword
 * them without his sign-off. The scan errors are THE set: the lead card imports SCAN_ERROR_TEXT
 * from here and keeps no copy. Neutral wording: labels and statements, never addressing anyone.
 *
 * CLIENT-SAFE.
 */
import type { ScanErrorCode } from '@/lib/leadScan';

/** The scan route's refusals and failures, by code. */
export const SCAN_ERROR_TEXT: Record<ScanErrorCode, string> = {
  NO_PERMISSION: 'The owner’s permission to scan isn’t recorded.',
  NO_WEBSITE: 'No website on this lead.',
  BAD_URL: 'Not a public website address.',
  ROBOTS: 'The site’s robots.txt doesn’t allow a scan.',
  FETCH: 'The site couldn’t be read.',
  EXTRACT: 'The site’s details couldn’t be read.',
};

/** Activity-trail lines. */
export const SALES_ACTIVITY = {
  scanAllowed: 'Owner allowed the website scan',
  scanDisallowed: 'Website scan permission removed',
  scanned: (facts: number, photos: number) => `Website scanned: ${facts} ${facts === 1 ? 'fact' : 'facts'}, ${photos} ${photos === 1 ? 'photo' : 'photos'}`,
  photosRemoved: (n: number) => `${n} ${n === 1 ? 'photo' : 'photos'} removed`,
  reviewsUpdated: 'Reviews updated',
  tradesUpdated: 'Trades updated',
  townsUpdated: 'Towns served updated',
} as const;

/** Labels for the contact-style field diffs ("Website corrected: … → …"), same pattern as the card's. */
export const SALES_FIELD_LABEL = {
  websiteUrl: 'Website',
  mainTown: 'Main town',
} as const;
