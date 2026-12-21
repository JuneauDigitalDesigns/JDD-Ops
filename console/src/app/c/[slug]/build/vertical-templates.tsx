/**
 * Vertical whole-site templates — the Studio's new unit of choice.
 *
 * Instead of many per-page templates (see the archived PAGE_TEMPLATES in page-templates.tsx),
 * each industry vertical gets ONE bespoke template whose layout/spacing/colors/icons apply
 * across all four core pages at once. The operator picks the template for the vertical chosen
 * in intake, and `applyVerticalTemplate` replaces the entire composition (chrome + pages) in a
 * single action. Content is still the client's own, filled/edited in the Studio.
 *
 * A template is a builder that returns a fresh SiteComposition with minted section ids. Section
 * `rhythm` is left UNSET on purpose: the bespoke Hvac* components encode the mockup's own
 * vertical padding, and an rh-* wrapper would override it with the token band (rhythm.plugin.ts
 * forces `padding-block !important`). Unset also means validateComposition's uniform-rhythm ban
 * (decision 30d) is not triggered, since it only fires when every rhythm is set.
 *
 * HVAC is the first vertical built. Home, Services, About, and Contact all use the Northstar
 * Standard sections (Hvac*). Verticals with no entry here fall back to the generic
 * defaultCompositionFor() and are offered no template card yet.
 */
import { newSectionId, type PageInstance, type PageTypeId, type SectionRef, type SiteComposition } from '@/lib/pages';
import { presetFor, type VerticalId } from '@/lib/verticals';
import { presetsForTemplate } from '@/data/palette-presets';
import { typographyFor } from '@/lib/fonts';

/** A section ref with a freshly minted stable id and no rhythm (see file header). */
const S = (categoryId: string, name: string): SectionRef => ({ id: newSectionId(), categoryId, name });

const PAGE_META: Record<'home' | 'services' | 'about' | 'contact', { route: string; label: string }> = {
  home:     { route: '',         label: 'Home' },
  services: { route: 'services', label: 'Services' },
  about:    { route: 'about',    label: 'About' },
  contact:  { route: 'contact',  label: 'Contact' },
};

function page(
  pageType: 'home' | 'services' | 'about' | 'contact',
  templateId: string,
  sections: SectionRef[],
): PageInstance {
  const meta = PAGE_META[pageType];
  return {
    route: meta.route,
    pageType: pageType as PageTypeId,
    label: meta.label,
    templateId,
    navVisible: true,
    sections,
  };
}

/**
 * HVAC — the Northstar "Home — Standard" mockup, applied to all four pages.
 * Home follows the mockup section order. Services, About, and Contact open with HvacPageHeader
 * (validateComposition requires a pageHeader on every non-home page) and reuse the same sections.
 */
function hvacTemplate(): SiteComposition {
  return {
    chrome: {
      nav:    { id: newSectionId(), categoryId: 'nav', name: 'HvacNav' },
      footer: { id: newSectionId(), categoryId: 'footer', name: 'HvacFooter' },
      seo:    { id: newSectionId(), categoryId: 'seo', name: 'SeoLocalBusiness' },
    },
    pages: [
      // Home — the Standard tab, in order. No pageHeader (uses the hero).
      page('home', 'hvac:home', [
        S('hero', 'HvacHero'),
        S('stats', 'HvacStatBand'),
        // The business's own proof (Xander approved the Ledger mockup, 2026-12-20): the owner,
        // then the client's recent jobs. Each renders nothing without its photos or name.
        S('about', 'HvacOwner'),
        S('work', 'HvacJobs'),
        S('services', 'HvacServices'),
        S('trust', 'HvacServiceArea'),
        S('testimonials', 'HvacReviews'),
        S('faq', 'HvacFaq'),
        S('finalCta', 'HvacFinalCta'),
      ]),
      page('services', 'hvac:services', [
        S('pageHeader', 'HvacPageHeader'),
        S('services', 'HvacServices'),
        S('faq', 'HvacFaq'),
        S('finalCta', 'HvacFinalCta'),
      ]),
      page('about', 'hvac:about', [
        S('pageHeader', 'HvacPageHeader'),
        S('about', 'HvacAbout'),
        S('trust', 'HvacServiceArea'),
        S('testimonials', 'HvacReviews'),
        S('finalCta', 'HvacFinalCta'),
      ]),
      page('contact', 'hvac:contact', [
        S('pageHeader', 'HvacPageHeader'),
        S('contact', 'HvacContact'),
        S('faq', 'HvacFaq'),
        S('finalCta', 'HvacFinalCta'),
      ]),
    ],
  };
}

/**
 * Roofing — vertical-templates-v1 Phase 5 (design/EXEC-vertical-templates-v1.md), the
 * "structural / weatherproof" thesis from design/vertical-templates-v1/home-mockups.html's
 * #roofing pane. Home order matches that mockup: FAQ before testimonials — the one vertical in
 * this programme that keeps that order (every other new vertical puts testimonials first, D14
 * resolution log). Services/About/Contact open with RoofingPageHeader, same contract as HVAC.
 */
