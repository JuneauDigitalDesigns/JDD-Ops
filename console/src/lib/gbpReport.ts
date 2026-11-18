/**
 * The Google Business Profile report on the onboarding wizard's Business Profile step.
 *
 * Pure: no imports with runtime effects, so the tsx test runner loads it. The route
 * (api/onboard/gbp-report) does the fetching; this module decides what to ask Google for and what
 * the answer means.
 *
 * TWO SOURCES, ONE SHAPE. Today the profile is read from the public Places API (New). Later, once
 * Google approves JDD for the Business Profile API and the client adds JDD as a manager, the same
 * report reads that too. Both are normalized into `ProfileFacts`, and the report is built from
 * ProfileFacts only, so the second source is a new `factsFrom…` function and nothing else. The
 * fields only the Business Profile API can supply are already in the type, null until then:
 * the owner's own description, every photo (Places returns at most 10), posts, and services.
 *
 * PLACES TERMS. Only a place ID may be stored long term. Everything else in a Places response is
 * held in memory for a short cache (the route's) and never written anywhere. Displaying it needs
 * the Google Maps attribution, which the report component shows.
 */

// ── What we ask Places for ───────────────────────────────────────────────────

/** Text Search (New), asking for the place ID only. */
export const TEXT_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
export const TEXT_SEARCH_FIELD_MASK = 'places.id';

/** Place Details (New). The ID goes on the end. */
export const PLACE_DETAILS_URL = 'https://places.googleapis.com/v1/places/';

export type PlacesSku =
  | 'Essentials IDs Only'
  | 'Essentials'
  | 'Pro'
  | 'Enterprise'
  | 'Enterprise + Atmosphere';

/**
 * Every field the report reads, with the Place Details SKU Google bills it under (Place Details
 * (New) docs, read 2026-11-18). A request is billed at the highest SKU in its mask.
 */
export const PLACE_FIELDS = {
  id: 'Essentials IDs Only',
  photos: 'Essentials IDs Only',
  formattedAddress: 'Essentials',
  types: 'Essentials',
  displayName: 'Pro',
  primaryType: 'Pro',
  primaryTypeDisplayName: 'Pro',
  businessStatus: 'Pro',
  pureServiceAreaBusiness: 'Pro',
  googleMapsUri: 'Pro',
  nationalPhoneNumber: 'Enterprise',
  internationalPhoneNumber: 'Enterprise',
  websiteUri: 'Enterprise',
  regularOpeningHours: 'Enterprise',
  rating: 'Enterprise',
  userRatingCount: 'Enterprise',
  editorialSummary: 'Enterprise + Atmosphere',
} as const satisfies Record<string, PlacesSku>;

export const PLACE_DETAILS_FIELD_MASK = Object.keys(PLACE_FIELDS).join(',');

const SKU_ORDER: PlacesSku[] = ['Essentials IDs Only', 'Essentials', 'Pro', 'Enterprise', 'Enterprise + Atmosphere'];
export function highestSku(fields: readonly (keyof typeof PLACE_FIELDS)[]): PlacesSku {
  return fields.reduce<PlacesSku>(
    (top, f) => (SKU_ORDER.indexOf(PLACE_FIELDS[f]) > SKU_ORDER.indexOf(top) ? PLACE_FIELDS[f] : top),
    'Essentials IDs Only',
  );
}

/** Places returns at most this many photos, so a count of 10 means "10 or more". */
export const PLACES_PHOTO_CAP = 10;

/** The Text Search query: the business name, and where it is if we know. */
export function textSearchQuery(jdd: Pick<JddProfileValues, 'businessName' | 'address' | 'serviceArea'>): string {
  const where = jdd.address ?? jdd.serviceArea?.[0] ?? '';
  return [jdd.businessName, where].filter(Boolean).join(' ').trim();
}

// ── The Places response, as documented ───────────────────────────────────────

interface LocalizedText { text?: string; languageCode?: string }

