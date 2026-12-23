/**
 * Every page's title, description, canonical, social image and structured data, plus the one
 * business node (Xander's SEO decisions D7, D9 and D10, 2026-11-10).
 *
 * Computed ONCE, in the console, at export, where the vertical, the composition and the service-
 * page gate are all known, and written into the client repo as src/data/seo-pages.ts. The client
 * repo only reads it: lib/pageMetadata.ts (page metadata), lib/PageJsonLd.tsx (the page's graph),
 * lib/structuredData.ts (the business node, from the client-owned layout) and app/sitemap.ts.
 * One implementation, so the Studio's checks (scorePage) and the live site can never disagree
 * about a page's title.
 *
 * What it replaced, as measured on e2etestgrowth: every subpage titled the brand name, described
 * by the tagline and canonicalised to HOME; a sitemap of one URL; and the whole graph (a generic
 * LocalBusiness, every FAQ, every Service, self-published Review nodes) on every page.
 */
import { imageAt } from '@/lib/localImage';
import { primaryCity, serviceSlugs } from '@/lib/servicePages';
import { canonicalTown, townSlugs } from '@jdd/schema';
import { profileLinks } from '@/lib/serviceLinks';
import { TRADE_LABELS } from '@/lib/townLinks';

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {});
// Array.from fills holes with undefined: map skips a hole and find does not, so a sparse list
// (`[ , , , , job]`, from a revert on _e2e_test_starter, 2026-12-22) used to reach `p.town` as undefined.
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? Array.from(v) : []);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/** One page of the composition, as far as SEO cares. */
export interface SeoPageRef {
  route: string;
  pageType: string;
  label: string;
  sections: Array<{ categoryId: string }>;
}

export interface PageSeo {
  title: string;
  description: string;
  canonical: string;
  ogImage: string | null;
  jsonLd: Json[];
}

/** The most specific schema.org type per vertical. schema.org has no lawn-care type (Google:
 *  "use the most specific LocalBusiness sub-type possible"); AutoWash for detailing is a
 *  judgement call recorded in the SEO plan. */
export const BUSINESS_TYPES: Record<string, string> = {
  hvac: 'HVACBusiness',
  plumbing: 'Plumber',
  roofing: 'RoofingContractor',
  'car-detailing': 'AutoWash',
  // schema.org has no pressure-washing type: HomeAndConstructionBusiness (Xander, 2026-11-18).
  'pressure-washing': 'HomeAndConstructionBusiness',
  'lawn-care': 'HomeAndConstructionBusiness',
  health: 'LocalBusiness',
};

/** What the business does, for titles ("HVAC Services in Clermont"): the town pages' own list. */
export { TRADE_LABELS };

/**
 * The vertical a page's title and business type speak for: the business's own industry
 * (`_meta.industry`, an id such as "hvac" or a label such as "Car Detailing"), else the Studio's.
 * Templates are industry-agnostic (2026-12-16), so the Studio's vertical is only the template's
 * trade: until 2026-12-22 an HVAC business on Estimate shipped "Roofing in Winter Park" titles and
 * a RoofingContractor node. Same rule as stockVerticalFor and townLinks' tradeFor.
 */
export function seoVertical(content: unknown, vertical: string | null): string | null {
  const industry = str(obj(obj(content)._meta).industry).toLowerCase();
  if (!industry) return vertical;
  if (industry in TRADE_LABELS) return industry;
  const byLabel = Object.entries(TRADE_LABELS).find(([, label]) => label.toLowerCase() === industry);
  return byLabel ? byLabel[0] : vertical;
}

function compact(o: Json): Json {
  const out: Json = {};
  for (const [k, v] of Object.entries(o)) {
    if (v === null || v === undefined) continue;
    if (typeof v === 'string' && v.trim() === '') continue;
    if (Array.isArray(v) && v.length === 0) continue;
    out[k] = v;
  }
  return out;
}

const join = (parts: string[], sep: string) => parts.filter(Boolean).join(sep);

// ── Titles (D7, approved patterns) ──────────────────────────────────────────

