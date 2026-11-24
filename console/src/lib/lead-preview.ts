/**
 * The lead's instant site preview (sales tool, Xander 2026-11-14, mockup v3.3): the trade's template
 * with the lead's real facts, photos and reviews in it, and the template's placeholders everywhere
 * else. Pure and client-safe; the full-screen preview (components/leads/preview) renders it.
 *
 * Free and instant on purpose: no repo, no Vercel, no onboard.js and no AI. Nothing here is saved,
 * exported or carried over. The REAL layer is `leadSitePatch` / `leadFacts` (lib/leadFacts.ts, the
 * same definition conversion uses), so the preview shows exactly what would carry. Everything this
 * file adds on top is preview-only:
 *   - every service gets a page (one mock service page, opened with that service's name), and every
 *     town gets a town page, whatever the local SEO gates would say about a real client;
 *   - the service and town page intros (S66, S68) and "Ask us about {service}." (S64);
 *   - the lead's photos, hotlinked from their own site (never downloaded here).
 *
 * The Studio's own merge (`effectiveContent`) does the rest, so a preset's sample identity, rating,
 * badges, stats and eyebrow never show as the lead's (Q4: claims hidden unless theirs). The few
 * claims left in the preset's prose (a founding year, a certification, "24/7") are cut by
 * `stripClaims` below unless the lead's own facts back them.
 */
import { serviceSlug, townSlugs } from '@jdd/schema';
import type { SiteContent } from '@/data/site';
import { presetFor, VERTICALS } from '@/lib/verticals';
import { effectiveContent } from '@/lib/effectiveContent';
import { fillImagePlaceholders, placeholdersFor } from '@/data/image-placeholders';
import { establishedYear, leadFacts, leadSitePatch, reviewComplete } from '@/lib/leadFacts';
import { LEAD_TRADE_VERTICALS, type LeadTrade, type LeadTradeVertical, type QueuedLead } from '@/lib/leadTypes';
import { PREVIEW } from '@/lib/lead-sales-ui-copy';
import { primaryCity } from '@/lib/serviceLinks';
import { PREVIEW_PLACEHOLDER_COPY } from '@/lib/preview-placeholder-copy';
import { SOCIAL_PLATFORM_LABEL, type SocialPlatform } from '@/lib/leadSocialPages';

export const DEFAULT_PREVIEW_VERTICAL: LeadTradeVertical = 'hvac';

const TRADE_VERTICALS = VERTICALS.filter((v) => (LEAD_TRADE_VERTICALS as readonly string[]).includes(v.id));

/**
 * The trade chips a lead shows: its own, or, for a lead from before chips, its free-text `trade`
 * read as one chip (a template's name or id, else a typed trade). Read only: nothing is saved until
 * the operator changes a chip. The Business tab and the preview both read chips through this, so a
 * lead whose old trade says "Plumbing" shows the Plumbing chip AND previews as plumbing.
 */
export function chipsFor(lead: Pick<QueuedLead, 'trades' | 'trade'>): LeadTrade[] {
  if (lead.trades) return lead.trades;
  const raw = (lead.trade ?? '').trim();
  if (!raw) return [];
  const v = TRADE_VERTICALS.find((c) => c.label.toLowerCase() === raw.toLowerCase() || c.id === raw.toLowerCase());
  return [v ? { kind: 'vertical', id: v.id as LeadTradeVertical } : { kind: 'custom', label: raw }];
}

/** The template a lead previews as: the first trade chip that has one, else HVAC (Q3). */
export function previewVertical(lead: Pick<QueuedLead, 'trades' | 'trade'>): LeadTradeVertical {
  for (const t of chipsFor(lead)) {
    if (t?.kind === 'vertical' && (LEAD_TRADE_VERTICALS as readonly string[]).includes(t.id)) return t.id;
  }
  return DEFAULT_PREVIEW_VERTICAL;
}

/** The label a vertical goes by ("HVAC", "Lawn Care"). */
export function verticalLabel(id: string): string {
  return VERTICALS.find((v) => v.id === id)?.label ?? id;
}

/** "Kissimmee, FL" → "Kissimmee": the site names a town the way a visitor says it. */
export function townName(raw: string): string {
  const s = raw.replace(/\s+/g, ' ').trim();
  const m = /^(.*?),\s*[A-Za-z]{2}(\s+\d{5}(-\d{4})?)?$/.exec(s);
  return (m ? m[1] : s).trim();
}

/** A service name inside a sentence: lowercased, except a word in capitals (AC, HVAC), the same
 *  rule as the town pages' "About our {service} service". */