/** The Place resource fields we ask for, per the Places API (New) reference. */
export interface PlacesPlace {
  id?: string;
  displayName?: LocalizedText;
  formattedAddress?: string;
  types?: string[];
  primaryType?: string;
  primaryTypeDisplayName?: LocalizedText;
  businessStatus?: string;
  pureServiceAreaBusiness?: boolean;
  googleMapsUri?: string;
  nationalPhoneNumber?: string;
  internationalPhoneNumber?: string;
  websiteUri?: string;
  regularOpeningHours?: { weekdayDescriptions?: string[]; periods?: unknown[] };
  rating?: number;
  userRatingCount?: number;
  photos?: unknown[];
  editorialSummary?: LocalizedText;
}

// ── One shape for every source ───────────────────────────────────────────────

export interface ProfileFacts {
  source: 'places' | 'business-profile';
  placeId: string;
  name: string | null;
  address: string | null;
  mapsUri: string | null;
  website: string | null;
  phone: string | null;
  /** One line per day, as Google words it. Null when no hours are set. */
  hours: string[] | null;
  primaryCategory: string | null;
  types: string[];
  rating: number | null;
  reviewCount: number | null;
  /** How many photos the source returned, and whether that is a cap rather than a count. */
  photos: { count: number; capped: boolean };
  businessStatus: string | null;
  serviceAreaOnly: boolean | null;
  /** Google's own summary of the place. The owner can't write it. */
  editorialSummary: string | null;
  // Business Profile API only. Null from Places, always.
  ownerDescription: string | null;
  posts: number | null;
  services: string[] | null;
}

/** Normalize a Places (New) Place Details response. */
export function factsFromPlace(p: PlacesPlace): ProfileFacts {
  const photos = Array.isArray(p.photos) ? p.photos.length : 0;
  return {
    source: 'places',
    placeId: p.id ?? '',
    name: p.displayName?.text ?? null,
    address: p.formattedAddress ?? null,
    mapsUri: p.googleMapsUri ?? null,
    website: p.websiteUri ?? null,
    phone: p.nationalPhoneNumber ?? p.internationalPhoneNumber ?? null,
    hours: p.regularOpeningHours?.weekdayDescriptions?.length ? p.regularOpeningHours.weekdayDescriptions : null,
    primaryCategory: p.primaryTypeDisplayName?.text ?? p.primaryType ?? null,
    types: Array.isArray(p.types) ? p.types : [],
    rating: typeof p.rating === 'number' ? p.rating : null,
    reviewCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
    photos: { count: photos, capped: photos >= PLACES_PHOTO_CAP },
    businessStatus: p.businessStatus ?? null,
    serviceAreaOnly: typeof p.pureServiceAreaBusiness === 'boolean' ? p.pureServiceAreaBusiness : null,
    editorialSummary: p.editorialSummary?.text ?? null,
    ownerDescription: null,
    posts: null,
    services: null,
  };
}

// ── What JDD has for the profile ─────────────────────────────────────────────

/** Read from the intake and site.ts. Null means JDD doesn't have it: shown as missing, never filled. */
export interface JddProfileValues {
  businessName: string;
  website: string | null;
  phone: string | null;
  hours: string[] | null;
  services: string[] | null;
  serviceArea: string[] | null;
  serviceAreaBusiness: boolean | null;
  description: string | null;
  address: string | null;
}

/** A loosely typed site.ts site entry: every read is defensive, nothing is assumed present. */
type Loose = Record<string, unknown> | null | undefined;
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null);
const strs = (v: unknown): string[] | null => {
  if (!Array.isArray(v)) return null;
  const out = v.map((x) => str(x)).filter((x): x is string => Boolean(x));
  return out.length ? out : null;
};

/**
 * JDD's values from one site in site.ts. `website` is passed in, not read: the site's real
 * address comes from Vercel or `seo.canonical`, and the route decides which.
 */
