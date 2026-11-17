/**
 * The words of the lead card, the sales tool's Site preview tab and the site preview (UI side).
 *
 * Approved word for word by Xander on 2026-11-14: mockup "Lead Card and Site Preview" v3.3
 * (claude.ai/artifact/VwDdH73aUBWGqSpzePSisb), strings S1 to S86. The S-number of each line is in
 * its comment. Don't reword any of them without his sign-off, and don't put copy in the components.
 *
 * Not here, on purpose:
 *   - the scan errors, activity lines and the "Website" / "Main town" labels: lib/leadSalesCopy.ts
 *     (Session lead-sales-data's approved set, imported, never copied);
 *   - the review form's labels and status lines: the intake's own (components/wizard/intake);
 *   - "Close on call", "Add to calendar", "Contact Info" and the other lines the card already had.
 *
 * Neutral wording: labels and statements, never addressing anyone. No dashes (no-dashes.test.mjs).
 *
 * CLIENT-SAFE.
 */
import type { PhotoRejectReason } from '@/lib/leadTypes';
import type { RestrictedState } from '@/lib/leadFacts';

/** The lead card. */
export const CARD = {
  copyPhone: 'Copy phone', // S4
  copied: 'Copied', // S4 (the icon's moment)
  copySignup: 'Copy signup link', // S5
  copyPricing: 'Copy pricing link', // S5
  copiedLink: 'Copied!', // S5
  tabs: { overview: 'Overview', business: 'Business', call: 'Call', activity: 'Activity' }, // S6 to S9
  onFile: 'On file for the preview', // S10
  tileTemplate: 'Template', // S11
  tileTowns: 'Towns', // S12
  tilePhotos: 'Photos', // S13
  tileReviews: 'Reviews', // S14
  addNew: '+ Add new', // S15
  tradeName: 'Trade name', // S16
  add: 'Add', // S17
  previewsAs: (template: string) => `Previews as ${template}, the first trade picked that has a template.`, // S18
  towns: 'Towns', // S20
  townPlaceholder: 'Town, ST', // S22
  starHint: 'The star marks the main town. Click another town’s star to make it the main one.', // S23
  services: 'Services', // S24
  fromScan: 'from the scan', // S25
  addedByYou: 'added by you', // S26
  addService: '+ Add service', // S27
  noServices: 'With no services on file, the preview uses the template’s.', // S28
  salesTool: 'Sales tool',
  resumeClose: 'Resume close wizard', // R1, pending Xander's word-for-word approval (2026-11-15)
} as const;

const STATE_NAME: Record<RestrictedState, string> = { ME: 'Maine', UT: 'Utah', CA: 'California' };

/** S33, S34: the banner when the business sits in a state we don't take clients in. */
export function restrictedBanner(state: RestrictedState, where: 'mainTown' | 'scan'): string {
  const tail = 'No clients in Maine, Utah or California for now.';
  return where === 'mainTown'
    ? `Main town is in ${STATE_NAME[state]}. ${tail}` // S33
    : `Scanned address is in ${STATE_NAME[state]}. ${tail}`; // S34
}

