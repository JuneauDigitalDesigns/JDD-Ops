/**
 * Intake › Photos (mockup approved "as drawn" by Xander, 2026-11-19): every place the chosen
 * template shows a photo, what is in each one now, and the Still to do rows for the empty ones.
 *
 * Which places a site has is a fact of its composition, never a guess: a place is listed when a
 * section the site is made of reads its field (each catalog component's own `consumes`), and the
 * service photos when the site has service pages. SECTIONS_SHOWING below is that list of sections;
 * test/intake-photos-step.test.mjs re-reads every catalog component and fails if it drifts.
 *
 * What is a stock stand-in is decided by the code that puts the stock there,
 * fillImagePlaceholders (data/image-placeholders.ts), through its `filled` paths. That is the one
 * place that knows a stand-in from a client photo, even after the export has turned both into
 * /img/<hash>. Nothing here writes stock into a site. Since 2026-12-20 only the hero has a
 * stand-in ("Hero only, labelled"); every other place left empty shows nothing on the site.
 */
import type { SiteContent } from '@/data/site';
import type { SiteComposition } from '@/lib/pages';
import type { VerticalId } from '@/lib/verticals';
import { fillImagePlaceholders } from '@/data/image-placeholders';

/**
 * 'monogram' is the nav's mark and 'logo' the footer's wordmark (Xander, 2026-11-19: "the one in the
 * nav bar would be a monogram, and then the one in the footer would be a word mark"). The wordmark
 * keeps the key and field the single logo had, so an existing client's logo stays their wordmark.
 */
export type PhotoPlaceId = 'hero' | 'monogram' | 'logo' | 'owner' | 'crew' | 'about' | 'services' | 'reviews';

/** The order the step lists them in: the mockup's, the two marks where the Logo was, then the
 *  owner and the crew or truck (2026-12-20, the shot list's order), the About photo after them. */
export const PLACE_ORDER: readonly PhotoPlaceId[] = ['hero', 'monogram', 'logo', 'owner', 'crew', 'about', 'services', 'reviews'];

/** The content field each place writes. */
export const PLACE_PATH: Record<PhotoPlaceId, string> = {
  hero: 'images.hero.slides',
  monogram: 'images.nav.logoImage',
  logo: 'images.footer.logoImage',
  owner: 'images.owner.portrait',
  crew: 'images.crew.photo',
  about: 'images.about.feature',
  services: 'services.items[].image',
  reviews: 'images.testimonials.avatars',
};

/** The catalog sections that show each place's photo, by component name. Kept equal to the
 *  components' own `consumes` by the test. Service photos have no entry: service pages show them. */
export const SECTIONS_SHOWING: Record<Exclude<PhotoPlaceId, 'services'>, readonly string[]> = {
  hero: ['DetailHero', 'DetailPageHeader', 'HeroOverlap', 'HeroSplit', 'HvacHero', 'HvacPageHeader', 'LawnHero', 'LawnPageHeader', 'PlumbingHero', 'PlumbingPageHeader', 'RoofingFinalCta', 'RoofingHero', 'RoofingPageHeader', 'WashHero', 'HvacFrameHero', 'DetailLanesHero', 'HvacFrameFinalCta', 'WashPageHeader', 'HvacFramePageHeader', 'DetailLanesPageHeader', 'RoofingHorizonHero', 'LawnPlanBarHero', 'RoofingHorizonPageHeader', 'LawnPlanBarPageHeader', 'RoofingHorizonFinalCta', 'RoofingHorizonCoverage', 'PlumbingDeskHero', 'PlumbingDeskPageHeader', 'PlumbingDeskContact'],
  // Since 2026-11-19 the navs show the monogram (images.nav.logoImage) and the footers the wordmark
  // (images.footer.logoImage, place 'logo'). A footer with no wordmark shows the monogram beside
  // the name, so the footers read the monogram too (Xander's fallbacks).
  monogram: ['DetailFooter', 'DetailNav', 'FooterColumns', 'HvacFooter', 'HvacNav', 'LawnFooter', 'LawnNav', 'NavEmergencyBar', 'NavMinimal', 'PlumbingFooter', 'PlumbingNav', 'RoofingFooter', 'RoofingNav', 'WashFooter', 'HvacFrameFooter', 'DetailLanesFooter', 'WashNav', 'HvacFrameNav', 'DetailLanesNav', 'RoofingHorizonNav', 'LawnPlanBarNav', 'RoofingHorizonFooter', 'PlumbingDeskNav', 'PlumbingDeskFooter', 'LawnPlanBarFooter'],
  logo: ['DetailFooter', 'FooterColumns', 'HvacFooter', 'LawnFooter', 'PlumbingFooter', 'RoofingFooter', 'WashFooter', 'HvacFrameFooter', 'DetailLanesFooter', 'RoofingHorizonFooter', 'PlumbingDeskFooter', 'LawnPlanBarFooter'],
  about: ['AboutFeature', 'DetailAbout', 'HvacAbout', 'LawnAbout', 'PlumbingAbout', 'RoofingAbout', 'WashAbout', 'HvacFrameAbout', 'DetailLanesAbout', 'RoofingHorizonAbout', 'LawnPlanBarAbout', 'RoofingHorizonCoverage', 'PlumbingDeskAbout'],
  reviews: ['DetailReviews', 'LawnReviews', 'TestimonialsGrid'],
  // 2026-12-20: the owner's photo sits beside their name in every About that names the owner; the
  // crew or truck photo takes the About photo's place when the client has no About photo.
  owner: ['AboutSticky', 'AboutStory', 'DetailAbout', 'DetailLanesAbout', 'HvacAbout', 'HvacFrameAbout', 'LawnAbout', 'LawnPlanBarAbout', 'PlumbingAbout', 'PlumbingDeskAbout', 'RoofingAbout', 'RoofingHorizonAbout', 'WashAbout'],
  crew: ['AboutFeature', 'DetailAbout', 'HvacAbout', 'LawnAbout', 'PlumbingAbout', 'RoofingAbout', 'WashAbout', 'HvacFrameAbout', 'DetailLanesAbout', 'RoofingHorizonAbout', 'LawnPlanBarAbout', 'RoofingHorizonCoverage', 'PlumbingDeskAbout'],
};