export function jddValuesFromSite(site: Loose, website: string | null): JddProfileValues {
  const s = obj(site) ?? {};
  const brand = obj(s.brand) ?? {};
  const ext = obj(s.extensions) ?? {};
  const seo = obj(s.seo) ?? {};
  const services = obj(s.services);
  const hoursRec = obj(ext.hours);
  const hours = hoursRec
    ? Object.entries(hoursRec).map(([day, h]) => (str(h) ? `${day}: ${str(h)}` : null)).filter((x): x is string => Boolean(x))
    : [];
  const items = Array.isArray(services?.items) ? services!.items : [];
  // A service's name is `t` in the schema (ServiceItem: n = number, t = title, d = description).
  const serviceNames = items.map((it) => str(obj(it)?.t)).filter((x): x is string => Boolean(x));
  return {
    businessName: str(brand.name) ?? '',
    website,
    phone: str(brand.phone),
    hours: hours.length ? hours : null,
    services: serviceNames.length ? serviceNames : null,
    serviceArea: strs(ext.serviceArea),
    serviceAreaBusiness: typeof ext.serviceAreaBusiness === 'boolean' ? ext.serviceAreaBusiness : null,
    description: str(seo.description),
    address: str(obj(ext.contactDetails)?.address),
  };
}

// ── The report ───────────────────────────────────────────────────────────────

/**
 * ok: present and right. work: missing or wrong on the profile. info: shown, nothing to fix.
 * null: could not check (no key, Google unreachable, no listing). Never read as a pass.
 */
export type ItemStatus = 'ok' | 'work' | 'info' | null;

export interface ReportItem {
  key: 'website' | 'phone' | 'hours' | 'category' | 'reviews' | 'photos' | 'status' | 'serviceArea' | 'summary';
  label: string;
  status: ItemStatus;
  /** What the profile shows, in words. Null when it could not be read. */
  profile: string | null;
  /** Why the status is what it is. */
  note: string | null;
  /** What JDD has that should go on the profile. `missing` lists what JDD doesn't have. */
  jdd: { label: string; value: string | string[] | null }[];
}

function hostOf(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return null;
  }
}

/** The last ten digits: a US line, however it's formatted or prefixed. */
export function phoneKey(p: string | null): string | null {
  const d = (p ?? '').replace(/\D/g, '');
  return d.length >= 10 ? d.slice(-10) : null;
}

