/**
 * lib/exit/pdf-copy.js — every word in the call log and inquiries PDF a departing client receives
 * (Terms of Service v6.0 §9.3, Q6).
 *
 * Approved by Xander on 2026-12-23, word for word. Don't reword it without his sign-off.
 * Use "inquiry", never "enquiry".
 */

export const PDF_COPY_STATUS = 'approved';

export const PDF_COPY = {
  title: (businessName) => `${businessName}: call log and web inquiries`,
  /** A client who never had a receptionist has no calls, so theirs must not mention any. */
  titleNoCalls: (businessName) => `${businessName}: web inquiries`,
  generated: (when, tzName) => `Prepared ${when}. Times are ${tzName}.`,
  intro:
    'Every call your receptionist recorded and every inquiry sent through your website’s contact form, oldest first. Call recordings are not included.',
  introNoCalls: 'Every inquiry sent through your website’s contact form, oldest first.',
  siteHeading: (label) => `Site: ${label}`,
  callsHeading: (n) => `Calls (${n})`,
  leadsHeading: (n) => `Web inquiries (${n})`,
  noCalls: 'No calls were recorded.',
  noLeads: 'No inquiries were sent through the contact form.',
  call: {
    callerNumber: 'Caller number',
    callbackNumber: 'Callback number',
    length: 'Length',
    callType: 'Call type',
    priority: 'Priority',
    outcome: 'Outcome',
    summary: 'Summary',
    unnamed: 'Caller',
  },
  lead: {
    phone: 'Phone',
    email: 'Email',
    message: 'Message',
    unnamed: 'Inquiry',
  },
  /** Retell's lowercase select values, as the owner should read them. */
  callTypes: { inbound: 'Incoming', outbound: 'Callback' },
  priorities: { emergency: 'Emergency', callback: 'Standard' },
  page: (n, total) => `Page ${n} of ${total}`,
};