/** A hero takes one to five photos (the approved "One to five photos; they rotate in this order."). */
export const HERO_MAX = 5;

/** The places a composition shows, in PLACE_ORDER. */
export function photoPlaces(composition: Pick<SiteComposition, 'chrome' | 'pages'>): PhotoPlaceId[] {
  const names = new Set<string>([
    composition.chrome.nav.name,
    composition.chrome.footer.name,
    ...composition.pages.flatMap((p) => p.sections.map((s) => s.name)),
  ]);
  const hasServicePages = composition.pages.some((p) => p.pageType === 'service');
  return PLACE_ORDER.filter((id) =>
    id === 'services' ? hasServicePages : SECTIONS_SHOWING[id].some((n) => names.has(n)));
}

export type HeroSlide = { url: string; alt: string; standIn: boolean };

export interface PhotoState {
  hero: { slides: HeroSlide[]; client: Array<{ url: string; alt: string }> };
  monogram: { url: string };
  /** The wordmark. */
  logo: { url: string };
  owner: { url: string };
  crew: { url: string };
  /** `standIn` stays for a draft whose About photo is still a previous run's stock: the fill takes it
   *  out, so it is false whenever this is read through fillImagePlaceholders. */
  about: { url: string; standIn: boolean };
  /** Own-page services only: a page photo shows nowhere else. */
  services: Array<{ index: number; name: string; url: string; standIn: boolean; jobs: number }>;
  /** Real reviews, by their index in testimonials.items (the index the review sections use). */
  reviews: Array<{ index: number; name: string; quote: string; url: string }>;
}

const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : '');

/**
 * What every place holds now. `ownPages` is the services with their own page, with the slug their
 * job photos are tagged with: @jdd/schema decides both (its gate and serviceSlugs) and the caller
 * passes them in, since the package can't be loaded here under the test runner (lib/intake-todo.ts).
 */
export function photoState(
  effective: SiteContent, vertical: VerticalId, ownPages: ReadonlyArray<{ index: number; slug: string }>,
  opts: { sample?: boolean } = {},
): PhotoState {
  // A demo site (lib/sampleShowcase.ts) shows stock in more places, each marked as a stand-in.
  const { content: shown, filled } = fillImagePlaceholders(effective, vertical, { sample: opts.sample });
  const stock = new Set(filled);

  const slides: HeroSlide[] = (shown.images?.hero?.slides ?? [])
    .map((s, i) => ({ url: str(s?.url), alt: str(s?.alt), standIn: stock.has(`images.hero.slides.${i}`) }))
    .filter((s) => s.url);
  // Once one slide is the client's, the hero is theirs alone (fillImagePlaceholders); a hero with a
  // stand-in in it has none of theirs.
  const client = slides.some((s) => s.standIn) ? [] : slides.map(({ url, alt }) => ({ url, alt }));

  const items = effective.services?.items ?? [];
  const projects = effective.work?.projects ?? [];
  const services = ownPages
    .filter(({ index }) => items[index])
    .map(({ index: i, slug }) => {
      const it = items[i];
      return {
        index: i,
        name: str(it.t),
        url: str(shown.services?.items?.[i]?.image?.url),
        standIn: stock.has(`services.items.${i}.image`),
        jobs: slug ? projects.filter((p) => (p as { service?: string }).service === slug).length : 0,
      };
    });

  // Never stock (fillImagePlaceholders takes a previous run's out), so what it returns is the client's.
  const avatars = shown.images?.testimonials?.avatars ?? [];
  const reviews = (effective.testimonials?.items ?? [])
    .map((t, index) => ({ index, name: str(t?.a), quote: str(t?.q), url: str(avatars[index]) }))
    .filter((r) => r.quote);

  return {
    hero: { slides, client },
    monogram: { url: str(effective.images?.nav?.logoImage) },
    logo: { url: str(effective.images?.footer?.logoImage) },
    owner: { url: str(effective.images?.owner?.portrait) },
    crew: { url: str(effective.images?.crew?.photo) },
    about: { url: str(shown.images?.about?.feature), standIn: stock.has('images.about.feature') },
    services,
    reviews,
  };
}

/** Initials for a reviewer, as the review sections draw them when there is no photo. */
export function initials(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  return words.slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';
}

/** A template's name inside a sentence: "Car Detailing" reads "Car detailing", "HVAC" stays. */
export function sentenceName(label: string): string {
  return label
    .split(' ')
    .map((w, i) => (i === 0 || w === w.toUpperCase() ? w : w.toLowerCase()))
    .join(' ');
}