function roofingTemplate(): SiteComposition {
  return {
    chrome: {
      nav:    { id: newSectionId(), categoryId: 'nav', name: 'RoofingNav' },
      footer: { id: newSectionId(), categoryId: 'footer', name: 'RoofingFooter' },
      // Chrome SEO is shared, not per-vertical (exactly as hvacTemplate() does it).
      seo:    { id: newSectionId(), categoryId: 'seo', name: 'SeoLocalBusiness' },
    },
    pages: [
      page('home', 'roofing:home', [
        S('hero', 'RoofingHero'),
        S('stats', 'RoofingStats'),
        // The business's own proof (canvas "Estimate template mockup", approved 2026-12-20): the owner,
        // then its recent jobs. Each hides itself when the client has given nothing for it.
        S('about', 'RoofingOwner'),
        S('work', 'RoofingJobs'),
        S('services', 'RoofingServices'),
        S('trust', 'RoofingTrust'),
        S('faq', 'RoofingFaq'),
        S('testimonials', 'RoofingReviews'),
        S('finalCta', 'RoofingFinalCta'),
      ]),
      page('services', 'roofing:services', [
        S('pageHeader', 'RoofingPageHeader'),
        S('services', 'RoofingServices'),
        S('faq', 'RoofingFaq'),
        S('finalCta', 'RoofingFinalCta'),
      ]),
      page('about', 'roofing:about', [
        S('pageHeader', 'RoofingPageHeader'),
        S('about', 'RoofingAbout'),
        S('trust', 'RoofingTrust'),
        S('testimonials', 'RoofingReviews'),
        S('finalCta', 'RoofingFinalCta'),
      ]),
      page('contact', 'roofing:contact', [
        S('pageHeader', 'RoofingPageHeader'),
        S('contact', 'RoofingContact'),
        S('faq', 'RoofingFaq'),
        S('finalCta', 'RoofingFinalCta'),
      ]),
    ],
  };
}

/**
 * Lawn Care — vertical-templates-v1 Phase 6 (design/EXEC-vertical-templates-v1.md), the
 * "seasonal / organic / airy" thesis from design/vertical-templates-v1/home-mockups.html's
 * #lawn pane. Home order matches that mockup: reviews before FAQ (like most of this
 * programme — roofing is the one exception). LawnStats carries the dual stat-band + season-
 * rail slot (D14); LawnHero carries the frequency-picker-to-contact prefill (D8); LawnFinalCta
 * carries the client-supplied offer ribbon (D10).
 */
function lawnTemplate(): SiteComposition {
  return {
    chrome: {
      nav:    { id: newSectionId(), categoryId: 'nav', name: 'LawnNav' },
      footer: { id: newSectionId(), categoryId: 'footer', name: 'LawnFooter' },
      // Chrome SEO is shared, not per-vertical (exactly as hvacTemplate() does it).
      seo:    { id: newSectionId(), categoryId: 'seo', name: 'SeoLocalBusiness' },
    },
    pages: [
      page('home', 'lawn-care:home', [
        S('hero', 'LawnHero'),
        // The business's own proof (canvas "Garden template mockup", 2026-12-20): Garden leads with the
        // jobs, straight under the hero, and brings the owner in after the services. Each hides itself
        // when the client has given nothing for it.
        S('work', 'LawnJobs'),
        S('stats', 'LawnStats'),
        S('services', 'LawnServices'),
        S('about', 'LawnOwner'),
        S('trust', 'LawnTrust'),
        S('testimonials', 'LawnReviews'),
        S('faq', 'LawnFaq'),
        S('finalCta', 'LawnFinalCta'),
      ]),
      page('services', 'lawn-care:services', [
        S('pageHeader', 'LawnPageHeader'),
        S('services', 'LawnServices'),
        S('faq', 'LawnFaq'),
        S('finalCta', 'LawnFinalCta'),
      ]),
      page('about', 'lawn-care:about', [
        S('pageHeader', 'LawnPageHeader'),
        S('about', 'LawnAbout'),
        S('trust', 'LawnTrust'),
        S('testimonials', 'LawnReviews'),
        S('finalCta', 'LawnFinalCta'),
      ]),
      page('contact', 'lawn-care:contact', [
        S('pageHeader', 'LawnPageHeader'),
        S('contact', 'LawnContact'),
        S('faq', 'LawnFaq'),
        S('finalCta', 'LawnFinalCta'),
      ]),
    ],
  };
}

/**
 * Plumbing — vertical-templates-v1 Phase 8 (design/EXEC-vertical-templates-v1.md), the "a
 * plumbing emergency is a dispatch problem" thesis from design/vertical-templates-v1/
 * home-mockups.html's #plumbing pane. Home order matches that mockup: proof before FAQ (the
 * common case, same as lawn — roofing is the one exception). Services/About/Contact open with
 * PlumbingPageHeader, same contract as every other vertical.
 */
function plumbingTemplate(): SiteComposition {
  return {
    chrome: {
      nav:    { id: newSectionId(), categoryId: 'nav', name: 'PlumbingNav' },
      footer: { id: newSectionId(), categoryId: 'footer', name: 'PlumbingFooter' },
      // Chrome SEO is shared, not per-vertical (exactly as hvacTemplate() does it).
      seo:    { id: newSectionId(), categoryId: 'seo', name: 'SeoLocalBusiness' },
    },
    pages: [
      page('home', 'plumbing:home', [
        S('hero', 'PlumbingHero'),
        // The business's own proof (canvas "Split panel template mockup", 2026-12-20): the owner straight
        // under the hero as a second split, the jobs as a log after the services. Each hides itself when
        // the client has given nothing for it.
        S('about', 'PlumbingOwner'),
        S('stats', 'PlumbingStats'),
        S('services', 'PlumbingServices'),
        S('work', 'PlumbingJobs'),
        S('trust', 'PlumbingTrust'),
        S('testimonials', 'PlumbingReviews'),
        S('faq', 'PlumbingFaq'),
        S('finalCta', 'PlumbingFinalCta'),
      ]),
      page('services', 'plumbing:services', [
        S('pageHeader', 'PlumbingPageHeader'),
        S('services', 'PlumbingServices'),
        S('faq', 'PlumbingFaq'),
        S('finalCta', 'PlumbingFinalCta'),
      ]),
      page('about', 'plumbing:about', [
        S('pageHeader', 'PlumbingPageHeader'),
        S('about', 'PlumbingAbout'),
        S('trust', 'PlumbingTrust'),
        S('testimonials', 'PlumbingReviews'),
        S('finalCta', 'PlumbingFinalCta'),
      ]),
      page('contact', 'plumbing:contact', [
        S('pageHeader', 'PlumbingPageHeader'),
        S('contact', 'PlumbingContact'),
        S('faq', 'PlumbingFaq'),
        S('finalCta', 'PlumbingFinalCta'),
      ]),
    ],
  };
}