function titleFor(content: unknown, page: SeoPageRef, trade: string, service: Json | null, town = '', hasTownPages = false): string {
  const c = obj(content);
  const brand = str(obj(c.brand).name);
  const city = primaryCity(content);
  const inCity = (what: string) => join([what, city && `in ${city}`], ' ');
  switch (page.pageType) {
    case 'home': {
      // The copywriter writes the home title in the approved form; keep it only when it IS that
      // form (ends "| {brand}" and names the city when there is one), else build it.
      const generated = str(obj(c.seo).title);
      const ok = brand && generated.endsWith(`| ${brand}`) && (!city || generated.includes(city)) && generated.length <= 70;
      return ok ? generated : join([trade ? inCity(trade) : city, brand], ' | ') || brand;
    }
    case 'services':
      // L5 (Xander, 2026-11-12, approved word for word): no city, so the Services page stops
      // aiming at home's "{Trade} in {City}".
      return join([join(['All', trade, 'Services'], ' '), brand], ' | ');
    case 'area':
      // L2/L6, approved word for word: "{Trade} in {Town} | {Brand}".
      return join([trade && town ? `${trade} in ${town}` : town || page.label, brand], ' | ');
    case 'areas':
      // The /areas index of a site with town pages, approved word for word (T3, Xander
      // 2026-11-12): "Areas we serve | {Brand}". An operator's own Service Areas page on a site
      // without town pages keeps its own title.
      if (hasTownPages) return join(['Areas we serve', brand], ' | ');
      return str(obj(obj(obj(c.subpages)[page.route]).seo).title) || join([page.label, brand], ' | ');
    case 'spoke':
      // Approved word for word: "{Service} in {Town} | {Brand}".
      return join([join([str(service?.t) || page.label, town && `in ${town}`], ' '), brand], ' | ');
    case 'about':
      return join([join(['About', brand], ' '), trade ? inCity(trade) : city], ' | ');
    case 'contact':
      return join([join(['Contact', brand], ' '), join([city, trade], ' ')], ' | ');
    case 'service':
      return join([inCity(str(service?.t) || page.label), brand], ' | ');
    default:
      return str(obj(obj(obj(c.subpages)[page.route]).seo).title) || join([page.label, brand], ' | ');
  }
}

// ── Business node (D10) ─────────────────────────────────────────────────────

const DAYS: Record<string, string> = {
  mon: 'Monday', monday: 'Monday', tue: 'Tuesday', tues: 'Tuesday', tuesday: 'Tuesday',
  wed: 'Wednesday', weds: 'Wednesday', wednesday: 'Wednesday', thu: 'Thursday', thur: 'Thursday',
  thurs: 'Thursday', thursday: 'Thursday', fri: 'Friday', friday: 'Friday', sat: 'Saturday',
  saturday: 'Saturday', sun: 'Sunday', sunday: 'Sunday',
};

/** "9:00 AM" | "9am" | "17:00" -> "09:00"; '' if unparseable. */
function to24h(raw: string): string {
  const m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/.exec(raw.trim().toLowerCase().replace(/\./g, ''));
  if (!m) return '';
  let h = Number(m[1]);
  const min = m[2] ?? '00';
  if (h > 23 || Number(min) > 59) return '';
  if (m[3] === 'pm' && h < 12) h += 12;
  if (m[3] === 'am' && h === 12) h = 0;
  return `${String(h).padStart(2, '0')}:${min}`;
}

const WEEK = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const HOURS_LINE = /^((?:mon|tue|wed|thu|fri|sat|sun)(?:(?:, | to )(?:mon|tue|wed|thu|fri|sat|sun))*), (\d{1,2}(?::\d{2})?(?:am|pm)) to (\d{1,2}(?::\d{2})?(?:am|pm))$/i;

/**
 * The onboarding form's one line of hours, as days and times: "Mon to Fri, 8am to 5:30pm",
 * "Mon, Wed to Sat, 8am to 5pm" or "Open 24/7" (juneau-digital-designs wizard/model.ts hoursLine;
 * keep the two in step). Every client's hours arrive this way, so until 2026-12-22 no client's hours
 * reached Google. "Emergency calls answered 24/7" is dropped: it is about the phone, not the opening
 * hours. Any other wording returns null and stays out, as before: hours are read, never guessed.
 */
