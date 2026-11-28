/**
 * The blanks a cold email can fill, from what a lead card collects. Client-safe and pure.
 *
 * Every value is read through leadFacts(), which already merges what was typed with what the scan
 * found and drops anything dismissed, so a blank never shows a fact the operator removed. A field
 * the lead has no value for is null, never a guess: the send is refused until it's typed in.
 */
import { formatPhoneDisplay, PLAN_LABELS } from '@jdd/schema';
import { establishedYear, leadFacts, NEW_LEAD_NAME } from '@/lib/leadFacts';
import { chipsFor, verticalLabel } from '@/lib/leadTrades';
import type { QueuedLead } from '@/lib/leadTypes';

export type FieldGroup = 'Contact' | 'Business' | 'Location' | 'Online' | 'Written per lead' | 'Site build';
export const FIELD_GROUPS: FieldGroup[] = ['Contact', 'Business', 'Location', 'Online', 'Written per lead', 'Site build'];

/** What the server adds that the lead record doesn't hold. */
export interface FieldExtras {
  /** The live address of the mockup building this lead's site, when there is one. */
  mockupLink?: string | null;
  now?: number;
}

export interface FieldDef {
  key: string;
  label: string;
  group: FieldGroup;
  /** Typed per lead on the Business tab, and offered as a box at send time when empty. */
  writeIn?: boolean;
  get: (lead: QueuedLead, extras: FieldExtras) => string | null;
}

const clean = (s: unknown): string => (typeof s === 'string' ? s.replace(/\s+/g, ' ').trim() : '');
const orNull = (s: string): string | null => (s ? s : null);

/** "A", "A and B", "A, B and C". */
export function joinList(items: string[]): string {
  const xs = items.map(clean).filter(Boolean);
  if (xs.length <= 1) return xs[0] ?? '';
  return `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;
}

function contactName(lead: QueuedLead): string {
  const n = clean(lead.name);
  return n && n.toLowerCase() !== NEW_LEAD_NAME.toLowerCase() ? n : '';
}

function tradeLabels(lead: QueuedLead): string[] {
  return chipsFor(lead).map((c) => (c.kind === 'vertical' ? verticalLabel(c.id) : c.label)).map(clean).filter(Boolean);
}

/** The site's address without the scheme, "www." or a trailing slash. */
export function websiteDomain(url: string | undefined): string {
  const u = clean(url);
  if (!u) return '';
  try {
    const parsed = new URL(u);
    const path = parsed.pathname.replace(/\/+$/, '');
    return `${parsed.hostname.replace(/^www\./i, '')}${path}`;
  } catch {
    return u.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/+$/, '');
  }
}

const social = (platform: string) => (lead: QueuedLead) =>
  orNull(clean((lead.socialPages ?? []).find((p) => p.platform === platform)?.url));

export const FIELDS: FieldDef[] = [
  { key: 'firstName', label: 'First name', group: 'Contact', get: (l) => orNull(contactName(l).split(' ')[0] ?? '') },
  { key: 'contactName', label: 'Full name', group: 'Contact', get: (l) => orNull(contactName(l)) },
  { key: 'phone', label: 'Phone', group: 'Contact', get: (l) => orNull(clean(l.phone) ? formatPhoneDisplay(l.phone) : '') },

  { key: 'businessName', label: 'Business name', group: 'Business', get: (l) => orNull(leadFacts(l).facts.name?.value ?? '') },
  { key: 'trade', label: 'Trade', group: 'Business', get: (l) => orNull(tradeLabels(l)[0] ?? '') },
  { key: 'trades', label: 'All trades', group: 'Business', get: (l) => orNull(joinList(tradeLabels(l))) },
  { key: 'services', label: 'Services', group: 'Business', get: (l) => orNull(joinList(leadFacts(l).services.map((s) => s.value))) },
  { key: 'topService', label: 'Top service', group: 'Business', get: (l) => orNull(leadFacts(l).services[0]?.value ?? '') },
  { key: 'tagline', label: 'Tagline', group: 'Business', get: (l) => orNull(leadFacts(l).facts.tagline?.value ?? '') },
  { key: 'license', label: 'License', group: 'Business', get: (l) => orNull(leadFacts(l).facts.license?.value ?? '') },
  { key: 'established', label: 'Year established', group: 'Business', get: (l) => orNull(establishedYear(leadFacts(l).facts.established?.value ?? '')) },
  {
    key: 'yearsInBusiness', label: 'Years in business', group: 'Business',
    get: (l, x) => {
      const y = Number(establishedYear(leadFacts(l).facts.established?.value ?? ''));
      const now = new Date(x.now ?? Date.now()).getFullYear();
      return y && now - y > 0 ? String(now - y) : null;
    },
  },
  { key: 'hours', label: 'Hours', group: 'Business', get: (l) => orNull(leadFacts(l).facts.hours?.value ?? '') },
  { key: 'planInterest', label: 'Plan interest', group: 'Business', get: (l) => (l.planInterest ? PLAN_LABELS[l.planInterest]?.name ?? null : null) },

  { key: 'mainTown', label: 'Main town', group: 'Location', get: (l) => orNull(leadFacts(l).facts.mainTown?.value ?? '') },
  { key: 'serviceTowns', label: 'Service towns', group: 'Location', get: (l) => orNull(joinList(leadFacts(l).serviceTowns.map((t) => t.value))) },
  { key: 'address', label: 'Address', group: 'Location', get: (l) => orNull(leadFacts(l).facts.address?.value ?? '') },

  { key: 'websiteUrl', label: 'Website link', group: 'Online', get: (l) => orNull(clean(l.websiteUrl)) },
  { key: 'websiteDomain', label: 'Website', group: 'Online', get: (l) => orNull(websiteDomain(l.websiteUrl)) },
  { key: 'facebookUrl', label: 'Facebook', group: 'Online', get: social('facebook') },
  { key: 'instagramUrl', label: 'Instagram', group: 'Online', get: social('instagram') },
  // Typed on the card only. Never worked out from the reviews (the cold-call script's rule).
  { key: 'googleRating', label: 'Google rating', group: 'Online', get: (l) => (typeof l.googleRating === 'number' ? l.googleRating.toFixed(1) : null) },
  { key: 'googleReviewCount', label: 'Google review count', group: 'Online', get: (l) => (typeof l.googleReviewCount === 'number' ? String(l.googleReviewCount) : null) },

  { key: 'websiteObservations', label: 'Website observations', group: 'Written per lead', writeIn: true, get: (l) => orNull(clean(l.websiteObservations)) },
  { key: 'personalNote', label: 'Something personal (P.S.)', group: 'Written per lead', writeIn: true, get: (l) => orNull(clean(l.personalNote)) },

  { key: 'mockupLink', label: 'Mockup link', group: 'Site build', get: (_l, x) => orNull(clean(x.mockupLink ?? '')) },
];

export const FIELD_KEYS = new Set(FIELDS.map((f) => f.key));
export const fieldByKey = (key: string): FieldDef | undefined => FIELDS.find((f) => f.key === key);

/** Every blank's value for this lead: a string, or null when the lead has nothing for it. */
export function leadValues(lead: QueuedLead, extras: FieldExtras = {}): Record<string, string | null> {
  const out: Record<string, string | null> = {};
  for (const f of FIELDS) out[f.key] = f.get(lead, extras);
  return out;
}