/**
 * Plumbing, Front desk (Xander approved the canvas "Plumbing Front desk template mockup" on
 * 2026-11-28): the second Plumbing template. The form is the front desk: on home and Contact the
 * client's photo on the left with nothing printed on it and one solid white panel on the right
 * holding every word, the form and "Or call"; service and town headers turn it round (panel left,
 * photo right); the About page opens on its words with the About photo as a band under them. Below,
 * one centred column; the closing is the one soft band. Its own nav, footer, palettes
 * (palette-presets.ts TEMPLATE_COLOR_PRESETS) and font (Public Sans).
 *
 * A service page keeps the lead form at the bottom only (Xander, 2026-11-10). The contact page has
 * no closing section: its own form is the page's form, and its panel stands in for the page header
 * (PlumbingDeskContact marks the page so).
 */
function plumbingDeskTemplate(): SiteComposition {
  return {
    chrome: {
      nav:    { id: newSectionId(), categoryId: 'nav', name: 'PlumbingDeskNav' },
      footer: { id: newSectionId(), categoryId: 'footer', name: 'PlumbingDeskFooter' },
      seo:    { id: newSectionId(), categoryId: 'seo', name: 'SeoLocalBusiness' },
    },
    pages: [
      page('home', 'plumbing-desk:home', [
        S('hero', 'PlumbingDeskHero'),
        S('stats', 'PlumbingDeskStats'),
        S('services', 'PlumbingDeskServices'),
        S('trust', 'PlumbingDeskCoverage'),
        S('testimonials', 'PlumbingDeskReviews'),
        S('faq', 'PlumbingDeskFaq'),
        S('finalCta', 'PlumbingDeskFinalCta'),
      ]),
      page('services', 'plumbing-desk:services', [
        S('pageHeader', 'PlumbingDeskPageHeader'),
        S('services', 'PlumbingDeskServices'),
        S('faq', 'PlumbingDeskFaq'),
        S('finalCta', 'PlumbingDeskFinalCta'),
      ]),
      page('about', 'plumbing-desk:about', [
        S('pageHeader', 'PlumbingDeskPageHeader'),
        S('about', 'PlumbingDeskAbout'),
        S('stats', 'PlumbingDeskStats'),
        S('testimonials', 'PlumbingDeskReviews'),
        S('finalCta', 'PlumbingDeskFinalCta'),
      ]),
      page('contact', 'plumbing-desk:contact', [
        S('pageHeader', 'PlumbingDeskPageHeader'),
        S('contact', 'PlumbingDeskContact'),
        S('faq', 'PlumbingDeskFaq'),
      ]),
    ],
  };
}

/**
 * Car Detailing — vertical-templates-v1 Phase 9 (design/EXEC-vertical-templates-v1.md), the last
 * vertical in this programme. The "finish only reads against black" thesis from design/vertical-
 * templates-v1/home-mockups.html's #detail pane: the one dark-first template, champagne accent on
 * a near-black ground. Home order matches that mockup: reviews before FAQ, the common case
 * (roofing is the one exception). DetailHero's "See packages" CTA routes to /services, not
 * /contact — the one allowlisted exception to the universal CTA rule (PLAN D16).
 */
function detailTemplate(): SiteComposition {
  return {
    chrome: {
      nav:    { id: newSectionId(), categoryId: 'nav', name: 'DetailNav' },
      footer: { id: newSectionId(), categoryId: 'footer', name: 'DetailFooter' },
      // Chrome SEO is shared, not per-vertical (exactly as hvacTemplate() does it).
      seo:    { id: newSectionId(), categoryId: 'seo', name: 'SeoLocalBusiness' },
    },
    pages: [
      page('home', 'car-detailing:home', [
        S('hero', 'DetailHero'),
        // The business's own proof (canvas "Glass template mockup", 2026-12-20): Glass leads with a
        // showcase of the jobs and brings the owner in near the close, after the reviews. Each hides
        // itself when the client has given nothing for it.
        S('work', 'DetailJobs'),
        S('stats', 'DetailStats'),
        S('services', 'DetailServices'),
        S('trust', 'DetailTrust'),
        S('testimonials', 'DetailReviews'),
        S('about', 'DetailOwner'),
        S('faq', 'DetailFaq'),
        S('finalCta', 'DetailFinalCta'),
      ]),
      page('services', 'car-detailing:services', [
        S('pageHeader', 'DetailPageHeader'),
        S('services', 'DetailServices'),
        S('faq', 'DetailFaq'),
        S('finalCta', 'DetailFinalCta'),
      ]),
      page('about', 'car-detailing:about', [
        S('pageHeader', 'DetailPageHeader'),
        S('about', 'DetailAbout'),
        S('trust', 'DetailTrust'),
        S('testimonials', 'DetailReviews'),
        S('finalCta', 'DetailFinalCta'),
      ]),
      page('contact', 'car-detailing:contact', [
        S('pageHeader', 'DetailPageHeader'),
        S('contact', 'DetailContact'),
        S('faq', 'DetailFaq'),
        S('finalCta', 'DetailFinalCta'),
      ]),
    ],
  };
}

