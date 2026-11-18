/**
 * The words of the Leads chooser, the board (Live Leads) and Client Lead Cards.
 *
 * From the mockup "Leads Board v1" (claude.ai/artifact/87xYe6PJLfGAdFKBGXZEy7), strings L1 to L40.
 * All approved word for word by Xander on 2026-11-15 (v2 to v4, ending with the v4 renames L26 to
 * L29 and L31 to L33, and L34 to L40; L7, L8, L25 and L30 retired). The L-number of each line is in
 * its comment. Don't reword any of them without his sign-off, and don't put copy in the
 * components.
 *
 * Neutral wording: labels and statements, never addressing anyone. No dashes (no-dashes.test.mjs).
 *
 * CLIENT-SAFE.
 */
import type { LeadStage } from './leadTypes';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const BOARD = {
  stage: {
    new: 'New',
    contacted: 'Contacted', // L1
    scheduled: 'Scheduled', // L2
    client: 'New client', // L3
    lost: 'Lost',
  } satisfies Record<LeadStage, string>,
  moveTo: (stage: string) => `Move to ${stage}`, // L4
  openCloseWizard: 'Open the close wizard', // L5
  askClose: (business: string) => `Open the close wizard for ${business}?`, // L6
  openWizard: 'Open wizard', // L9
  cancel: 'Cancel', // L10
  closeStarted: (step: string) => `Close started · ${step}`, // L11
  waitingOnPayment: 'Waiting on payment', // L12
  openClient: 'Open client', // L13
  emptyNew: 'No new leads.', // L14
  emptyColumn: 'No leads here.', // L15
  emptyClient: 'Drop here to open the close wizard', // L16
  moveToSheet: 'Move to', // L17
  hereNow: 'Here now', // L18
  markLost: 'Mark lost', // L19
  signedUpOnTheirOwn: 'Signed up on their own', // L24
  clientNote: 'Moves to Client Lead Cards 24 hours after becoming a client.', // L26
  searchClientCards: 'Search client lead cards…', // L28
  becameClient: (date: string) => `Became a client ${date}`, // L29
  noClientCardsMatch: 'No client lead cards match.', // L31
  noClientCardsYet: 'No client lead cards yet.', // L32
  movedActivity: 'Moved to Client Lead Cards', // L33
  live: 'Live Leads', // L34
  // The small card's corner (Xander, 2026-11-18): his words for the website line, word for word.
  website: 'Website',
  noWebsite: 'No website',
  // The top contender star's hidden label (internal, 2026-11-18).
  topContender: 'Top contender',
  // The board's Site preview (2026-11-18): its button and its modal. NEW UI strings.
  sitePreview: 'Site preview',
  sitePreviewPick: 'Pick a lead',
  sitePreviewEmpty: 'Pick a lead on the left to scan its site, enter its reviews and choose its photos.',
  sitePreviewSearch: 'Find a lead',
  clientCards: 'Client Lead Cards', // L27, L35
  countLeads: (n: number) => plural(n, 'lead', 'leads'), // L36
  countClients: (n: number) => plural(n, 'client', 'clients'), // L37
  back: '← Leads', // L38, the close wizard's own words
  // Live Leads' Back button, under the heading (Xander, 2026-11-18). NEW UI string.
  backButton: 'Back',
  /** L39 for one, L40 for more. */
  moved: (names: string[]) =>
    names.length === 1 ? `${names[0]} moved to Client Lead Cards.` : `${names.length} clients moved to Client Lead Cards.`,
} as const;
