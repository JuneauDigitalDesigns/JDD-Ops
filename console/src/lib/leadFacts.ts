/**
 * What a lead's card and permitted scan really say about the business (sales tool, 2026-11-14).
 *
 * One definition, two readers:
 *   - the lead card's instant preview builds its REAL layer from `leadFacts`, so the preview shows
 *     exactly what would carry over; its placeholders are the preview's own and never stored;
 *   - conversion seeds the client's site.ts from `leadSitePatch` (lib/leadCarryover.ts).
 *
 * Which value wins, per fact:
 *   - name, phone, email, main town and towns: the card (what the operator typed outranks the
 *     scan, Xander 2026-11-15), else the scan;
 *   - services: the card's typed ones, then scanned ones not already typed;
 *   - address, tagline, licence, year and hours: the scan only (the card has no field).
 *
 * A scanned item the operator removed (`lead.scanDismissed`, by the `key` each fact here carries:
 * `fact:<field>`, `service:<value>`, `town:<value>`) is left out, and so never carries over. Only
 * the scanned value is hidden: a value typed on the card stays.
 *
 * Never a placeholder. A value that is a preset's sample (any vertical's name, phone, email,
 * address, tagline or licence, the "New lead" a hand-made card is born with, a sample town list, a
 * sample review quote) is dropped here, whoever put it on the lead. So nothing the preview fills in
 * can come back as a fact, even if it were saved to the lead by mistake.
 *
 * CLIENT-SAFE: no Node imports, so the lead card can import it.
 */
import { formatPhoneDisplay, phoneHref, toE164, type SiteContent } from '@jdd/schema';
import { isSampleIdentity, isSampleList } from '@/lib/presetIdentity';
import { isSampleReview } from '@/lib/sampleReviews';
import { draftMissing, draftToReview, type ReviewDraft } from '@/lib/review-draft';
import type { LeadPhoto, LeadReview, LeadScanField, QueuedLead } from '@/lib/leadTypes';
import { colorPresetById } from '@/data/palette-presets';

export interface ResolvedFact {
  /** Stable across rescans: `fact:<field>`, `service:<value>` or `town:<value>`. */
  key: string;
  value: string;
  /** 'card': typed on the lead card; 'scan': read on the business's site, at `sourceUrl`. */
  from: 'card' | 'scan';
  sourceUrl?: string;
}

export interface LeadFactsView {
  facts: Partial<Record<LeadScanField, ResolvedFact>>;
  /** Towns served other than the main town, deduped, in order. */
  serviceTowns: ResolvedFact[];
  services: ResolvedFact[];
  photos: LeadPhoto[];
  /** Every typed review that is not a sample quote, ticked or not. */
  reviews: LeadReview[];
}

/** The name a hand-made card is born with (app/api/leads POST). A placeholder, not a name. */
export const NEW_LEAD_NAME = 'New lead';

const clean = (v: unknown): string => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '');
const lower = (s: string) => s.toLowerCase();

/** The SiteContent path a fact is judged against for samples. */
const SAMPLE_PATH: Partial<Record<LeadScanField, string>> = {
  name: 'brand.name',
  phone: 'brand.phone',
  email: 'brand.email',
  address: 'brand.address',
  tagline: 'brand.tagline',
  license: 'brand.license',
};

function real(field: LeadScanField, value: string): boolean {
  if (!value) return false;
  if (field === 'name' && lower(value) === lower(NEW_LEAD_NAME)) return false;
  const path = SAMPLE_PATH[field];
  return !(path && isSampleIdentity(path, value));
}

/** The key a fact, service or town is dismissed by. Values compare case-insensitively. */
export function factKey(kind: 'fact' | 'service' | 'town', value: string): string {
  return kind === 'fact' ? `fact:${value}` : `${kind}:${clean(value)}`;
}

function dismissedSet(lead: QueuedLead): Set<string> {
  return new Set((lead.scanDismissed ?? []).filter((k) => typeof k === 'string').map((k) => lower(k.trim())));
}

function pick(field: LeadScanField, card: string | undefined, lead: QueuedLead, dismissed: Set<string>): ResolvedFact | undefined {
  const key = factKey('fact', field);
  const c = clean(card);
  const scanned = dismissed.has(lower(key)) ? undefined : lead.scan?.facts?.[field];
  const s = clean(scanned?.value);
  const fromCard: ResolvedFact | undefined = real(field, c) ? { key, value: c, from: 'card' } : undefined;
  const fromScan: ResolvedFact | undefined =
    real(field, s) && scanned?.sourceUrl ? { key, value: s, from: 'scan', sourceUrl: scanned.sourceUrl } : undefined;
  // What the operator typed outranks what the scan read, for every fact both have (Xander,
  // 2026-11-15). Phone and email used to put the scan first.
  return fromCard ?? fromScan;
}