/**
 * Pressure washing (Xander, approved 2026-11-18; mockup claude.ai/artifact/Bu2LvYcwRxDbUbUbYQG3a5,
 * version 11). The home page follows the approved board top to bottom: hero with the quote form, the
 * proof strip, the services, about, the numbers, real job photos, real reviews, the FAQ, the areas
 * served and the closing quote form. Every section that shows client facts hides until there are some.
 */
/**
 * HVAC, Full frame (Xander approved the canvas "HVAC Full frame template mockup" on 2026-11-28): the
 * second HVAC template. Photo first: every headline sits on a solid block anchored to a photo's
 * corner, and on desktop the form rides a rail down the right side of the page (lib/FrameRail.tsx,
 * mounted by the hero and the page, service and town headers). Its own nav, footer, palettes
 * (palette-presets.ts TEMPLATE_COLOR_PRESETS) and font (Outfit).
 *
 * The contact page has no closing section: its own form is the page's form, and the rail stays off
 * there (HvacFrameContact marks the page so).
 */
function hvacFrameTemplate(): SiteComposition {
  return {
    chrome: {
      nav:    { id: newSectionId(), categoryId: 'nav', name: 'HvacFrameNav' },
      footer: { id: newSectionId(), categoryId: 'footer', name: 'HvacFrameFooter' },
      seo:    { id: newSectionId(), categoryId: 'seo', name: 'SeoLocalBusiness' },
    },
    pages: [
      page('home', 'hvac-frame:home', [
        S('hero', 'HvacFrameHero'),
        S('stats', 'HvacFrameStats'),
        S('services', 'HvacFrameServices'),
        S('about', 'HvacFrameAbout'),
        S('testimonials', 'HvacFrameReviews'),
        S('work', 'HvacFrameWork'),
        S('trust', 'HvacFrameServiceArea'),
        S('faq', 'HvacFrameFaq'),
        S('finalCta', 'HvacFrameFinalCta'),
      ]),
      page('services', 'hvac-frame:services', [
        S('pageHeader', 'HvacFramePageHeader'),
        S('services', 'HvacFrameServices'),
        S('faq', 'HvacFrameFaq'),
        S('finalCta', 'HvacFrameFinalCta'),
      ]),
      page('about', 'hvac-frame:about', [
        S('pageHeader', 'HvacFramePageHeader'),
        S('about', 'HvacFrameAbout'),
        S('stats', 'HvacFrameStats'),
        S('trust', 'HvacFrameServiceArea'),
        S('testimonials', 'HvacFrameReviews'),
        S('finalCta', 'HvacFrameFinalCta'),
      ]),
      page('contact', 'hvac-frame:contact', [
        S('pageHeader', 'HvacFramePageHeader'),
        S('contact', 'HvacFrameContact'),
        S('faq', 'HvacFrameFaq'),
      ]),
    ],
  };
}

/**
 * Roofing, Horizon (Xander approved the canvas "Roofing Horizon template mockup" on 2026-11-28): the
 * second Roofing template. Roofs need sky: every page opens with its words on plain white, then the
 * client's photo edge to edge with nothing printed on it, then the lead form docked on the photo's
 * lower edge as one row. The footer is the one dark band. Its own nav, footer, palettes
 * (palette-presets.ts TEMPLATE_COLOR_PRESETS) and font (Barlow).
 *
 * A service page keeps the lead form at the bottom only (Xander, 2026-11-10), so its header docks
 * none. The contact page has no closing section: its own form is the page's form, and the page
 * header's docked form steps aside there (RoofingHorizonContact marks the page so).
 */
function roofingHorizonTemplate(): SiteComposition {
  return {
    chrome: {
      nav:    { id: newSectionId(), categoryId: 'nav', name: 'RoofingHorizonNav' },
      footer: { id: newSectionId(), categoryId: 'footer', name: 'RoofingHorizonFooter' },
      seo:    { id: newSectionId(), categoryId: 'seo', name: 'SeoLocalBusiness' },
    },
    pages: [
      page('home', 'roofing-horizon:home', [
        S('hero', 'RoofingHorizonHero'),
        S('stats', 'RoofingHorizonStats'),
        S('services', 'RoofingHorizonServices'),
        S('trust', 'RoofingHorizonCoverage'),
        S('testimonials', 'RoofingHorizonReviews'),
        S('faq', 'RoofingHorizonFaq'),
        S('finalCta', 'RoofingHorizonFinalCta'),
      ]),
      page('services', 'roofing-horizon:services', [
        S('pageHeader', 'RoofingHorizonPageHeader'),
        S('services', 'RoofingHorizonServices'),
        S('faq', 'RoofingHorizonFaq'),
        S('finalCta', 'RoofingHorizonFinalCta'),
      ]),
      page('about', 'roofing-horizon:about', [
        S('pageHeader', 'RoofingHorizonPageHeader'),
        S('about', 'RoofingHorizonAbout'),
        S('stats', 'RoofingHorizonStats'),
        S('trust', 'RoofingHorizonCoverage'),
        S('testimonials', 'RoofingHorizonReviews'),
        S('finalCta', 'RoofingHorizonFinalCta'),
      ]),
      page('contact', 'roofing-horizon:contact', [
        S('pageHeader', 'RoofingHorizonPageHeader'),
        S('contact', 'RoofingHorizonContact'),
        S('faq', 'RoofingHorizonFaq'),
      ]),
    ],
  };
}