/** The sales tool's Site preview tab. */
export const TOOL = {
  tab: 'Site preview', // S35
  website: 'Their website', // S36
  optional: 'Optional',
  scan: 'Scan', // S37
  rescan: 'Rescan', // S37
  permission: 'The owner said we can scan their site.', // S38
  tickFirst: 'Tick the box to scan. We only scan with the owner’s OK.', // S39
  scanningButton: 'Scanning…', // S40
  scanning: (site: string) => `Scanning ${site}…`, // S40
  scannedTag: 'Scanned', // S42
  scannedLine: (when: string, facts: number, photos: number) => `${when} · ${facts} facts · ${photos} photos`, // S42
  noFacts: (site: string) => `Read ${site} but couldn’t pick out any facts.`, // S74
  removed: (n: number) => `Removed (${n})`, // S43
  restore: 'Restore', // S44
  remove: 'Remove',
  photos: 'Photos', // S46
  kept: (k: number) => `${k} kept`, // S47
  photosNote: 'The preview loads these straight from their site. Nothing is downloaded.', // S50
  leftOut: (n: number, parts: string) => `${n} more left out: ${parts}.`, // S51
  // S51 with none kept: "5 left out", not "0 kept · 5 more left out" (Xander, 2026-11-14).
  leftOutNoneKept: (n: number, parts: string) => `${n} left out: ${parts}.`,
  allDropped: (site: string) => `No photos kept: most of them wouldn’t load from ${site}.`, // S86
  reviews: 'Reviews',
  saved: (n: number) => `${n} saved`, // S52
  reviewsNote: 'Type or paste them. Nothing is collected from review sites.', // S53
  preview: 'Preview site', // S54, reworded by Xander on 2026-11-15
  using: 'Using:', // S55
  usingTemplate: (t: string) => `${t} template`, // S55
  // S55: facts, photos, reviews, towns, services; one of each is "1 review", not "1 reviews".
  count: (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`,
} as const;

/** The photo line: S51 beside kept photos; with none kept, "{n} left out" and no "0 kept" tag. */
export function photoLeftOutLine(kept: number, n: number, parts: string): string {
  return kept > 0 ? TOOL.leftOut(n, parts) : TOOL.leftOutNoneKept(n, parts);
}

/** S45: the fact field names, by scan field. */
export const FACT_LABEL: Record<string, string> = {
  name: 'Name',
  phone: 'Phone',
  email: 'Email',
  address: 'Address',
  mainTown: 'Main town',
  tagline: 'Tagline',
  license: 'License',
  established: 'Established',
  hours: 'Hours',
  services: 'Services',
  towns: 'Towns',
};

/** S48, S49, S76 to S85: why a photo was left out. `site-unreliable` replaces the line (S86). */
export const PHOTO_REASON: Record<Exclude<PhotoRejectReason, 'site-unreliable'>, string> = {
  'too-small': 'too small', // S48
  'logo-or-icon': 'a logo or icon', // S49
  'not-a-photo': 'a graphic, not a photo', // S76
  'too-large': 'file too large', // S77
  aspect: 'too wide or too tall', // S78
  transparent: 'see-through background', // S79
  blurry: 'blurry', // S80
  'wrong-type': 'not a photo file', // S81
  'fetch-failed': 'wouldn’t load', // S82
  unreadable: 'file damaged', // S83
  duplicate: 'a duplicate', // S84
  robots: 'the site asks not to copy it', // S85
};

/**
 * The review form: Intake › Reviews' own words (components/wizard/intake/ReviewsStep.tsx), in one
 * column (Q7: no Date). Repeated here, not reworded: that file is the intake session's, and
 * test/lead-sales-ui.test.mjs fails if a line here stops matching it.
 */
export const REVIEW_FORM = {
  source: 'Source',
  link: 'Review link',
  name: 'Name as shown',
  stars: 'Stars',
  text: 'Review text',
  service: 'Service',
  town: 'Town',
  optional: 'Optional',
  none: 'None',
  notRecorded: 'Not recorded',
  tick: 'Copied word for word from the review. Not edited, not combined.',
  saved: 'Saved as a review.',
  // Save review and its status line: approved word for word by Xander on 2026-11-15 (W1, W2), and
  // the intake's Reviews step uses the same words. They replaced the autosave line ("Draft, kept
  // here. Becomes a review once it has: …").
  save: 'Save review', // W1
  needs: (missing: string[]) => `To save, it needs: ${missing.join(', ')}.`, // W2
  newReview: 'New review', // also the hidden label of the form's "+" badge
  edit: 'Edit review',
  remove: 'Remove review',
  sourceLabel: { google: 'Google review', yelp: 'Yelp review', facebook: 'Facebook review', client: 'From the client', other: 'Other' },
} as const;

/**
 * The full-screen preview. S56 to S62 (the bar: Preview, Theirs, Template, Mark what’s real,
 * Computer, Phone, Close · Esc) and S67 (the "Sample site" line) were retired on 2026-11-15, when
 * Xander made the preview the site alone, filling the window.
 */
export const PREVIEW = {
  /** The floating X's hidden label (2026-11-15): the lead card's own X says the same. */
  closeLabel: 'Close',
  areas: 'Areas', // S63 (the approved nav label, AREAS_NAV_LABEL)
  areasWeServe: 'Areas we serve',
  askAbout: (service: string) => `Ask us about ${service}.`, // S64
  serviceIntro: (business: string, service: string, town: string, phone: string) =>
    town
      ? `${business} offers ${service} in ${town} and nearby towns. Call ${phone} to book.` // S66
      : `${business} offers ${service}. Call ${phone} to book.`, // S66, no town on file
  townIntro: (business: string, town: string, phone: string) => `${business} works in ${town}. Call ${phone} to book a visit.`, // S68
  /** NEW 2026-11-18, awaiting Xander's word-for-word approval: the note on a preview's service-in-town page. Consistent with W147 and W151. */
  spokeNote: 'Pages like this come with Search Growth: once Google has had the site for about 3 months, we propose one when people keep searching for a service in that town.',
} as const;

/**
 * The preview's own tab, /leads/live/{slug} (2026-11-18). Console only: the operator sees these,
 * never a client. NEW strings, listed in the PR.
 */
export const PREVIEW_TAB = {
  notFoundTitle: 'No lead at this address',
  notFoundBody: 'This preview link doesn’t match any lead. It may have been deleted, or its business name changed.',
  sharedTitle: (n: number) => `${n} leads share this name`,
  sharedBody: 'Pick the one you meant. Each has its own preview address.',
  back: 'Back to Live Leads',
} as const;