export function buildReport(facts: ProfileFacts | null, jdd: JddProfileValues): ReportItem[] {
  const f = facts;
  const items: ReportItem[] = [];

  // Website
  {
    const ours = hostOf(jdd.website);
    const theirs = hostOf(f?.website ?? null);
    items.push({
      key: 'website',
      label: 'Website',
      status: !f ? null : !theirs ? 'work' : ours && theirs === ours ? 'ok' : ours ? 'work' : 'info',
      profile: !f ? null : f.website ?? 'No website linked',
      note: !f ? null
        : !theirs ? 'The profile links to no website.'
        : !ours ? 'JDD has no site address to compare with yet.'
        : theirs === ours ? 'Links to the site JDD is building.'
        : 'Links to a different site from the one JDD is building.',
      jdd: [{ label: 'Site URL', value: jdd.website }],
    });
  }

  // Phone
  {
    const ours = phoneKey(jdd.phone);
    const theirs = phoneKey(f?.phone ?? null);
    items.push({
      key: 'phone',
      label: 'Phone',
      status: !f ? null : !theirs ? 'work' : ours && theirs === ours ? 'ok' : ours ? 'work' : 'info',
      profile: !f ? null : f.phone ?? 'No phone',
      note: !f ? null
        : !theirs ? 'The profile has no phone number.'
        : !ours ? 'The intake has no phone to compare with.'
        : theirs === ours ? 'Matches the number the site publishes.'
        : 'Differs from the number the site publishes.',
      jdd: [{ label: 'Phone the site publishes', value: jdd.phone }],
    });
  }

  // Hours
  items.push({
    key: 'hours',
    label: 'Hours',
    status: !f ? null : f.hours ? 'ok' : 'work',
    profile: !f ? null : f.hours ? f.hours.join('\n') : 'No hours set',
    note: !f ? null : f.hours ? null : 'The profile has no opening hours.',
    jdd: [{ label: 'Hours', value: jdd.hours }],
  });

  // Category and types
  items.push({
    key: 'category',
    label: 'Category',
    status: !f ? null : f.primaryCategory ? 'ok' : 'work',
    profile: !f ? null : f.primaryCategory ?? 'No primary category',
    note: !f ? null : f.types.length ? `Types: ${f.types.join(', ')}` : null,
    jdd: [{ label: 'Services', value: jdd.services }],
  });

  // Service area
  items.push({
    key: 'serviceArea',
    label: 'Service area',
    status: !f || f.serviceAreaOnly === null ? (f ? 'info' : null)
      : jdd.serviceAreaBusiness === null ? 'info'
      : f.serviceAreaOnly === jdd.serviceAreaBusiness ? 'ok' : 'work',
    profile: !f ? null
      : f.serviceAreaOnly === null ? 'Not reported'
      : f.serviceAreaOnly ? 'Service-area business: no address shown' : 'Shows a street address',
    note: !f || f.serviceAreaOnly === null || jdd.serviceAreaBusiness === null ? null
      : f.serviceAreaOnly === jdd.serviceAreaBusiness ? 'Matches the site.'
      : jdd.serviceAreaBusiness ? 'The site hides the street address; the profile shows one.'
      : 'The site shows a street address; the profile hides it.',
    jdd: [{ label: 'Towns served', value: jdd.serviceArea }],
  });

  // Reviews
  items.push({
    key: 'reviews',
    label: 'Rating and reviews',
    status: !f ? null : f.reviewCount ? 'info' : 'work',
    profile: !f ? null
      : f.reviewCount ? `${f.rating != null ? f.rating.toFixed(1) : 'No rating'} from ${f.reviewCount.toLocaleString('en-US')} review${f.reviewCount === 1 ? '' : 's'}`
      : 'No reviews',
    note: null,
    jdd: [],
  });

  // Photos
  items.push({
    key: 'photos',
    label: 'Photos',
    status: !f ? null : f.photos.count ? 'info' : 'work',
    profile: !f ? null
      : f.photos.capped ? `${PLACES_PHOTO_CAP} or more`
      : f.photos.count ? String(f.photos.count)
      : 'No photos',
    note: !f ? null : f.photos.capped ? `Places returns at most ${PLACES_PHOTO_CAP}, so the real count is unknown.` : null,
    jdd: [],
  });

  // Business status
  items.push({
    key: 'status',
    label: 'Business status',
    status: !f ? null : f.businessStatus === 'OPERATIONAL' ? 'ok' : 'work',
    profile: !f ? null : STATUS_WORDS[f.businessStatus ?? ''] ?? f.businessStatus ?? 'Not reported',
    note: null,
    jdd: [],
  });

  // Summary vs description
  items.push({
    key: 'summary',
    label: 'Description',
    status: !f ? null : 'info',
    profile: !f ? null : f.editorialSummary ? `Google’s summary: ${f.editorialSummary}` : 'No Google summary',
    note: !f ? null : 'Places shows Google’s own summary, not the owner’s description. The owner’s description needs Business Profile API access.',
    jdd: [{ label: 'Description', value: jdd.description }],
  });

  return items;
}

const STATUS_WORDS: Record<string, string> = {
  OPERATIONAL: 'Open',
  CLOSED_TEMPORARILY: 'Temporarily closed',
  CLOSED_PERMANENTLY: 'Permanently closed',
  FUTURE_OPENING: 'Opening soon',
};

/** What only the Business Profile API can add, listed on the report until it is connected. */
export const BUSINESS_PROFILE_API_LATER = ['the owner’s description', 'every photo', 'posts', 'services'];

// ── Asking Google ────────────────────────────────────────────────────────────

