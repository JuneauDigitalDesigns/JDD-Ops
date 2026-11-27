/**
 * The words of a trade mockup's build wizard and the client board's Awaiting payment state.
 *
 * From the mockup "Site Build and Promote" (v3, https://claude.ai/artifact/DnNAb6KeV9NqFfJorQL2C8),
 * strings P1 to P25, approved word for word by Xander on 2026-11-27. The P-number of each line is
 * in its comment. Don't reword any of them without his sign-off, and don't put copy in the
 * components. Neutral wording, no dashes (no-dashes.test.mjs). P9 is client-facing (the close
 * wizard's Done screen); the rest are the operator's.
 *
 * CLIENT-SAFE.
 */
export const SITE_BUILD = {
  promote: 'Promote', // P1
  chip: (business: string) => `Site build · ${business}`, // P2
  copyLink: 'Copy link', // P3
  clearMockup: 'Clear mockup', // P4
  promoteShut: 'Opens once Onboard has saved an order.', // P5
  linkSent: (email: string, date: string) => `Payment link sent to ${email} on ${date}.`, // P6
  withoutWaiting: 'Without waiting', // P7
  withoutWaitingBody: (trade: string) =>
    `Promote unpaid creates the client now from this mockup, flagged Awaiting payment, and puts the ${trade} mockup back to its sample site. The rest of the close finishes on its own when the payment clears.`, // P7
  promoteUnpaid: 'Promote unpaid', // P8
  /** P9: the Done screen's fourth next step, for a promoted client only. Client-facing. */
  doneOnboardingPromoted: 'Tell us about your brand and services and add your photos. We use them to finish your site.',
  // P10. With nothing replaced by the order, its middle sentence is left out rather than reworded.
  promotedToast: (trade: string, fields: string) =>
    `Promoted from the ${trade} mockup.${fields ? ` Updated from the order: ${fields}.` : ''} The ${trade} mockup is back to its sample site.`,
  confirmUnpaidTitle: (business: string) => `Promote ${business} before payment?`, // P11
  confirmUnpaidBody: (trade: string, link: string) =>
    `The client is created now and flagged Awaiting payment. Nothing is provisioned until the payment clears. The ${trade} mockup goes back to its sample site, and ${link} shows the sample again.`, // P12
  clearTitle: (trade: string) => `Clear the ${trade} mockup?`, // P13
  clearBody: (business: string, link: string) =>
    `The site and draft built for ${business} are removed, and the sample site goes back on ${link}.`, // P14
  ok: 'OK', // P15
  awaitingPayment: 'Awaiting payment', // P16
  awaitingPaymentFilter: (n: number) => `Awaiting payment · ${n}`, // P17
  promotedFromLine: (trade: string, date: string, sent: string) => `Promoted from the ${trade} mockup ${date} · payment link sent ${sent}`, // P18
  paymentCancelled: 'Payment cancelled', // P19
  cancelledLine: (date: string) => `The order was cancelled ${date} before payment.`, // P20
  expiredLine: (date: string) => `The order expired ${date} before payment.`, // P20
  remove: 'Remove', // P21
  onboardAfterPayment: 'Opens once the payment clears.', // P22
  removeTitle: (business: string) => `Remove ${business}?`, // P23
  removeBody:
    "Its order was cancelled before payment. The client folder, site and draft are deleted, and can't be brought back. The lead stays on the board.", // P24
  liveLink: 'Live link', // P25
  lead: 'Lead', // P25
  openLead: 'Open lead', // P25
  started: (date: string) => `Started ${date}`, // P25
  // A mockup's Onboard at rest asks which lead the close is for (MockupLeadPick). PENDING APPROVAL
  // (sent to the orchestrator 2026-11-27): the field is labelled with P25's "Lead".
  searchLeads: 'Search leads',
  noLeadMatch: 'No open lead matches.',
  heldUnreadable: 'The lead this site build holds could not be read.',
} as const;

/** "business name, phone": the toast's {fields} for the paths the order replaced (P10). */
export const PROMOTED_FIELD_WORDS: Record<string, string> = {
  'brand.name': 'business name',
  'brand.address': 'address',
  'brand.phone': 'phone',
  'brand.email': 'email',
};

export function promotedFieldWords(paths: string[]): string {
  const words = [...new Set(paths.map((p) => PROMOTED_FIELD_WORDS[p]).filter(Boolean))];
  return words.join(', ');
}