/**
 * Car Detailing, Lanes (Xander approved the canvas "Car detailing Lanes template mockup" on
 * 2026-11-28, with Familjen Grotesk): the second car detailing template. A white page in full-width
 * rows split by hairlines: the hero puts the words, the call and the form straight on the white and
 * stacks the first three services as wide photos beside them, each a link with its starting price;
 * services, reviews and questions below are rows; one soft band carries the stats and the service
 * area, and every page closes on the one solid accent band. Its own nav, footer, palettes
 * (palette-presets.ts TEMPLATE_COLOR_PRESETS) and font (Familjen Grotesk).
 *
 * The contact page has no closing section: its own form is the page's form.
 */
function detailLanesTemplate(): SiteComposition {
  return {
    chrome: {
      nav:    { id: newSectionId(), categoryId: 'nav', name: 'DetailLanesNav' },
      footer: { id: newSectionId(), categoryId: 'footer', name: 'DetailLanesFooter' },
      seo:    { id: newSectionId(), categoryId: 'seo', name: 'SeoLocalBusiness' },
    },
    pages: [
      page('home', 'car-detailing-lanes:home', [
        S('hero', 'DetailLanesHero'),
        S('stats', 'DetailLanesStats'),
        S('services', 'DetailLanesServices'),
        S('trust', 'DetailLanesServiceArea'),
        S('testimonials', 'DetailLanesReviews'),
        S('faq', 'DetailLanesFaq'),
        S('finalCta', 'DetailLanesFinalCta'),
      ]),
      page('services', 'car-detailing-lanes:services', [
        S('pageHeader', 'DetailLanesPageHeader'),
        S('services', 'DetailLanesServices'),
        S('faq', 'DetailLanesFaq'),
        S('finalCta', 'DetailLanesFinalCta'),
      ]),
      page('about', 'car-detailing-lanes:about', [
        S('pageHeader', 'DetailLanesPageHeader'),
        S('about', 'DetailLanesAbout'),
        S('stats', 'DetailLanesStats'),
        S('testimonials', 'DetailLanesReviews'),
        S('finalCta', 'DetailLanesFinalCta'),
      ]),
      page('contact', 'car-detailing-lanes:contact', [
        S('pageHeader', 'DetailLanesPageHeader'),
        S('contact', 'DetailLanesContact'),
        S('faq', 'DetailLanesFaq'),
      ]),
    ],
  };
}

/**
 * Lawn Care, Plan bar (Xander approved the canvas "Lawn Plan bar template mockup" on 2026-11-28):
 * the second Lawn Care template. Every page opens with the client's photo edge to edge, nothing
 * printed on it; under it, on white, the headline and Lawn's plan picker set large as one bar of
 * three square segments, and the lead form in a soft square panel. Everything after is columns split
 * by thin lines, with no rounded corners; the page closes on the one solid band of the palette. Its
 * own nav, footer and font (Albert Sans); Lawn Care's four palettes.
 *
 * A service page keeps the lead form at the bottom only (Xander, 2026-11-10). Contact keeps its
 * closing band, as Lawn Standard's does.
 */
function lawnPlanBarTemplate(): SiteComposition {
  return {
    chrome: {
      nav:    { id: newSectionId(), categoryId: 'nav', name: 'LawnPlanBarNav' },
      footer: { id: newSectionId(), categoryId: 'footer', name: 'LawnPlanBarFooter' },
      seo:    { id: newSectionId(), categoryId: 'seo', name: 'SeoLocalBusiness' },
    },
    pages: [
      page('home', 'lawn-planbar:home', [
        S('hero', 'LawnPlanBarHero'),
        S('stats', 'LawnPlanBarStats'),
        S('services', 'LawnPlanBarServices'),
        S('trust', 'LawnPlanBarCoverage'),
        S('testimonials', 'LawnPlanBarReviews'),
        S('faq', 'LawnPlanBarFaq'),
        S('finalCta', 'LawnPlanBarFinalCta'),
      ]),
      page('services', 'lawn-planbar:services', [
        S('pageHeader', 'LawnPlanBarPageHeader'),
        S('services', 'LawnPlanBarServices'),
        S('faq', 'LawnPlanBarFaq'),
        S('finalCta', 'LawnPlanBarFinalCta'),
      ]),
      page('about', 'lawn-planbar:about', [
        S('pageHeader', 'LawnPlanBarPageHeader'),
        S('about', 'LawnPlanBarAbout'),
        S('trust', 'LawnPlanBarCoverage'),
        S('testimonials', 'LawnPlanBarReviews'),
        S('finalCta', 'LawnPlanBarFinalCta'),
      ]),
      page('contact', 'lawn-planbar:contact', [
        S('pageHeader', 'LawnPlanBarPageHeader'),
        S('contact', 'LawnPlanBarContact'),
        S('faq', 'LawnPlanBarFaq'),
        S('finalCta', 'LawnPlanBarFinalCta'),
      ]),
    ],
  };
}

function washTemplate(): SiteComposition {
  return {
    chrome: {
      nav:    { id: newSectionId(), categoryId: 'nav', name: 'WashNav' },
      footer: { id: newSectionId(), categoryId: 'footer', name: 'WashFooter' },
      seo:    { id: newSectionId(), categoryId: 'seo', name: 'SeoLocalBusiness' },
    },
    pages: [
      page('home', 'pressure-washing:home', [
        S('hero', 'WashHero'),
        S('trust', 'WashTrust'),
        S('services', 'WashServices'),
        S('about', 'WashAbout'),
        S('stats', 'WashStats'),
        S('work', 'WashWork'),
        S('testimonials', 'WashReviews'),
        S('faq', 'WashFaq'),
        S('trust', 'WashServiceArea'),
        S('finalCta', 'WashFinalCta'),
      ]),
      page('services', 'pressure-washing:services', [
        S('pageHeader', 'WashPageHeader'),
        S('services', 'WashServices'),
        S('faq', 'WashFaq'),
        S('finalCta', 'WashFinalCta'),
      ]),
      page('about', 'pressure-washing:about', [
        S('pageHeader', 'WashPageHeader'),
        S('about', 'WashAbout'),
        S('trust', 'WashServiceArea'),
        S('testimonials', 'WashReviews'),
        S('finalCta', 'WashFinalCta'),
      ]),
      page('contact', 'pressure-washing:contact', [
        S('pageHeader', 'WashPageHeader'),
        S('contact', 'WashContact'),
        S('faq', 'WashFaq'),
        S('finalCta', 'WashFinalCta'),
      ]),
    ],
  };
}