export type ProfileResult =
  | { checked: true; facts: ProfileFacts | null }
  | { checked: false; reason: string };

type FetchLike = (url: string, init: RequestInit) => Promise<Response>;
const TIMEOUT_MS = 10_000;

async function placesCall(fetchImpl: FetchLike, url: string, init: RequestInit, key: string, mask: string): Promise<{ ok: true; body: unknown } | { ok: false; reason: string }> {
  try {
    const res = await fetchImpl(url, {
      ...init,
      headers: { ...(init.headers as Record<string, string> | undefined), 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': mask },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: 'no-store',
    });
    const body = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    if (!res.ok) {
      // Google's message names the problem (key restricted, API not enabled, quota). Scrubbed of
      // the key anyway, in case a future message ever echoes the request.
      const msg = (body?.error?.message ?? `HTTP ${res.status}`).split(key).join('[key]');
      return { ok: false, reason: `Google answered ${res.status}: ${msg}` };
    }
    return { ok: true, body };
  } catch (e) {
    return { ok: false, reason: e instanceof Error && e.name === 'TimeoutError' ? 'Google didn’t answer in time.' : 'Couldn’t reach Google.' };
  }
}

/** The place ID from a Text Search answer, or null when Google found nothing. */
export async function searchPlaceId(fetchImpl: FetchLike, key: string, query: string): Promise<{ ok: true; placeId: string | null } | { ok: false; reason: string }> {
  const r = await placesCall(fetchImpl, TEXT_SEARCH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ textQuery: query, pageSize: 1, regionCode: 'US' }),
  }, key, TEXT_SEARCH_FIELD_MASK);
  if (!r.ok) return r;
  return { ok: true, placeId: (r.body as { places?: { id?: string }[] } | null)?.places?.[0]?.id ?? null };
}

/** Place Details for one place ID, normalized. */
export async function placeDetails(fetchImpl: FetchLike, key: string, placeId: string): Promise<{ ok: true; facts: ProfileFacts } | { ok: false; reason: string }> {
  const r = await placesCall(fetchImpl, `${PLACE_DETAILS_URL}${encodeURIComponent(placeId)}`, { method: 'GET' }, key, PLACE_DETAILS_FIELD_MASK);
  if (!r.ok) return r;
  return { ok: true, facts: factsFromPlace(r.body as PlacesPlace) };
}

/** A Places place ID: URL-safe characters only, the shape Google issues. */
export function isPlaceId(v: string): boolean {
  return /^[A-Za-z0-9_-]{16,300}$/.test(v);
}

/**
 * The profile for a site: Place Details for `placeId` when one is kept (pinned, or found by an
 * earlier search), else a Text Search first and Place Details for its best match. So one run is
 * either two Google requests (search, details) or one (details), never more. `facts: null` with
 * `checked: true` means Google has no listing for the query.
 *
 * `cache` lets the caller skip Place Details for an ID it read recently (gbpPlaces keeps answers in
 * memory for ten minutes). Pure apart from `fetchImpl`, so tests count the requests it makes.
 */
export async function fetchProfileWith(
  fetchImpl: FetchLike,
  { key, query, placeId }: { key: string; query: string; placeId: string | null },
  cache?: { get: (id: string) => ProfileFacts | null; set: (id: string, facts: ProfileFacts) => void },
): Promise<ProfileResult> {
  let id = placeId;
  if (!id) {
    if (!query) return { checked: false, reason: 'The intake has no business name to search for.' };
    const s = await searchPlaceId(fetchImpl, key, query);
    if (!s.ok) return { checked: false, reason: s.reason };
    if (!s.placeId) return { checked: true, facts: null };
    id = s.placeId;
  }
  const hit = cache?.get(id);
  if (hit) return { checked: true, facts: hit };
  const d = await placeDetails(fetchImpl, key, id);
  if (!d.ok) return { checked: false, reason: d.reason };
  cache?.set(id, d.facts);
  return { checked: true, facts: d.facts };
}