export function inSentence(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => (/[A-Z]{2,}/.test(w) && w === w.toUpperCase() ? w : w.toLowerCase()))
    .join(' ');
}

const norm = (s: string) => s.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Preset prose that states a fact about the business: a year, a count of years, a certification,
 * a licence or insurance, 24/7 cover, a rating. A sentence (or list item) carrying one is cut unless
 * the lead backs it; a founding year the lead has is put in place of the preset's.
 */
const CLAIM = /(\bsince (19|20)\d\d|\b\d+\+? years?\b|\b\d+-year\b|\byears serving|\bnate\b|\bcertified|\b24\/7|\d\.\d\s*★|★|\bverified reviews?|\bprice-lock|\bguarantee|\bwarranty|\b100%|\$\d|\b(veteran|family|woman|women|minority|locally)[- ]owned\b|\bowner[- ]operated\b)/i;
/**
 * Speed and availability promises, kept off the mock service page's About placeholder (2026-11-15).
 * Narrower than a change to CLAIM: the home page's own preset lines are Xander's call (flagged).
 */
const AVAILABILITY = /\bsame[- ]day\b|\bemergency\b|\btoday\b|\bfree\b|\bfast\b|\bquick|\baround the clock\b|\banytime\b/i;
/** Licence claims: kept only when the lead has a licence on file. */
const LICENCE = /\blicensed\b/i;
/** Insurance claims: always cut. A licence says nothing about insurance, and a lead has no
 *  insurance fact (only a client's intake tick, extensions.insured, does; 2026-11-14). */
const INSURED = /\binsured\b/i;

