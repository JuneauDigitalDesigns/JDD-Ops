// Image placeholders for the studio build catalog — and for export.
//
// Stock fills ONE place: the home hero, while the client has no photo of their own (Xander,
// 2026-12-20, "Hero only, labelled"; Intake › Photos keeps it on Still to do). Every other photo
// place (the About photo, each service's photo, the owner, the crew or truck, the jobs, the review
// photos) is the client's or nothing, and a section draws no photo without one. Stock a previous
// run wrote in any of those is taken out here. Until 2026-12-20 this filled the About photo and
// every service photo too, and the Studio preview added five invented jobs (`includeWork`, now
// ignored); the sample sets stay below so sampleProjects.ts can still catch one that leaked.
//
// THE HERO STAND-IN SHIPS. The build preview and the exported repo both run through this
// transform, so the preview and the deployed site agree. Every slot filled here is reported back in
// `filled` and recorded at `_meta.placeholder_images` by the export route, so a placeholder stays
// distinguishable from a real client photo — and so a later re-export re-evaluates it instead of
// mistaking it for one.
//
// The demo sites (lib/sampleShowcase.ts: the HVAC trade mockup and the e2e test sites, Xander,
// 2026-12-20) pass `sample: true` and keep the old fill: stock in the About photo and every service
// photo, and the sample jobs, wherever nothing was given. Those ship to the demo's repo, recorded in
// `filled` like the hero, so a demo promoted into a client loses them at the client's first export.
//
// The hero, and review photos, as before (Xander, 2026-11-19, Intake › Photos):
//   · the hero: once one slide is the client's, the rotation is the client's photos only, and a
//     stand-in portrait gives way to the first of them;
//   · review photos: never stock. A stranger's face beside a real, named review is an invented
//     photo; without one the review sections draw the reviewer's initials. A previous run's stock
//     headshots are taken out.
//
// A slot becomes "real" when the user sets an image in the BrandDrawer (a
// present, non-picsum value not carried over from a previous placeholder run),
// which this transform then leaves untouched.
//
// All URLs below were fetched from Unsplash's public search API and verified to
// return HTTP 200. They are free `images.unsplash.com` photos (no Unsplash+),
// hotlinked like the presets' existing picsum images. To swap in different photos,
// just edit the id in `img()` / `avatar()` — the shape is a plain table.

import type { SiteContent, Project } from '@/data/site';
import type { VerticalId } from '@/lib/verticals';
import { isPresent } from '@/lib/merge';

type Img = { url: string; alt: string };

/** Build a stable, cropped Unsplash CDN URL for a content image. */
const img = (id: string, alt: string): Img => ({
  url: `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`,
  alt,
});