export type VerticalTemplate = {
  /** Operator-facing name, industry included ("HVAC — Standard"). */
  label: string;
  /** Builds a fresh 4-page composition with minted section ids. */
  build: () => SiteComposition;
  /** The sections of one per-service page (/services/<slug>, service-page-spec.md §3), in order:
   *  the service header, the service body, and the vertical's own final CTA (which wirePages and
   *  the Studio give the same serviceSlug, so its form opens prefilled). Absent until a vertical's
   *  service page is built. */
  serviceSections?: () => SectionRef[];
  /** Local SEO (Xander, 2026-11-12; Templates builds them after the mockups are approved): the
   *  sections of one town page (/areas/<town>), one town + service spoke (/areas/<town>/<service>)
   *  and the /areas index. wirePages hands area and spoke sections listed in AREA_PAGE_SECTIONS
   *  their `townSlug` (and a spoke's `serviceSlug`). Absent until a vertical's pages are built, and
   *  then syncAreaPages leaves the composition alone. */
  areaSections?: () => SectionRef[];
  spokeSections?: () => SectionRef[];
  areasIndexSections?: () => SectionRef[];
};

/** One per-service page for a vertical: route `services/<slug>`, nav-hidden (linked from the
 *  Services menu, the cards and the footer instead), labelled with the service's own name. Null
 *  when the vertical has no service page yet. */
export function verticalServicePage(template: TemplateId, slug: string, label: string): PageInstance | null {
  const sections = verticalTemplateFor(template)?.serviceSections?.();
  if (!sections) return null;
  return { route: `services/${slug}`, pageType: 'service', label, templateId: `${template}:service`, navVisible: false, sections };
}

/**
 * Bring a composition's service pages in line with a chosen list (client-seo's gate decides the
 * list: pickServicePages in lib/servicePages.ts). Pure. A service page already present keeps its
 * PageInstance as it is (section ids, so per-section styles, and any operator rename); a new one is
 * built from the composition's own vertical; one no longer chosen is removed. Service pages sit
 * after every other page, in the list's order. A composition that isn't a vertical template, or
 * whose vertical has no service page yet, comes back unchanged.
 */
export function syncServicePages(comp: SiteComposition, chosen: { slug: string; label: string }[]): SiteComposition {
  const vertical = templateIdFor(comp);
  if (!vertical || !verticalTemplateFor(vertical)?.serviceSections) return comp;
  const existing = new Map(comp.pages.filter((p) => p.pageType === 'service').map((p) => [p.route, p]));
  const service = chosen
    .map(({ slug, label }) => existing.get(`services/${slug}`) ?? verticalServicePage(vertical, slug, label))
    .filter((p): p is PageInstance => p !== null);
  return { ...comp, pages: [...comp.pages.filter((p) => p.pageType !== 'service'), ...service] };
}

/**
 * Bring a composition's town pages and spokes in line with the gate (area-page-sync.ts:
 * chosenAreaPages, chosenSpokePages, both deciding through @jdd/schema). Pure, and the twin of
 * syncServicePages: an existing page keeps its PageInstance (section ids, styles, renames); a new
 * one is built from the vertical; one no longer chosen is removed, and the export then redirects
 * its URL (L3). A spoke is kept only under a town page that exists.
 *
 * The /areas index arrives with the first town page and leaves with the last one, but only an
 * index this function added (templateId `<vertical>:areas`): an operator's own Service Areas page
 * is never touched. Its menu label is "Areas" (T2, approved by Xander 2026-11-12), so the menu
 * item shows only while a town page exists.
 *
 * A composition that isn't a vertical template, or whose vertical has no town page yet, comes
 * back unchanged.
 */
export const AREAS_NAV_LABEL = 'Areas';

export function syncAreaPages(
  comp: SiteComposition,
  areas: { town: string; slug: string }[],
  spokes: { townSlug: string; service: string; label: string }[],
): SiteComposition {
  const vertical = templateIdFor(comp);
  const vt = vertical ? verticalTemplateFor(vertical) : null;
  if (!vertical || !vt?.areaSections) return comp;
  const existing = new Map(comp.pages.filter((p) => p.pageType === 'area' || p.pageType === 'spoke').map((p) => [p.route, p]));
  const areaPages: PageInstance[] = areas.map(({ town, slug }) =>
    existing.get(`areas/${slug}`) ?? { route: `areas/${slug}`, pageType: 'area', label: town, templateId: `${vertical}:area`, navVisible: false, sections: vt.areaSections!() },
  );
  const live = new Set(areas.map((a) => a.slug));
  const spokePages: PageInstance[] = vt.spokeSections
    ? spokes
        .filter((s) => live.has(s.townSlug))
        .map(({ townSlug, service, label }) =>
          existing.get(`areas/${townSlug}/${service}`) ?? {
            route: `areas/${townSlug}/${service}`, pageType: 'spoke', label, templateId: `${vertical}:spoke`, navVisible: false, sections: vt.spokeSections!(),
          },
        )
    : [];
  const ownIndex = `${vertical}:areas`;
  let rest = comp.pages.filter((p) => p.pageType !== 'area' && p.pageType !== 'spoke');
  if (!areaPages.length) rest = rest.filter((p) => !(p.pageType === 'areas' && p.templateId === ownIndex));
  else if (vt.areasIndexSections && !rest.some((p) => p.pageType === 'areas')) {
    rest = [...rest, { route: 'areas', pageType: 'areas', label: AREAS_NAV_LABEL, templateId: ownIndex, navVisible: true, sections: vt.areasIndexSections() }];
  }
  return { ...comp, pages: [...rest, ...areaPages, ...spokePages] };
}