function readHoursLine(raw: string): { days: string[]; opens: string; closes: string } | null {
  const line = raw.trim().replace(/\.?\s*Emergency calls answered 24\/7\.?$/i, '').trim();
  if (/^open 24\/7$/i.test(line)) return { days: WEEK, opens: '00:00', closes: '23:59' };
  const m = HOURS_LINE.exec(line);
  if (!m) return null;
  const days: string[] = [];
  for (const part of m[1].toLowerCase().split(', ')) {
    const ends = part.split(' to ').map((d) => WEEK.indexOf(d));
    if (ends.length > 2 || (ends.length === 2 && ends[1] <= ends[0])) return null;
    days.push(...WEEK.slice(ends[0], (ends[1] ?? ends[0]) + 1));
  }
  const opens = to24h(m[2]);
  const closes = to24h(m[3]);
  return opens && closes && opens !== closes ? { days, opens, closes } : null;
}

/** Hours per day, or the onboarding form's one line under `all`. Anything else is left out rather
 *  than asserted wrongly; malformed hours can invalidate the whole entity. */
function openingHours(hours: Json): Json[] {
  const out: Json[] = [];
  const line = readHoursLine(str(hours.all));
  if (line && !Object.keys(hours).some((k) => DAYS[k.trim().toLowerCase()])) {
    return line.days.map((d) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: `https://schema.org/${DAYS[d]}`, opens: line.opens, closes: line.closes }));
  }
  for (const [rawDay, rawVal] of Object.entries(hours)) {
    const day = DAYS[rawDay.trim().toLowerCase()];
    const val = str(rawVal);
    if (!day || !val || /closed/i.test(val)) continue;
    if (/24\s*(hours|hrs|h)|all day|always/i.test(val)) {
      out.push({ '@type': 'OpeningHoursSpecification', dayOfWeek: `https://schema.org/${day}`, opens: '00:00', closes: '23:59' });
      continue;
    }
    const parts = val.split(/\s*(?:-|–|—|\bto\b)\s*/i);
    const opens = parts.length >= 2 ? to24h(parts[0]) : '';
    const closes = parts.length >= 2 ? to24h(parts[1]) : '';
    if (opens && closes) out.push({ '@type': 'OpeningHoursSpecification', dayOfWeek: `https://schema.org/${day}`, opens, closes });
  }
  return out;
}

/** "12 Main St, Clermont, FL 34711" -> PostalAddress. A service-area business (Google: "you
 *  should hide your business address") keeps locality, region and ZIP only. */
function postalAddress(address: string, hideStreet: boolean): Json | undefined {
  const parts = address.split(',').map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return undefined;
  const last = parts[parts.length - 1];
  const m = /^([A-Za-z]{2})(?:\s+(\d{5}(?:-\d{4})?))?$/.exec(last);
  const region = m ? m[1] : '';
  const zip = m?.[2] ?? '';
  const rest = m ? parts.slice(0, -1) : parts;
  const locality = rest.length >= 2 ? rest[rest.length - 1] : rest.length === 1 && m ? rest[0] : '';
  const street = rest.length >= 2 ? rest.slice(0, -1).join(', ') : rest.length === 1 && !m ? rest[0] : '';
  const node = compact({
    '@type': 'PostalAddress',
    streetAddress: hideStreet ? undefined : street || undefined,
    addressLocality: locality || undefined,
    addressRegion: region || undefined,
    postalCode: zip || undefined,
  });
  return Object.keys(node).length > 1 ? node : undefined;
}

function baseUrl(content: unknown): string {
  const raw = str(obj(obj(content).seo).canonical);
  return /^https?:\/\//i.test(raw) ? raw.replace(/\/+$/, '') : '';
}

const places = (towns: unknown) => arr(towns).map(str).filter(Boolean).map((name) => ({ '@type': 'Place', name }));

export function businessNode(content: unknown, studioVertical: string | null): Json {
  const vertical = seoVertical(content, studioVertical);
  const c = obj(content);
  const brand = obj(c.brand);
  const ext = obj(c.extensions);
  const base = baseUrl(content);
  const sab = ext.serviceAreaBusiness === true;
  const hero = arr(obj(obj(c.images).hero).slides).map(obj)[0];
  return compact({
    '@type': BUSINESS_TYPES[vertical ?? ''] ?? 'LocalBusiness',
    '@id': base ? `${base}#business` : undefined,
    name: str(brand.long) || str(brand.name),
    description: str(obj(c.seo).description) || str(brand.tagline),
    telephone: str(brand.phone),
    email: str(brand.email),
    url: base || undefined,
    image: hero && str(hero.url) ? imageAt(str(hero.url), 1536) : undefined,
    foundingDate: str(brand.established) || undefined,
    address: postalAddress(str(brand.address), sab),
    areaServed: places(ext.serviceArea),
    // Exactly the footer's "Find us on" list (lib/serviceLinks.ts), so the two always agree.
    sameAs: profileLinks(content).map((l) => l.url),
    openingHoursSpecification: openingHours(obj(ext.hours)),
    // NO aggregateRating / review (D10): Google makes a business's reviews of itself ineligible
    // for review snippets. The visible review badge stays.
  });
}