function stripText(text: string, year: string, town: string, licensed: boolean): string {
  const withTown = town ? text.replace(/\byour city(['’]s)?/gi, (_m, s) => `${town}${s ?? ''}`) : text;
  const sentences = withTown.match(/[^.!?]+[.!?]*\s*/g) ?? [withTown];
  return sentences
    .map((s) => {
      if (year && /\bsince (19|20)\d\d\b/i.test(s)) return s.replace(/\bsince (19|20)\d\d\b/i, `since ${year}`);
      return CLAIM.test(s) || INSURED.test(s) || (!licensed && LICENCE.test(s)) ? '' : s;
    })
    .join('')
    .trim();
}

/** Cut preset claims from the marketing prose. Brand, reviews, services and routing are left alone. */
export function stripClaims(content: SiteContent, opts: { year: string; town: string; licensed: boolean }): SiteContent {
  const c = JSON.parse(JSON.stringify(content)) as SiteContent & Record<string, unknown>;
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return stripText(v, opts.year, opts.town, opts.licensed);
    if (Array.isArray(v)) {
      return v.map(walk).filter((x) => x !== '');
    }
    if (v && typeof v === 'object') {
      const o: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) o[k] = walk(x);
      return o;
    }
    return v;
  };
  // Every section of template prose. The footer, FAQ, trust strip and services intro were found
  // in the 2026-11-14 click-through ("Licensed plumbing contractor … 24/7 emergency response" in
  // the footer). Service cards are cut in buildLeadPreview, which knows their names.
  const PROSE = ['announcement', 'hero', 'about', 'finalCta', 'cta', 'contact', 'trust', 'faq', 'footer'] as const;
  for (const key of PROSE) {
    if (c[key] !== undefined) c[key] = walk(c[key]) as never;
  }
  const services = c.services as unknown as Record<string, unknown> | undefined;
  if (services) {
    for (const [k, v] of Object.entries(services)) if (typeof v === 'string') services[k] = walk(v);
  }
  // Pillars and FAQ entries are cards: a card whose title or text made a claim goes whole.
  const about = c.about as { pillars?: { t?: string; d?: string }[] } | undefined;
  if (about?.pillars) about.pillars = about.pillars.filter((p) => p.t && p.d);
  const faq = c.faq as { items?: { q?: string; a?: string }[] } | undefined;
  if (faq?.items) faq.items = faq.items.filter((f) => f.q && f.a);
  return c;
}

export interface PreviewService {
  name: string;
  slug: string;
  /** True when the lead has it (typed or scanned); false for the template's own services. */
  real: boolean;
}

export interface PreviewTown {
  town: string;
  slug: string;
}

export interface LeadPreview {
  vertical: LeadTradeVertical;
  templateLabel: string;
  /** Preview-only content. Never saved, exported or carried over. */
  content: SiteContent;
  services: PreviewService[];
  towns: PreviewTown[];
  counts: { facts: number; photos: number; reviews: number; towns: number; services: number };
  /** The Unsplash photo in the hero, when the lead has no photos of its own: the preview credits it. */
  stockPhoto: QueuedLead['stockPhoto'] | null;
}

/** The footers' own profile kinds; the card's other platforms show under their own name. */
const PROFILE_KIND: Partial<Record<SocialPlatform, 'facebook' | 'instagram' | 'yelp' | 'google' | 'nextdoor' | 'linkedin' | 'youtube' | 'tiktok' | 'x'>> = {
  facebook: 'facebook', instagram: 'instagram', yelp: 'yelp', google: 'google', nextdoor: 'nextdoor',
  // Kinds of their own since @jdd/schema v1.39.0 (2026-11-17); they used to show as "other".
  linkedin: 'linkedin', youtube: 'youtube', tiktok: 'tiktok', x: 'x',
};

/** The lead card's social pages as the site's profiles (extensions.profiles), for the preview only. */
export function previewProfiles(lead: Pick<QueuedLead, 'socialPages'>): { kind: string; url: string; label?: string }[] {
  return (lead.socialPages ?? []).map((p) => {
    const kind = PROFILE_KIND[p.platform];
    return kind ? { kind, url: p.url } : { kind: 'other', url: p.url, label: SOCIAL_PLATFORM_LABEL[p.platform] };
  });
}

/**
 * The plan a lead previews on: the one picked for it, else the template's own (Growth). An export
 * stamps the client's plan on `_meta.selectedPlan` (withPlan, seedClientFolder), and every catalog
 * form reads it: email mode on Starter (a required message box, "Send", "Tell us what you need", no
 * AI-call consent), phone mode otherwise. Until 2026-11-21 the preview never stamped it, so a lead
 * with Starter picked previewed Growth's forms.
 */
export function previewPlan(lead: Pick<QueuedLead, 'planInterest'>): 'website' | 'starter' | 'growth' | 'enterprise' {
  const p = lead.planInterest;
  return p === 'website' || p === 'starter' || p === 'growth' || p === 'enterprise' ? p : 'growth';
}

export function buildLeadPreview(lead: QueuedLead): LeadPreview {
  const vertical = previewVertical(lead);
  const preset = presetFor(vertical);
  const view = leadFacts(lead);
  const { facts } = view;

  // The real layer, as conversion would write it, less what this file places itself.
  const patch = leadSitePatch(lead);
  delete patch['services.items'];
  delete patch['extensions.serviceArea'];
  delete patch['testimonials.items'];

  const name = facts.name?.value ?? '';
  const mainRaw = facts.mainTown?.value ?? '';
  const townList: string[] = [];
  for (const t of [mainRaw, ...view.serviceTowns.map((f) => f.value)].map(townName).filter(Boolean)) {
    if (!townList.some((x) => x.toLowerCase() === t.toLowerCase())) townList.push(t);
  }
  const mainTown = townList[0] ?? '';
  if (townList.length) patch['extensions.serviceArea'] = townList;

  // Reviews: complete and ticked only, with their own stars (none when none were given).
  const reviews = view.reviews.filter(reviewComplete);
  const items = reviews.map((r) => ({
    q: r.q,
    a: r.a,
    r: '',
    company: null,
    stars: typeof r.stars === 'number' && r.stars > 0 ? r.stars : 0,
    source: r.source,
    sourceUrl: r.sourceUrl ?? '',
    date: r.date ?? '',
    town: townList.find((t) => t.toLowerCase() === townName(r.town ?? '').toLowerCase()) ?? '',
  }));
  if (items.length) patch['testimonials.items'] = items;

  // The footer's social icons (2026-11-18): the social pages on the lead card, linking to them, and
  // none when there are none. Preview only: leadSitePatch doesn't carry them to the client's site.
  patch['extensions.profiles'] = previewProfiles(lead);

  let content = effectiveContent(vertical, null, null, patch);
  content = { ...content, _meta: { ...content._meta, selectedPlan: previewPlan(lead) } } as SiteContent;
  const year = facts.established ? establishedYear(facts.established.value) : '';
  content = stripClaims(content, { year, town: mainTown, licensed: Boolean(facts.license) });

  // Services: the lead's, each keeping a matching template card's words, else S64.
  const presetItems = (preset.services?.items ?? []) as unknown as Record<string, unknown>[];
  const leadServices = view.services.map((f) => f.value);
  const taken: string[] = [];
  const base: Record<string, unknown>[] = leadServices.length
    ? leadServices.map((t) => {
        const match = presetItems.find((p) => {
          const a = norm(String(p.t ?? ''));
          const b = norm(t);
          return a === b || a.startsWith(`${b} `) || b.startsWith(`${a} `);
        });
        return { ...(match ?? { d: PREVIEW.askAbout(t), tag: '', image: null, priceFrom: null }), t, slug: undefined, page: undefined };
      })
    : presetItems
        // A template service named for a claim ("24/7 Emergency Service") isn't offered as theirs.
        .filter((p) => !CLAIM.test(String(p.t ?? '')))
        .map((p) => ({ ...p, slug: undefined, page: undefined }));
  const phone = content.brand?.phone ?? '';
  const serviceItems = base.map((item, i) => {
    const slug = serviceSlug({ t: item.t }, taken);
    taken.push(slug);
    const t = String(item.t ?? '');
    // A template card's words, less any claim ("24/7 emergency tarping"); nothing left, S64.
    item.d = stripText(String(item.d ?? ''), year, mainTown, Boolean(facts.license)) || PREVIEW.askAbout(t);
    const intro = name && phone ? PREVIEW.serviceIntro(name, inSentence(t), mainTown, phone) : '';
    return { ...item, t, n: String(i + 1).padStart(2, '0'), slug, ...(intro ? { page: { intro } } : {}) };
  });
  content = {
    ...content,
    services: { ...content.services, items: serviceItems as unknown as SiteContent['services']['items'] },
  };
  const services: PreviewService[] = serviceItems.map((s) => ({ name: String(s.t), slug: s.slug, real: leadServices.length > 0 }));

  // Towns: every town but the main city gets a page, with the S68 intro. The main city links home
  // (L4), from the Areas page and the computer Areas menu alike, so it never gets a mock town page.
  const slugs = townSlugs(content);
  const area = (content.extensions?.serviceArea ?? []) as string[];
  const home = primaryCity(content).toLowerCase();
  const towns: PreviewTown[] = area
    .map((town, i) => ({ town, slug: slugs[i] }))
    .filter((t) => t.town.toLowerCase() !== home);
  const areaCopy: Record<string, { intro: string }> = {};
  if (name && phone) for (const t of towns) areaCopy[t.slug] = { intro: PREVIEW.townIntro(name, t.town, phone) };

  // Their photos, hotlinked: the hero first, then the about picture.
  const photos = view.photos;
  if (photos.length) {
    content = {
      ...content,
      images: {
        ...content.images,
        hero: { ...content.images?.hero, portrait: photos[0].url, slides: photos.slice(0, 3).map((p) => ({ url: p.url, alt: p.alt })) },
        about: { ...content.images?.about, ...(photos[1] ? { feature: photos[1].url } : {}) },
      } as SiteContent['images'],
    };
  } else if (lead.stockPhoto?.url) {
    // No photos of their own: the Unsplash photo picked for their trade (lib/stockPhotos.ts), in the
    // hero only, credited in the preview. Preview only: never a client's image.
    const sp = lead.stockPhoto;
    content = {
      ...content,
      images: {
        ...content.images,
        hero: { ...content.images?.hero, portrait: sp.url, slides: [{ url: sp.url, alt: sp.alt }] },
      } as SiteContent['images'],
    };
  }
  // Photos chosen per section in the board's Site preview (2026-11-18, lib/leadPreviewPhotos.ts):
  // each wins over the lead's scanned photos, the Unsplash pick and the placeholder, for its
  // section only. Preview only.
  const chosen = lead.previewPhotos ?? {};
  if (Object.keys(chosen).length) {
    const images = { ...content.images } as SiteContent['images'];
    if (chosen.hero) images.hero = { ...images.hero, portrait: chosen.hero.url, slides: [{ url: chosen.hero.url, alt: '' }] };
    if (chosen.about) images.about = { ...images.about, feature: chosen.about.url };
    // The two logos (2026-11-21): the monogram in the nav, the wordmark in the footer, the fields
    // the intake's Photos step fills (lib/photo-places.ts). The templates' own fallbacks do the rest.
    if (chosen.monogram) images.nav = { ...images.nav, logoImage: chosen.monogram.url };
    if (chosen.logo) images.footer = { ...images.footer, logoImage: chosen.logo.url };
    const items = ((content.services?.items ?? []) as unknown as Record<string, unknown>[]).map((it) => {
      const own = chosen[`service:${String(it.slug ?? '')}`];
      return own ? { ...it, image: { url: own.url, alt: String(it.t ?? '') } } : it;
    });
    content = { ...content, images, services: { ...content.services, items: items as unknown as SiteContent['services']['items'] } };
  }
  content = fillImagePlaceholders(content, vertical).content;

  // The mock service and town pages, filled from the template (Xander, 2026-11-15, option A: no
  // new words). A service page gets the preset's own questions (claim-filtered above), the trade's
  // placeholder photos, the lead's towns, and its card line as About; a town page gets the photos.
  // The questions are about the trade, not one service, and the photos are topical stock, alt
  // and all. Preview-only, like everything here: never saved, exported or carried over.
  const faq = ((content.faq?.items ?? []) as { q?: string; a?: string }[])
    .filter((f) => f.q && f.a)
    .map((f) => ({ q: String(f.q), a: String(f.a) }))
    .slice(0, 5);
  const stock = placeholdersFor(vertical).serviceImages;
  const photoAt = (i: number) => (stock.length ? [stock[i % stock.length]] : []);
  // Placeholder copy for the blocks no preset fills (option B, B1 to B50, approved 2026-11-15).
  const copy = PREVIEW_PLACEHOLDER_COPY[vertical];
  const filled = (content.services?.items ?? []).map((raw) => {
    const item = raw as unknown as Record<string, unknown> & { page?: Record<string, unknown> };
    const page = item.page ?? {};
    const has = (v: unknown) => Array.isArray(v) && v.length > 0;
    // About: the card line, then the trade's paragraph (B). The paragraph alone when the line is
    // only "Ask us about…" (S64), or promises speed or availability ("Emergency same-day service
    // available.").
    const line = String(item.d ?? '');
    const usable = line !== '' && line !== PREVIEW.askAbout(String(item.t ?? '')) && !AVAILABILITY.test(line);
    const body = has(page.body) ? page.body : usable ? [line, copy.about] : [copy.about];
    // What's included, Signs it's time to call, What to expect: the trade's own placeholder (B),
    // only where the service has nothing for the block.
    const included = has(item.included) ? {} : { included: copy.included.map((x) => x.t), includedNotes: copy.included.map((x) => x.note) };
    const signs = has(item.typicalJobs) ? {} : { typicalJobs: copy.signs.map((x) => x.t), signNotes: copy.signs.map((x) => x.note) };
    return {
      ...item,
      ...('included' in included ? { included: included.included } : {}),
      ...('typicalJobs' in signs ? { typicalJobs: signs.typicalJobs } : {}),
      areas: has(item.areas) ? item.areas : area,
      page: {
        ...page,
        body,
        faq: has(page.faq) ? page.faq : faq,
        ...('includedNotes' in included ? { includedNotes: included.includedNotes } : {}),
        ...('signNotes' in signs ? { signNotes: signs.signNotes } : {}),
        expect: has(page.expect) ? page.expect : copy.expect,
      },
    };
  });
  const placeholderJobs = [
    ...services.flatMap((s, i) => [...photoAt(i), ...photoAt(i + 1)].map((im) => ({ t: '', service: s.slug, image: { url: im.url, alt: im.alt } }))),
    ...towns.flatMap((t, i) => [...photoAt(i), ...photoAt(i + 2)].map((im) => ({ t: '', town: t.town, image: { url: im.url, alt: im.alt } }))),
  ];
  content = {
    ...content,
    services: { ...content.services, items: filled as unknown as SiteContent['services']['items'] },
    work: { ...content.work, projects: [...(content.work?.projects ?? []), ...placeholderJobs] as SiteContent['work']['projects'] },
  };

  const nav = [
    { label: 'Home', href: '/' },
    { label: 'Services', href: '/services' },
    ...(towns.length ? [{ label: PREVIEW.areas, href: '/areas' }] : []),
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' },
  ];
  content = {
    ...content,
    nav,
    servicePages: services.map((s) => s.slug),
    // Every town gets a page for each service (Xander, 2026-11-18): the preview shows prospects where
    // their site can grow. On a real site these come only from Search Growth, so the preview marks
    // them (LeadSitePreview's note). Preview only: none of this reaches an export or the lead's record.
    areaPages: towns.map((t) => ({ town: t.town, slug: t.slug, spokes: services.map((s) => s.slug) })),
    // A spoke's intro is the town's own S68 line, unchanged.
    areaCopy: Object.fromEntries(
      Object.entries(areaCopy).map(([slug, c]) => [slug, { ...c, spokes: Object.fromEntries(services.map((s) => [s.slug, { intro: c.intro }])) }]),
    ),
  } as SiteContent;

  const factCount = Object.keys(facts).length + view.serviceTowns.length + view.services.length;
  return {
    vertical,
    templateLabel: verticalLabel(vertical),
    content,
    services,
    towns,
    // No credit once the hero shows a photo chosen for it (2026-11-18): the stock photo isn't shown.
    stockPhoto: photos.length || lead.previewPhotos?.hero ? null : lead.stockPhoto ?? null,
    counts: { facts: factCount, photos: photos.length, reviews: items.length, towns: townList.length, services: leadServices.length },
  };
}