function dedupe(list: ResolvedFact[], except: string[] = []): ResolvedFact[] {
  const seen = new Set(except.map(lower));
  const out: ResolvedFact[] = [];
  for (const f of list) {
    const k = lower(f.value);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(f);
  }
  return out;
}

export function leadFacts(lead: QueuedLead): LeadFactsView {
  const facts: Partial<Record<LeadScanField, ResolvedFact>> = {};
  const set = (k: LeadScanField, f: ResolvedFact | undefined) => { if (f) facts[k] = f; };
  const dismissed = dismissedSet(lead);
  const kept = (f: ResolvedFact) => f.from === 'card' || !dismissed.has(lower(f.key));

  set('name', pick('name', lead.businessName, lead, dismissed));
  set('phone', pick('phone', lead.phone, lead, dismissed));
  set('email', pick('email', lead.email ?? undefined, lead, dismissed));
  set('mainTown', pick('mainTown', lead.mainTown, lead, dismissed));
  for (const k of ['address', 'tagline', 'license', 'established', 'hours'] as const) set(k, pick(k, undefined, lead, dismissed));

  // Towns: the card's list when it has one, else the scan's. Judged whole against the sample lists.
  const town = (value: string, rest: Omit<ResolvedFact, 'key' | 'value'>): ResolvedFact => ({ key: factKey('town', value), value, ...rest });
  const cardTowns = (lead.serviceTowns ?? []).map(clean).filter(Boolean).map((value) => town(value, { from: 'card' }));
  const scanTowns = (lead.scan?.serviceTowns ?? [])
    .filter((t) => clean(t?.value) && t.sourceUrl)
    .map((t) => town(clean(t.value), { from: 'scan', sourceUrl: t.sourceUrl }))
    .filter(kept);
  const main = facts.mainTown?.value;
  let serviceTowns = dedupe(cardTowns.length ? cardTowns : scanTowns, main ? [main] : []);
  if (isSampleList('extensions.serviceArea', [...(main ? [main] : []), ...serviceTowns.map((t) => t.value)])) {
    serviceTowns = [];
    delete facts.mainTown;
  }

  const service = (value: string, rest: Omit<ResolvedFact, 'key' | 'value'>): ResolvedFact => ({ key: factKey('service', value), value, ...rest });
  const services = dedupe([
    ...(lead.services ?? []).map(clean).filter(Boolean).map((value) => service(value, { from: 'card' })),
    ...(lead.scan?.services ?? [])
      .filter((s) => clean(s?.value) && s.sourceUrl)
      .map((s) => service(clean(s.value), { from: 'scan', sourceUrl: s.sourceUrl }))
      .filter(kept),
  ]);

  const photos = (lead.photos ?? []).filter((p) => p && /^https?:\/\//i.test(p.url ?? ''));
  const reviews = (lead.reviews ?? []).filter((r) => r && clean(r.q) && !isSampleReview(r.q));

  return { facts, serviceTowns, services, photos, reviews };
}

/** The four-digit year in a scanned "established" value ("Since 1998", "Est. 2004"), or ''. */
export function establishedYear(raw: string): string {
  const m = /\b(1[89]\d\d|20\d\d)\b/.exec(raw);
  return m ? m[1] : '';
}

/** A typed review as the intake's draft, so carryover applies the intake's own completeness rule. */
function asDraft(r: LeadReview): ReviewDraft {
  return {
    source: r.source ?? '',
    sourceUrl: r.sourceUrl ?? '',
    a: r.a ?? '',
    // 0 is "no rating" and carries as 0: a review without a rating never gains five stars.
    stars: Number.isInteger(r.stars) && r.stars >= 0 && r.stars <= 5 ? r.stars : 0,
    date: r.date ?? '',
    q: r.q ?? '',
    // The service as the card saved it (its name). applyLeadPatch matches it to one of the
    // client's own services and stores that service's slug, or leaves it empty.
    service: clean(r.service),
    town: r.town ?? '',
    company: '',
    verbatim: r.verbatim === true,
    index: null,
  };
}

/** True when a typed review would be a review on the intake: text, name, source, link where one is
 *  needed, and the word-for-word tick (lib/review-draft.ts). */
export function reviewComplete(r: LeadReview): boolean {
  return draftMissing(asDraft(r)).length === 0;
}

export interface LeadPhotoRef {
  /** A staged `upload://` ref (lib/leadPhotos.ts): a photo is never placed by its remote URL. */
  ref: string;
  alt: string;
}

/**
 * The lead's real facts as SiteContent paths, the shapes the onboarding form's mapper writes
 * (@jdd/schema mapBrandIntakeToIntake), so a lead-seeded field reads exactly like a form one.
 *
 * Photos appear only as staged refs, passed in after the download on conversion; the remote URLs
 * never reach site.ts. Reviews carry only when complete and ticked, with their source, which is
 * how the intake reads the tick (`verbatim: Boolean(t.source)`); an unticked one stays on the lead.
 * The website URL carries nowhere: the business's old site is not this site's canonical address.
 */
export function leadSitePatch(lead: QueuedLead, photoRefs: LeadPhotoRef[] = []): Record<string, unknown> {
  const { facts, serviceTowns, services, reviews } = leadFacts(lead);
  const out: Record<string, unknown> = {};

  const name = facts.name?.value;
  if (name) {
    out['brand.name'] = name;
    out['brand.short'] = name;
    out['brand.long'] = name;
  }
  const phone = facts.phone?.value;
  if (phone && toE164(phone)) {
    out['brand.phone'] = formatPhoneDisplay(phone);
    out['brand.phoneHref'] = phoneHref(phone);
  }
  if (facts.email?.value) out['brand.email'] = facts.email.value;
  const address = facts.address?.value;
  if (address) {
    out['brand.address'] = address;
    out['extensions.contactDetails'] = { address, mapsUrl: null };
  }
  if (facts.tagline?.value) out['brand.tagline'] = facts.tagline.value;
  if (facts.license?.value) out['brand.license'] = facts.license.value;
  const year = facts.established ? establishedYear(facts.established.value) : '';
  if (year) out['brand.established'] = year;
  if (facts.hours?.value) out['extensions.hours'] = { all: facts.hours.value };

  const towns = [...(facts.mainTown ? [facts.mainTown.value] : []), ...serviceTowns.map((t) => t.value)];
  if (towns.length) out['extensions.serviceArea'] = towns;

  if (services.length) {
    out['services.items'] = services.map((s, i) => ({
      n: String(i + 1).padStart(2, '0'),
      t: s.value,
      d: '',
      tag: '',
      image: null,
      priceFrom: null,
    }));
  }

  const townOf = (raw: string) => towns.find((t) => lower(t) === lower(clean(raw))) ?? '';
  const items = reviews
    .filter(reviewComplete)
    .map((r) => draftToReview({ ...asDraft(r), town: townOf(r.town ?? '') }) as SiteContent['testimonials']['items'][number]);
  if (items.length) out['testimonials.items'] = items;

  const refs = photoRefs.filter((p) => p.ref);
  if (refs.length) {
    out['images.hero.portrait'] = refs[0].ref;
    out['images.hero.slides'] = refs.map((p) => ({ url: p.ref, alt: p.alt }));
  }

  // The site preview's colour pick, as the whole palette (2026-11-15, D4). Onboarding's palette, if
  // the client gave one, beats it: suppliedAt('brand.palette') in leadCarryover.ts says what counts.
  const picked = colorPresetById(lead.colorPreset);
  if (picked) out['brand.palette'] = { ...picked.preset.palette };
  return out;
}

// ── Maine, Utah, California (held off 2026-11-09 over AI-disclosure rules) ──────────────────

export type RestrictedState = 'ME' | 'UT' | 'CA';

const STATE_NAMES: Record<string, RestrictedState> = { maine: 'ME', utah: 'UT', california: 'CA' };

/** The restricted state a piece of address text names, by abbreviation, name or ZIP, or null. */
export function restrictedStateIn(text: string): RestrictedState | null {
  const t = clean(text);
  if (!t) return null;
  const abbr = /(?:,|\s)\s*(ME|UT|CA)\b(?:\s+\d{5}(?:-\d{4})?)?\s*(?:,|$|\s+(?:US|USA)\b)/.exec(t);
  if (abbr) return abbr[1] as RestrictedState;
  const named = /\b(maine|utah|california)\b/i.exec(t);
  if (named) return STATE_NAMES[named[1].toLowerCase()];
  // A ZIP at the end of an address: CA 900-961, UT 840-847, ME 039-049.
  const zip = /\b(\d{5})(?:-\d{4})?\s*(?:,?\s*(?:US|USA))?$/.exec(t);
  if (zip) {
    const p = Number(zip[1].slice(0, 3));
    if (p >= 900 && p <= 961) return 'CA';
    if (p >= 840 && p <= 847) return 'UT';
    if (p >= 39 && p <= 49) return 'ME';
  }
  return null;
}

/** 'ME' | 'UT' | 'CA' when anything on the lead places the business there, else null. */
export function leadRestrictedState(lead: QueuedLead): RestrictedState | null {
  const texts = [
    lead.scan?.facts?.address?.value,
    lead.mainTown,
    lead.scan?.facts?.mainTown?.value,
    ...(lead.serviceTowns ?? []),
  ];
  for (const t of texts) {
    const hit = restrictedStateIn(t ?? '');
    if (hit) return hit;
  }
  return null;
}
