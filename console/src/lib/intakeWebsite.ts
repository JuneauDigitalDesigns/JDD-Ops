/**
 * The client's existing website on the build intake's "Their words" step (Xander, 2026-11-18).
 *
 * That step is the only place the intake collects a client's current website (the copy brief's
 * `websiteUrl`, which the Scan button reads). Two sources can know it:
 *   - the intake itself, once anyone types it or a lead carried it in;
 *   - the lead card the client came from (`QueuedLead.websiteUrl`, joined by `convertedSlug`).
 *
 * The rules, decided here so the step, the route and the tests share them:
 *   - The intake's own value always wins. A lead never overwrites it.
 *   - An empty intake is prefilled from the lead card, and labelled as coming from it.
 *   - When both hold a website and they differ, the intake keeps its own and the step names the lead
 *     card's, with a button to use it instead. That is the operator's choice, never automatic.
 *   - A website typed here goes back to the lead card only when the card has none, so nothing on the
 *     card is overwritten either (writeBackWebsite).
 *
 * The website never becomes the new site's address: leadSitePatch (lib/leadFacts.ts) deliberately
 * carries no website into site.ts, and neither does this. It feeds the scan and the copy only.
 *
 * CLIENT-SAFE and pure.
 */

/** The lead fields the step needs. */
export interface ClientLead {
  id: string;
  businessName?: string;
  websiteUrl?: string | null;
  convertedSlug?: string;
  becameClientAt?: number;
}

/**
 * The lead this client came from: the one the close wizard converted into `slug`. When several
 * claim it (a re-run after a slug was reused), the most recent conversion.
 */
export function leadForClient<T extends ClientLead>(leads: T[], slug: string): T | null {
  const mine = leads.filter((l) => l.convertedSlug === slug);
  if (!mine.length) return null;
  return mine.reduce((a, b) => ((b.becameClientAt ?? 0) > (a.becameClientAt ?? 0) ? b : a));
}

const trimmed = (v: string | null | undefined) => (typeof v === 'string' ? v.trim() : '');

/** One website, however it was typed: scheme, `www.`, case and a trailing slash don't count. */
export function websiteKey(v: string | null | undefined): string {
  const raw = trimmed(v);
  if (!raw) return '';
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const path = u.pathname.replace(/\/+$/, '');
    return `${u.hostname.toLowerCase().replace(/^www\./, '')}${path}${u.search}`;
  } catch {
    return raw.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
  }
}

export const sameWebsite = (a: string | null | undefined, b: string | null | undefined) =>
  Boolean(websiteKey(a)) && websiteKey(a) === websiteKey(b);

export interface WebsitePlan {
  /** Put this into the intake's empty website field now, or null to leave the field alone. */
  prefill: string | null;
  /** Where the field's value comes from, for its label. */
  source: 'lead' | 'intake' | null;
  /** The lead card's website when it differs from the one the intake keeps. */
  leadDiffers: string | null;
}

/** What the step does with the website when it opens. Never overwrites the intake's own value. */
export function planWebsite(intakeUrl: string | null | undefined, lead: ClientLead | null): WebsitePlan {
  const own = trimmed(intakeUrl);
  const fromLead = trimmed(lead?.websiteUrl);
  if (!own && fromLead) return { prefill: fromLead, source: 'lead', leadDiffers: null };
  if (own && fromLead && sameWebsite(own, fromLead)) return { prefill: null, source: 'lead', leadDiffers: null };
  if (own && fromLead) return { prefill: null, source: 'intake', leadDiffers: fromLead };
  return { prefill: null, source: own ? 'intake' : null, leadDiffers: null };
}

/** Should a website typed on the step be saved to the lead card? Only into an empty card field. */
export function writeBackWebsite(lead: ClientLead | null, typed: string | null | undefined): boolean {
  return Boolean(lead) && !trimmed(lead?.websiteUrl) && Boolean(trimmed(typed));
}

/** NEW UI strings (2026-11-18). */
export const WEBSITE_TEXT = {
  fieldLabel: 'Their website',
  fromLead: 'From the lead card',
  noneAnywhere: 'No website on the lead card. Type it here and it is saved to the lead card too.',
  noneNoLead: 'Type their website here. Scan reads it.',
  leadDiffers: (url: string) => `The lead card has a different website: ${url}`,
  useLeads: 'Use the lead card’s',
  savedToLead: 'Saved to the lead card.',
  leadKept: 'The lead card already has a website, so it was left as it is.',
  saveFailed: 'Couldn’t save it to the lead card.',
} as const;