/** The routes of a composition's town pages and spokes, in order: what the Studio compares to
 *  tell whether syncAreaPages changed anything. */
export function areaPageRoutes(comp: SiteComposition): string[] {
  return comp.pages.filter((p) => p.pageType === 'area' || p.pageType === 'spoke' || p.pageType === 'areas').map((p) => p.route);
}

/** The slugs of a composition's service pages, in order: what the export writes into
 *  `content.servicePages` and the Studio injects into its preview, so components link only to
 *  pages that exist. */
export function servicePageSlugs(comp: SiteComposition): string[] {
  return comp.pages.filter((p) => p.pageType === 'service').map((p) => p.route.replace(/^services\//, ''));
}

/**
 * A vertical's town page, town + service page and /areas index (Xander approved the mockups
 * "HVAC Town Pages" on 2026-11-12). All three are the same three sections: the town header and
 * body tell the pages apart by the slugs wirePages and the Studio give them (none on the index),
 * and the vertical's final CTA gets a spoke's serviceSlug, so its form opens with the service.
 */
const townSections = (P: string) => () => [S('pageHeader', `${P}TownHeader`), S('trust', `${P}TownBody`), S('finalCta', `${P}FinalCta`)];
const townPages = (P: string) => ({ areaSections: townSections(P), spokeSections: townSections(P), areasIndexSections: townSections(P) });

/**
 * Several templates per industry (Xander, 2026-11-28: one menu of the industries, two templates in
 * each, one of them the Standard already built). A template's id is what a composition's page ids
 * start with ('hvac:area') and what its colour presets are found by, so each Standard keeps its
 * industry's id and nothing saved changes meaning. Another template has its own id.
 */
export type TemplateId = string;

export type SiteTemplate = VerticalTemplate & {
  id: TemplateId;
  vertical: VerticalId;
  /** The name the Studio's one list shows, naming no trade: "Ledger", "Full frame". Every template
   *  works for every industry (Xander, 2026-12-16), so each Standard has a name from its look too,
   *  approved word for word on 2026-12-19. */
  name: string;
  /** Set when the template has its own font; the Standard ones use their industry's. */
  pairingId?: string;
};

/** Each industry's Standard template, keyed by the industry. */
const STANDARDS: Partial<Record<VerticalId, VerticalTemplate & { name: string }>> = {
  hvac: {
    name: 'Ledger',
    label: 'HVAC — Standard',
    build: hvacTemplate,
    serviceSections: () => [S('pageHeader', 'HvacServiceHeader'), S('services', 'HvacServiceDetail'), S('finalCta', 'HvacFinalCta')],
    ...townPages('Hvac'),
  },
  roofing: {
    name: 'Estimate',
    label: 'Roofing — Standard',
    build: roofingTemplate,
    serviceSections: () => [S('pageHeader', 'RoofingServiceHeader'), S('services', 'RoofingServiceDetail'), S('finalCta', 'RoofingFinalCta')],
    ...townPages('Roofing'),
  },
  'lawn-care': {
    name: 'Garden',
    label: 'Lawn Care — Standard',
    build: lawnTemplate,
    serviceSections: () => [S('pageHeader', 'LawnServiceHeader'), S('services', 'LawnServiceDetail'), S('finalCta', 'LawnFinalCta')],
    ...townPages('Lawn'),
  },
  plumbing: {
    name: 'Split panel',
    label: 'Plumbing — Standard',
    build: plumbingTemplate,
    serviceSections: () => [S('pageHeader', 'PlumbingServiceHeader'), S('services', 'PlumbingServiceDetail'), S('finalCta', 'PlumbingFinalCta')],
    ...townPages('Plumbing'),
  },
  'car-detailing': {
    name: 'Glass',
    label: 'Car Detailing — Standard',
    build: detailTemplate,
    serviceSections: () => [S('pageHeader', 'DetailServiceHeader'), S('services', 'DetailServiceDetail'), S('finalCta', 'DetailFinalCta')],
    ...townPages('Detail'),
  },
  'pressure-washing': {
    name: 'Photo cards',
    label: 'Pressure Washing — Standard',
    build: washTemplate,
    serviceSections: () => [S('pageHeader', 'WashServiceHeader'), S('services', 'WashServiceDetail'), S('finalCta', 'WashFinalCta')],
    ...townPages('Wash'),
  },
};

/** Every template, in menu order: each industry's Standard first, then its others. */
/** Each industry's templates after its Standard, in menu order. */
const OTHER_TEMPLATES: Partial<Record<VerticalId, SiteTemplate[]>> = {
  hvac: [{
    id: 'hvac-frame',
    vertical: 'hvac',
    name: 'Full frame',
    label: 'HVAC — Full frame',
    pairingId: 'outfit',
    build: hvacFrameTemplate,
    serviceSections: () => [S('pageHeader', 'HvacFrameServiceHeader'), S('services', 'HvacFrameServiceDetail'), S('finalCta', 'HvacFrameFinalCta')],
    ...townPages('HvacFrame'),
  }],
  roofing: [{
    id: 'roofing-horizon',
    vertical: 'roofing',
    name: 'Horizon',
    label: 'Roofing — Horizon',
    pairingId: 'barlow',
    build: roofingHorizonTemplate,
    serviceSections: () => [S('pageHeader', 'RoofingHorizonServiceHeader'), S('services', 'RoofingHorizonServiceDetail'), S('finalCta', 'RoofingHorizonFinalCta')],
    ...townPages('RoofingHorizon'),
  }],
  plumbing: [{
    id: 'plumbing-desk',
    vertical: 'plumbing',
    name: 'Front desk',
    label: 'Plumbing — Front desk',
    pairingId: 'public-sans',
    build: plumbingDeskTemplate,
    serviceSections: () => [S('pageHeader', 'PlumbingDeskServiceHeader'), S('services', 'PlumbingDeskServiceDetail'), S('finalCta', 'PlumbingDeskFinalCta')],
    ...townPages('PlumbingDesk'),
  }],
  'car-detailing': [{
    id: 'car-detailing-lanes',
    vertical: 'car-detailing',
    name: 'Lanes',
    label: 'Car Detailing — Lanes',
    pairingId: 'familjen',
    build: detailLanesTemplate,
    serviceSections: () => [S('pageHeader', 'DetailLanesServiceHeader'), S('services', 'DetailLanesServiceDetail'), S('finalCta', 'DetailLanesFinalCta')],
    ...townPages('DetailLanes'),
  }],
  'lawn-care': [{
    id: 'lawn-planbar',
    vertical: 'lawn-care',
    name: 'Plan bar',
    label: 'Lawn Care — Plan bar',
    pairingId: 'albert-sans',
    build: lawnPlanBarTemplate,
    serviceSections: () => [S('pageHeader', 'LawnPlanBarServiceHeader'), S('services', 'LawnPlanBarServiceDetail'), S('finalCta', 'LawnPlanBarFinalCta')],
    ...townPages('LawnPlanBar'),
  }],
};

export const TEMPLATES: SiteTemplate[] = [
  ...(Object.entries(STANDARDS) as [VerticalId, VerticalTemplate & { name: string }][]).flatMap(([vertical, t]) => [
    { ...t, id: vertical, vertical },
    ...(OTHER_TEMPLATES[vertical] ?? []),
  ]),
];

/** Each industry's Standard template, keyed by the industry: the default for a new site. */
export const VERTICAL_TEMPLATES: Partial<Record<VerticalId, SiteTemplate>> = Object.fromEntries(
  TEMPLATES.filter((t) => t.id === t.vertical).map((t) => [t.vertical, t]),
);

/** A template by its id, or null. */
export function templateById(id: TemplateId | null | undefined): SiteTemplate | null {
  return TEMPLATES.find((t) => t.id === id) ?? null;
}

/** An industry's templates, Standard first. */
export function templatesFor(vertical: VerticalId): SiteTemplate[] {
  return TEMPLATES.filter((t) => t.vertical === vertical);
}

/** The industry a template belongs to, or null for an unknown id. */
export function verticalOfTemplate(id: TemplateId | null | undefined): VerticalId | null {
  return templateById(id)?.vertical ?? null;
}

/**
 * A template by id, or null when none is built yet. A Standard's id is its industry's, so an
 * industry id finds its Standard, as it always did.
 */
export function verticalTemplateFor(id: TemplateId): SiteTemplate | null {
  return templateById(id);
}

/**
 * The palette and type a template brings with it. A Standard brings its industry preset's (as
 * applying a template always did); another template its own first palette and its own font.
 */
type Look = { palette: ReturnType<typeof presetFor>['brand']['palette']; typography: ReturnType<typeof presetFor>['brand']['typography'] };

export function templateLook(id: TemplateId): Look {
  const t = templateById(id);
  const vertical = t?.vertical ?? (id as VerticalId);
  const preset = presetFor(vertical);
  if (!t || t.id === t.vertical) return { palette: preset.brand.palette, typography: preset.brand.typography };
  const own = presetsForTemplate(t.id)[0]?.palette;
  return {
    palette: own ? { ...preset.brand.palette, ...own } : preset.brand.palette,
    typography: t.pairingId ? typographyFor(t.pairingId) : preset.brand.typography,
  };
}

/**
 * The font a site wears after a template is applied (Xander, 2026-12-20: "any template could
 * technically use any font"). The font is the client's, picked in the Studio's Fonts drawer, so a
 * template keeps whatever the site already has; only a site with no font yet takes the template's.
 */
export function typographyAfterTemplate(edits: Record<string, unknown>, look: Look): Look['typography'] {
  return (edits['brand.typography'] as Look['typography'] | undefined) ?? look.typography;
}

/**
 * The template a composition was built from, or null when it is not one of them.
 *
 * Matched on the chrome (nav + footer), which every template sets and which is unique to it.
 * The Templates popover used to highlight the INTAKE vertical instead, so after applying another
 * vertical's template it still marked the intake one as chosen.
 */
export function templateIdFor(composition: SiteComposition): TemplateId | null {
  for (const t of TEMPLATES) {
    const { chrome } = t.build();
    if (chrome.nav.name === composition.chrome.nav.name && chrome.footer.name === composition.chrome.footer.name) {
      return t.id;
    }
  }
  return null;
}

/** Build the whole-site composition for a template, or null for an unknown id. */
export function applyTemplate(id: TemplateId): SiteComposition | null {
  return templateById(id)?.build() ?? null;
}

/** Build the whole-site composition for an industry's Standard, or null when it has none. */
export function applyVerticalTemplate(vertical: VerticalId): SiteComposition | null {
  return VERTICAL_TEMPLATES[vertical]?.build() ?? null;
}