/** Build a square Unsplash CDN URL for a testimonial avatar. */
const avatar = (id: string): string =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=200&h=200&q=80`;

export type PreviewImageSet = {
  heroSlides: Img[];        // fills images.hero.slides
  aboutFeature: Img;        // fills images.about.feature
  serviceImages: Img[];     // cycled across services.items[].image
  workProjects: Project[];  // injected wholesale when work.projects is empty
};

// Shared, vertical-agnostic headshots for testimonial avatars.
export const PLACEHOLDER_AVATARS: string[] = [
  avatar('1580489944761-15a19d654956'),
  avatar('1506863530036-1efeddceb993'),
  avatar('1438761681033-6461ffad8d80'),
];

// Each vertical draws from four verified topical photos (A–D), reused across
// hero / about / services / work so a section shows distinct images.
export const PREVIEW_PLACEHOLDERS: Record<VerticalId, PreviewImageSet> = {
  hvac: {
    // Alts rewritten against research section 4's shot list (photography.md section 3): every
    // string is honest that this is topical stock, not the client's own crew. Ids unchanged -
    // they are the four verified HVAC photos the entry already shipped, re-confirmed 200.
    heroSlides: [
      img('1615309662243-70f6df917b59', 'HVAC technician servicing an outdoor system (topical stock, not the client\'s own crew)'),
      img('1718203862467-c33159fdc504', 'Air conditioning unit being installed (topical stock, not the client\'s own crew)'),
    ],
    aboutFeature: img('1698479603408-1a66a6d9e80f', 'An HVAC team on the job (topical stock, not the client\'s own team)'),
    serviceImages: [
      img('1615309662243-70f6df917b59', 'Heating and cooling service call (topical stock)'),
      img('1718203862467-c33159fdc504', 'Air conditioning installation (topical stock)'),
      img('1698479603408-1a66a6d9e80f', 'System maintenance visit (topical stock)'),
      img('1614447413576-b346c641c128', 'Ductwork and indoor air quality (topical stock)'),
    ],
    workProjects: [
      { t: 'Full System Replacement', loc: 'Riverside, CA', yr: '2024', scope: 'Install', size: '3-ton heat pump', caption: 'Complete HVAC changeout', image: img('1614447413576-b346c641c128', 'New HVAC system installed') },
      { t: 'Emergency Furnace Repair', loc: 'Fontana, CA', yr: '2024', scope: 'Repair', size: 'Same-day service', caption: 'Winter no-heat call', image: img('1615309662243-70f6df917b59', 'Furnace repair in progress') },
      { t: 'Ductwork Overhaul', loc: 'Ontario, CA', yr: '2023', scope: 'Ductwork', size: '2,400 sq ft home', caption: 'Full duct replacement & sealing', image: img('1718203862467-c33159fdc504', 'Ductwork replacement') },
      { t: 'Heat Pump Upgrade', loc: 'Rancho Cucamonga, CA', yr: '2023', scope: 'Install', size: 'Dual-zone', caption: 'High-efficiency heat pump', image: img('1698479603408-1a66a6d9e80f', 'Heat pump upgrade') },
      { t: 'Seasonal Maintenance Plan', loc: 'Chino, CA', yr: '2023', scope: 'Maintenance', size: 'Annual contract', caption: 'Pre-season tune-up', image: img('1614447413576-b346c641c128', 'HVAC maintenance visit') },
    ],
  },
  roofing: {
    heroSlides: [
      img('1635424824849-1b09bdcc55b1', 'Roofers installing shingles'),
      img('1643225523483-e2c434191bba', 'New roof on a home'),
    ],
    aboutFeature: img('1635424709845-3a85ad5e1f5e', 'Roofing crew at work'),
    serviceImages: [
      img('1635424824849-1b09bdcc55b1', 'Roof replacement'),
      img('1643225523483-e2c434191bba', 'Shingle installation'),
      img('1635424709845-3a85ad5e1f5e', 'Roof repair'),
      img('1726589004565-bedfba94d3a2', 'Roof inspection'),
    ],
    workProjects: [
      { t: 'Complete Roof Replacement', loc: 'Austin, TX', yr: '2024', scope: 'Re-roof', size: '2,800 sq ft', caption: 'Architectural shingle tear-off & install', image: img('1726589004565-bedfba94d3a2', 'Completed roof replacement') },
      { t: 'Storm Damage Restoration', loc: 'Round Rock, TX', yr: '2024', scope: 'Repair', size: 'Insurance claim', caption: 'Hail impact restoration', image: img('1635424824849-1b09bdcc55b1', 'Storm damage roof repair') },
      { t: 'Metal Roof Install', loc: 'Cedar Park, TX', yr: '2023', scope: 'Install', size: 'Standing seam', caption: '40-year standing-seam system', image: img('1643225523483-e2c434191bba', 'Metal roof installation') },
      { t: 'Gutter & Fascia Replacement', loc: 'Pflugerville, TX', yr: '2023', scope: 'Exterior', size: 'Full perimeter', caption: 'Seamless gutter system', image: img('1635424709845-3a85ad5e1f5e', 'Gutter replacement') },
      { t: 'Flat Roof Recoat', loc: 'Georgetown, TX', yr: '2022', scope: 'Commercial', size: '6,000 sq ft', caption: 'TPO membrane recoat', image: img('1726589004565-bedfba94d3a2', 'Flat roof recoat') },
    ],
  },
  plumbing: {
    heroSlides: [
      img('1676210134188-4c05dd172f89', 'Plumber working on pipes'),
      img('1542013936693-884638332954', 'Plumbing repair under sink'),
    ],
    aboutFeature: img('1558618666-fcd25c85cd64', 'Plumbing service call'),
    serviceImages: [
      img('1676210134188-4c05dd172f89', 'Pipe repair'),
      img('1542013936693-884638332954', 'Fixture installation'),
      img('1558618666-fcd25c85cd64', 'Bathroom plumbing'),
      img('1676210133055-eab6ef033ce3', 'Water heater service'),
    ],
    workProjects: [
      { t: 'Whole-Home Repipe', loc: 'Denver, CO', yr: '2024', scope: 'Repipe', size: 'PEX, 3 bath', caption: 'Copper-to-PEX conversion', image: img('1676210133055-eab6ef033ce3', 'Whole-home repipe') },
      { t: 'Tankless Water Heater Swap', loc: 'Aurora, CO', yr: '2024', scope: 'Install', size: 'On-demand unit', caption: 'Tankless upgrade', image: img('1676210134188-4c05dd172f89', 'Tankless water heater install') },
      { t: 'Sewer Line Replacement', loc: 'Lakewood, CO', yr: '2023', scope: 'Excavation', size: '60 ft run', caption: 'Trenchless sewer repair', image: img('1542013936693-884638332954', 'Sewer line replacement') },
      { t: 'Bathroom Remodel Rough-In', loc: 'Littleton, CO', yr: '2023', scope: 'Remodel', size: 'Full bath', caption: 'New supply & drain lines', image: img('1558618666-fcd25c85cd64', 'Bathroom plumbing rough-in') },
      { t: 'Slab Leak Repair', loc: 'Centennial, CO', yr: '2022', scope: 'Repair', size: 'Emergency', caption: 'Located & repaired slab leak', image: img('1676210133055-eab6ef033ce3', 'Slab leak repair') },
    ],
  },
  'lawn-care': {
    heroSlides: [
      img('1558904541-efa843a96f01', 'Freshly mowed green lawn'),
      img('1458245201577-fc8a130b8829', 'Landscaped garden beds'),
    ],
    aboutFeature: img('1734303023491-db8037a21f09', 'Lawn care crew at work'),
    serviceImages: [
      img('1558904541-efa843a96f01', 'Lawn mowing'),
      img('1458245201577-fc8a130b8829', 'Garden landscaping'),
      img('1734303023491-db8037a21f09', 'Seasonal maintenance'),
      img('1605117882932-f9e32b03fea9', 'Irrigation and sod'),
    ],
    workProjects: [
      { t: 'Full Yard Renovation', loc: 'Raleigh, NC', yr: '2024', scope: 'Landscape', size: 'Quarter acre', caption: 'Sod, beds & irrigation', image: img('1605117882932-f9e32b03fea9', 'Renovated yard') },
      { t: 'Seasonal Maintenance Program', loc: 'Cary, NC', yr: '2024', scope: 'Maintenance', size: 'Weekly service', caption: 'Year-round lawn health', image: img('1558904541-efa843a96f01', 'Maintained lawn') },
      { t: 'Irrigation System Install', loc: 'Durham, NC', yr: '2023', scope: 'Irrigation', size: '6-zone system', caption: 'Smart controller setup', image: img('1458245201577-fc8a130b8829', 'Irrigation install') },
      { t: 'Hardscape & Patio Build', loc: 'Apex, NC', yr: '2023', scope: 'Hardscape', size: '400 sq ft paver patio', caption: 'Paver patio & retaining wall', image: img('1734303023491-db8037a21f09', 'Paver patio build') },
      { t: 'Tree & Shrub Care Program', loc: 'Morrisville, NC', yr: '2022', scope: 'Maintenance', size: 'Full property', caption: 'Seasonal pruning & feeding', image: img('1605117882932-f9e32b03fea9', 'Tree and shrub care') },
    ],
  },
  'car-detailing': {
    heroSlides: [
      img('1567808291548-fc3ee04dbcf0', 'Car being detailed'),
      img('1508974239320-0a029497e820', 'Glossy detailed car exterior'),
    ],
    aboutFeature: img('1485291571150-772bcfc10da5', 'Detailer polishing a car'),
    serviceImages: [
      img('1567808291548-fc3ee04dbcf0', 'Exterior detail'),
      img('1508974239320-0a029497e820', 'Paint correction'),
      img('1485291571150-772bcfc10da5', 'Interior detail'),
      img('1633014041037-f5446fb4ce99', 'Ceramic coating'),
    ],
    workProjects: [
      { t: 'Full Ceramic Coating', loc: 'Scottsdale, AZ', yr: '2024', scope: 'Coating', size: '9H, 5-year', caption: 'Paint correction + ceramic', image: img('1633014041037-f5446fb4ce99', 'Ceramic-coated car') },
      { t: 'Interior Deep Detail', loc: 'Tempe, AZ', yr: '2024', scope: 'Interior', size: 'Full restoration', caption: 'Steam & leather recondition', image: img('1567808291548-fc3ee04dbcf0', 'Interior detailing') },
      { t: 'Two-Stage Paint Correction', loc: 'Mesa, AZ', yr: '2023', scope: 'Correction', size: 'Full exterior', caption: 'Swirl & scratch removal', image: img('1508974239320-0a029497e820', 'Corrected paint finish') },
      { t: 'Show Car Prep Detail', loc: 'Chandler, AZ', yr: '2023', scope: 'Detail', size: 'Concours-level', caption: 'Full show-ready detail', image: img('1485291571150-772bcfc10da5', 'Show car detail') },
      { t: 'Fleet Wash Program', loc: 'Gilbert, AZ', yr: '2022', scope: 'Fleet', size: '12-vehicle fleet', caption: 'Recurring fleet maintenance', image: img('1567808291548-fc3ee04dbcf0', 'Fleet vehicle wash') },
    ],
  },
  // Pressure washing (2026-11-18). Four real Unsplash photos of pressure washing, each looked at:
  // a sidewalk, a paved plaza, stadium seating and a bridge sidewalk. Unsplash has no photo of a house
  // being soft washed, so W65's alts could not honestly go on any of them. These alts describe what
  // each photo shows; Xander approved them word for word on 2026-11-18. No sample job cards:
  // the other trades' invented projects are not repeated here.
  'pressure-washing': {
    heroSlides: [
      img('1724026822916-3da5df1260f8', "A crew pressure washing a paved plaza (topical stock, not the client's own crew)"),
      img('1677956787377-a0f32c0974af', "A worker pressure washing a sidewalk (topical stock, not the client's own crew)"),
    ],
    aboutFeature: img('1677956787377-a0f32c0974af', "A worker pressure washing a sidewalk (topical stock, not the client's own crew)"),
    serviceImages: [
      img('1724026822916-3da5df1260f8', "A crew pressure washing a paved plaza (topical stock, not the client's own crew)"),
      img('1677956787377-a0f32c0974af', "A worker pressure washing a sidewalk (topical stock, not the client's own crew)"),
      img('1774031159721-aec9230f38db', 'A worker pressure washing stadium seating (topical stock)'),
      img('1741394556992-b2a082d157d5', 'A worker washing a bridge sidewalk (topical stock)'),
    ],
    workProjects: [],
  },
  health: {
    heroSlides: [
      img('1600334089648-b0d9d3028eb2', 'Calm spa and wellness space'),
      img('1544843776-7c98a52e08a4', 'Wellness treatment room'),
    ],
    aboutFeature: img('1488345979593-09db0f85545f', 'Wellness and relaxation'),
    serviceImages: [
      img('1600334089648-b0d9d3028eb2', 'Wellness treatment'),
      img('1544843776-7c98a52e08a4', 'Spa services'),
      img('1488345979593-09db0f85545f', 'Relaxation therapy'),
      img('1583417267826-aebc4d1542e1', 'Health & wellness care'),
    ],
    workProjects: [
      { t: 'Signature Wellness Program', loc: 'Portland, OR', yr: '2024', scope: 'Program', size: '12-week plan', caption: 'Personalized care plan', image: img('1583417267826-aebc4d1542e1', 'Wellness program session') },
      { t: 'Treatment Suite Launch', loc: 'Beaverton, OR', yr: '2024', scope: 'Facility', size: 'New suite', caption: 'Relaxation-first redesign', image: img('1600334089648-b0d9d3028eb2', 'New treatment suite') },
      { t: 'Group Wellness Retreat', loc: 'Lake Oswego, OR', yr: '2023', scope: 'Event', size: '20 guests', caption: 'Restorative weekend', image: img('1544843776-7c98a52e08a4', 'Wellness retreat') },
      { t: 'Corporate Wellness Series', loc: 'Hillsboro, OR', yr: '2023', scope: 'Program', size: '8-week series', caption: 'On-site workplace wellness', image: img('1488345979593-09db0f85545f', 'Corporate wellness session') },
      { t: 'Therapeutic Massage Package', loc: 'Tigard, OR', yr: '2022', scope: 'Treatment', size: 'Monthly plan', caption: 'Recovery-focused bodywork', image: img('1600334089648-b0d9d3028eb2', 'Therapeutic massage') },
    ],
  },
};

/**
 * The curated placeholder set for a vertical id, falling back to HVAC when the id is
 * unknown to this client bundle (a custom vertical, before that data is threaded through
 * as a prop — see lib/verticals-registry.ts for the server-only full registry). Named so
 * every lookup goes through one guarded place instead of repeating the ?? fallback.
 */
export function placeholdersFor(vertical: VerticalId): PreviewImageSet {
  return PREVIEW_PLACEHOLDERS[vertical] ?? PREVIEW_PLACEHOLDERS.hvac;
}

/**
 * The trade whose stock a site gets: the business's own industry (`_meta.industry`, an id such as
 * "car-detailing" or a label such as "Car Detailing"), else the template's. Templates are
 * industry-agnostic since 2026-12-16, so the template's trade says nothing about the business: an
 * HVAC company on a template first drawn for car detailing got car photos until 2026-12-20.
 */
export function stockVerticalFor(content: { _meta?: { industry?: unknown } } | null | undefined, templateVertical: VerticalId): VerticalId {
  const raw = content?._meta?.industry;
  const id = typeof raw === 'string' ? raw.trim().toLowerCase().replace(/\s+/g, '-') : '';
  return id && id in PREVIEW_PLACEHOLDERS ? (id as VerticalId) : templateVertical;
}

/** A slot needs a placeholder if it's empty or still holds a preset picsum seed. */
function needsPlaceholder(v: unknown): boolean {
  if (typeof v === 'string' && v.includes('picsum.photos')) return true;
  return !isPresent(v);
}

/** Every URL this table can emit, across all verticals — what a prior run could have written. */
const KNOWN_PLACEHOLDER_URLS: ReadonlySet<string> = new Set<string>([
  ...PLACEHOLDER_AVATARS,
  ...Object.values(PREVIEW_PLACEHOLDERS).flatMap((s) => [
    ...s.heroSlides.map((i) => i.url),
    s.aboutFeature.url,
    ...s.serviceImages.map((i) => i.url),
  ]),
]);

/**
 * True when the value is stock THIS MODULE wrote, rather than a real client image.
 *
 * Reads PROVENANCE, not the URL string (decision 39). Before Phase 11 every placeholder was a
 * literal images.unsplash.com URL, so an exact match against KNOWN_PLACEHOLDER_URLS sufficed. The
 * build-time image pipeline now rewrites every slot to `/img/<hash>`, after which neither
 * needsPlaceholder() nor a URL match can recognise it, and a stock photo would become permanently
 * indistinguishable from a client's own - precisely the property decision 13 was chosen to keep.
 *
 * `localizedOwn` is built by the caller from `_meta.local_images` (original URL -> '/img/<hash>'):
 * it is the set of localized bases whose ORIGINAL url was one of ours. A slot is still ours when
 * its value is a known placeholder URL (not yet localized) OR one of those localized bases.
 */
function isOwnPlaceholder(v: unknown, localizedOwn: ReadonlySet<string>): boolean {
  const ours = (x: unknown): x is string =>
    typeof x === 'string' && (KNOWN_PLACEHOLDER_URLS.has(x) || localizedOwn.has(x));
  if (typeof v === 'string') return ours(v);
  if (Array.isArray(v)) {
    return v.length > 0 && v.every(ours);
  }
  return false;
}

/** What `fillImagePlaceholders` returns: the filled content, plus the slots it touched. */
export type PlaceholderFill = {
  content: SiteContent;
  /** Dotted paths of the image slots filled, e.g. "images.hero.slides.0". */
  filled: string[];
};

/**
 * Return a deep copy of `effective` with empty/preset-picsum image slots filled
 * from the vertical's curated set, alongside the dotted paths of what was filled.
 *
 * Genuine client images (present, non-picsum, not a carried-over placeholder) are
 * always preserved. `includeWork` is ignored since 2026-12-20: the preview no longer adds jobs.
 */
export function fillImagePlaceholders(
  effective: SiteContent,
  vertical: VerticalId,
  opts: { includeWork?: boolean; sample?: boolean } = {},
): PlaceholderFill {
  const set = placeholdersFor(stockVerticalFor(effective, vertical));
  const c: SiteContent =
    typeof structuredClone === 'function'
      ? structuredClone(effective)
      : (JSON.parse(JSON.stringify(effective)) as SiteContent);

  // Slots a previous export filled with stock. Without this, the Unsplash URL we
  // wrote last time reads as a genuine client photo forever — a vertical change
  // could never refresh it, and `_meta` would drift out of sync with reality.
  const prior = new Set(effective._meta?.placeholder_images ?? []);
  /** '/img/<hash>' bases whose ORIGINAL url was one of ours. The hash carries no provenance, so
   *  this mapping (from _meta.local_images) is the only thing that can answer "is this localized
   *  value still a placeholder we wrote?" after the export pipeline has rewritten the slot. */
  const localizedOwn = new Set(
    Object.entries(effective._meta?.local_images ?? {})
      .filter(([original]) => KNOWN_PLACEHOLDER_URLS.has(original))
      .map(([, localized]) => localized),
  );
  const filled: string[] = [];
  /**
   * True when the slot is empty, preset picsum, or stock we wrote on a prior run AND
   * still holds that stock (literal placeholder URL or its localized '/img/<hash>' form).
   * The second clause is what lets a vertical change refresh old photography while a real
   * image the operator has since set always wins.
   */
  const needsFill = (path: string, v: unknown): boolean =>
    needsPlaceholder(v) || (prior.has(path) && isOwnPlaceholder(v, localizedOwn));
  const mark = (path: string): void => {
    filled.push(path);
  };

  // Ensure the images container exists (schema guarantees it, but be defensive).
  c.images = c.images ?? { hero: {}, about: {}, testimonials: {}, footer: {} };
  c.images.hero = c.images.hero ?? {};
  c.images.about = c.images.about ?? {};
  c.images.testimonials = c.images.testimonials ?? {};
  c.images.footer = c.images.footer ?? {};

  // Hero slides. Once one is the client's own, the rotation is theirs alone: stand-ins are taken
  // out, never added (Xander, 2026-11-19). With none of theirs, fill each slot that's empty or
  // picsum, keeping any real alt, as before.
  const slides = [...(c.images.hero.slides ?? [])];
  const isClientSlide = (s: { url?: string } | undefined, i: number): boolean =>
    isPresent(s?.url) && !needsFill(`images.hero.slides.${i}`, s?.url);
  const clientSlides = slides.filter((s, i) => isClientSlide(s, i));
  if (clientSlides.length) {
    c.images.hero.slides = clientSlides;
  } else {
    set.heroSlides.forEach((ph, i) => {
      if (needsFill(`images.hero.slides.${i}`, slides[i]?.url)) {
        slides[i] = { url: ph.url, alt: slides[i]?.alt || ph.alt };
        mark(`images.hero.slides.${i}`);
      }
    });
    c.images.hero.slides = slides;
  }

  // Hero portrait — the single-image hero variants read this, not `slides`. A stand-in gives way to
  // the client's first slide, so those variants show the client's photo too.
  if (needsFill('images.hero.portrait', c.images.hero.portrait)) {
    if (clientSlides.length) {
      c.images.hero.portrait = clientSlides[0].url;
    } else {
      c.images.hero.portrait = set.heroSlides[0].url;
      mark('images.hero.portrait');
    }
  }

  // Stock fills only the hero (Xander, 2026-12-20, "Hero only, labelled"). The About photo and
  // each service's photo are the client's or nothing: a section draws no photo without one. Stock a
  // previous run wrote there (a literal placeholder URL, its localized /img/<hash>, or preset
  // picsum) is taken out; the client's own is kept. The preview's invented jobs are gone too
  // (`includeWork` is accepted and ignored, so an old caller can't bring them back).
  //
  // A slot a previous run recorded as filled (`_meta.placeholder_images`) whose value is still an
  // Unsplash photo, literal or localized from one, is stock even when the table has since moved
  // on to other photos (the lead mockups carry such slots). A client's upload never comes from
  // images.unsplash.com.
  const unsplashOriginals = new Set(
    Object.entries(effective._meta?.local_images ?? {})
      .filter(([original]) => /^https:\/\/images\.unsplash\.com\//.test(original))
      .map(([, localized]) => localized),
  );
  const recordedStock = (path: string, v: unknown): boolean =>
    prior.has(path) && typeof v === 'string' &&
    (/^https:\/\/images\.unsplash\.com\//.test(v) || unsplashOriginals.has(v));
  const stockOrPicsum = (path: string, v: unknown): boolean =>
    isOwnPlaceholder(v, localizedOwn) || (isPresent(v) && needsPlaceholder(v)) || recordedStock(path, v);
  if (opts.sample) {
    // A demo site: stock wherever nothing was given (see the header).
    if (needsFill('images.about.feature', c.images.about.feature)) {
      c.images.about.feature = set.aboutFeature.url;
      mark('images.about.feature');
    }
    if (Array.isArray(c.services?.items)) {
      c.services.items = c.services.items.map((it, i) => {
        const path = `services.items.${i}.image`;
        if (!needsFill(path, it.image?.url)) return it;
        const ph = set.serviceImages[i % set.serviceImages.length];
        mark(path);
        return { ...it, image: { url: ph.url, alt: it.image?.alt || ph.alt } };
      });
    }
    // Sample jobs, when the demo has none of its own. Copy, not imagery, so not in `filled`;
    // lib/sampleProjects.ts recognises them, so a client never keeps one.
    if (!c.work?.projects?.length) {
      c.work = { ...c.work, hidden: false, projects: set.workProjects.map((p) => ({ ...p })) };
    }
  } else {
    if (stockOrPicsum('images.about.feature', c.images.about.feature)) c.images.about.feature = '';
    if (Array.isArray(c.services?.items)) {
      c.services.items = c.services.items.map((it, i) =>
        stockOrPicsum(`services.items.${i}.image`, it.image?.url) ? { ...it, image: null } : it);
    }
  }

  // Review photos are never stock (Xander, 2026-11-19): without one, the review sections draw the
  // reviewer's initials. Stock a previous run wrote (a literal placeholder URL or its localized
  // /img/<hash>) is taken out; the client's own are kept.
  const avatars = c.images.testimonials.avatars;
  if (Array.isArray(avatars) && avatars.length) {
    const kept = avatars.map((a) => (isOwnPlaceholder(a, localizedOwn) ? '' : a));
    c.images.testimonials.avatars = kept.some((a) => isPresent(a)) ? kept : [];
  }

  return { content: c, filled };
}