// ── Page nodes ──────────────────────────────────────────────────────────────

function faqNode(items: unknown[]): Json | null {
  const qa = items.map(obj).filter((it) => str(it.q) && str(it.a));
  if (!qa.length) return null;
  return {
    '@type': 'FAQPage',
    mainEntity: qa.map((it) => ({ '@type': 'Question', name: str(it.q), acceptedAnswer: { '@type': 'Answer', text: str(it.a) } })),
  };
}

function firstSentence(text: string): string {
  const m = /^(.+?[.!?])(\s|$)/.exec(text.trim());
  return (m ? m[1] : text).trim();
}

function priceNumber(raw: string): number | null {
  const m = /(\d[\d,]*(?:\.\d+)?)/.exec(raw);
  if (!m) return null;
  const n = Number(m[1].replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

export function buildPageSeo(content: unknown, pages: SeoPageRef[], studioVertical: string | null): Record<string, PageSeo> {
  const vertical = seoVertical(content, studioVertical);
  const c = obj(content);
  const base = baseUrl(content);
  const trade = TRADE_LABELS[vertical ?? ''] ?? '';
  const brandName = str(obj(c.brand).name);
  const items = arr(obj(c.services).items).map(obj);
  const slugs = serviceSlugs(content);
  const heroImage = str(arr(obj(obj(c.images).hero).slides).map(obj)[0]?.url);
  const businessId = base ? { '@id': `${base}#business` } : undefined;
  const out: Record<string, PageSeo> = {};

  // Local SEO (L2): a town page is areas/<townSlug>, a spoke areas/<townSlug>/<serviceSlug>.
  const area = arr(obj(c.extensions).serviceArea).map(str).filter(Boolean);
  const tSlugs = townSlugs(content);
  const hasAreasIndex = pages.some((p) => p.route === 'areas');
  const hasTownPages = pages.some((p) => p.pageType === 'area');
  const areaCopy = obj(c.areaCopy);

  for (const page of pages) {
    const parts = page.route.split('/');
    const isArea = page.pageType === 'area' && parts.length === 2;
    const isSpoke = page.pageType === 'spoke' && parts.length === 3;
    const townSlug = isArea || isSpoke ? parts[1] : '';
    const town = townSlug && tSlugs.includes(townSlug) ? area[tSlugs.indexOf(townSlug)] : '';
    const serviceSlug = page.pageType === 'service' ? parts.slice(1).join('/') : isSpoke ? parts[2] : '';
    const idx = serviceSlug ? slugs.indexOf(serviceSlug) : -1;
    const service = idx >= 0 ? items[idx] : null;
    const url = base ? (page.route ? `${base}/${page.route}` : base) : '';
    const sub = obj(obj(obj(c.subpages)[page.route]).seo);
    const townCopy = obj(areaCopy[townSlug]);
    const localIntro = isArea ? str(townCopy.intro) : isSpoke ? str(obj(obj(townCopy.spokes)[serviceSlug]).intro) : '';
    const description =
      (page.route === '' ? str(obj(c.seo).description) : str(sub.description)) ||
      firstSentence(localIntro) ||
      (service ? str(service.d) : '') ||
      str(obj(c.brand).tagline);
    // A town page's social image is its own first job in that town (a spoke's, of that service).
    const townJob = town
      ? arr(obj(c.work).projects).map(obj).find((p) => canonicalTown(content, p.town) === town && str(obj(p.image).url) && (!isSpoke || str(p.service) === serviceSlug))
      : undefined;
    const image = isArea || isSpoke ? str(obj(townJob?.image).url) : service ? str(obj(service.image).url) : '';

    const jsonLd: Json[] = [];
    if (page.route !== '') {
      const crumbs: Array<[string, string]> = [['Home', base]];
      if (page.pageType === 'service') crumbs.push(['Services', base ? `${base}/services` : '']);
      // Approved breadcrumb "Home › Areas › {Town} › {Service}"; "Areas" only when the index exists.
      if ((isArea || isSpoke) && hasAreasIndex) crumbs.push(['Areas', base ? `${base}/areas` : '']);
      if (isSpoke) crumbs.push([town || page.label, base ? `${base}/areas/${townSlug}` : '']);
      crumbs.push([isArea ? town || page.label : service ? str(service.t) || page.label : page.label, url]);
      jsonLd.push({
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map(([name, item], i) => compact({ '@type': 'ListItem', position: i + 1, name, item: item || undefined })),
      });
    }
    if (isSpoke && service) {
      // A spoke: this service in this one town. No price and no FAQ, because the spoke shows
      // neither (they stay on the service page), and markup must match the visible page.
      jsonLd.push(compact({
        '@type': 'Service',
        name: str(service.t),
        serviceType: str(service.t),
        description: firstSentence(localIntro) || str(service.d),
        url: url || undefined,
        provider: businessId ?? { '@type': BUSINESS_TYPES[vertical ?? ''] ?? 'LocalBusiness', name: brandName },
        areaServed: places(town ? [town] : []),
      }));
    } else if (isArea) {
      // A town page carries its breadcrumb only. The business node already lists every town in
      // areaServed, and no town gets a LocalBusiness or an address of its own.
    } else if (service) {
      const pageCopy = obj(service.page);
      const price = priceNumber(str(service.priceFrom));
      jsonLd.push(compact({
        '@type': 'Service',
        name: str(service.t),
        serviceType: str(service.t),
        description: firstSentence(str(pageCopy.intro)) || str(service.d),
        url: url || undefined,
        provider: businessId ?? { '@type': BUSINESS_TYPES[vertical ?? ''] ?? 'LocalBusiness', name: brandName },
        areaServed: places(service.areas), // own towns only (Xander, 2026-11-10)
        offers: price !== null
          ? { '@type': 'Offer', priceSpecification: { '@type': 'PriceSpecification', minPrice: price, priceCurrency: 'USD' } }
          : undefined,
      }));
      const tagged = arr(obj(c.extensions).customerQuestions).map(obj).filter((q) => str(q.service) === slugs[idx]);
      const faq = faqNode([...tagged, ...arr(pageCopy.faq)]);
      if (faq) jsonLd.push(faq);
    } else if (page.sections.some((s) => s.categoryId === 'faq')) {
      // FAQPage only where those FAQs are visible (Google structured-data policy).
      const faq = faqNode(arr(obj(c.faq).items));
      if (faq) jsonLd.push(faq);
    }

    out[page.route] = {
      title: titleFor(content, page, trade, service, town, hasTownPages),
      description,
      canonical: url,
      ogImage: image || heroImage ? imageAt(image || heroImage, 1536) : null,
      jsonLd,
    };
  }
  return out;
}

/** The client repo's src/data/seo-pages.ts. Data only (JSON), "<" escaped so no value can ever
 *  close a script tag where PageJsonLd inlines it. */
export function seoPagesSource(pages: Record<string, PageSeo>, business: Json | null, opts: { noindex?: boolean } = {}): string {
  const lit = (v: unknown) => JSON.stringify(v, null, 2).replace(/</g, '\\u003c');
  return [
    '// Written by the JDD console on every export (lib/pageSeo.ts). Do not edit: it is regenerated.',
    '// Each page\'s title, description, canonical, social image and structured data, and the',
    '// business node. Read by lib/pageMetadata.ts, lib/PageJsonLd.tsx, lib/structuredData.ts and',
    '// app/sitemap.ts.',
    '',
    'export interface PageSeo {',
    '  title: string;',
    '  description: string;',
    '  canonical: string;',
    '  ogImage: string | null;',
    '  jsonLd: Record<string, unknown>[];',
    '}',
    '',
    `export const PAGE_SEO: Record<string, PageSeo> = ${lit(pages)};`,
    '',
    `export const BUSINESS_JSONLD: Record<string, unknown> | null = ${lit(business)};`,
    '',
    '// True only on a trade mockup holding a lead\'s site build (console lib/mockups.ts noindexWhileHeld).',
    '// Read by name (lib/pageMetadata.ts, app/sitemap.ts, app/privacy/page.tsx).',
    `export const NOINDEX: boolean = ${opts.noindex === true};`,
    '',
  ].join('\n');
}
