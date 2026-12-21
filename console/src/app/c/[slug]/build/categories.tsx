import { leadModeFor } from '@/lib/leadMode';
import type { ReactNode } from 'react';
import NavMinimal, { meta as navMinimalMeta } from '@/components/catalog/nav/NavMinimal';
import PageHeaderSimple, { meta as pageHeaderSimpleMeta } from '@/components/catalog/pageHeader/PageHeaderSimple';
import HeroSplit, { meta as heroSplitMeta } from '@/components/catalog/hero/HeroSplit';
import HeroFormFocus, { meta as heroFormMeta } from '@/components/catalog/hero/HeroFormFocus';
import HeroOverlap, { meta as heroOverlapMeta } from '@/components/catalog/hero/HeroOverlap';
import AboutFeature, { meta as aboutFeatureMeta } from '@/components/catalog/about/AboutFeature';
import AboutStory, { meta as aboutStoryMeta } from '@/components/catalog/about/AboutStory';
import RecentJobsGrid, { meta as recentJobsGridMeta } from '@/components/catalog/work/RecentJobsGrid';
import BeforeAfter, { meta as beforeAfterMeta } from '@/components/catalog/work/BeforeAfter';
import TrustBadges, { meta as trustBadgesMeta } from '@/components/catalog/trust/TrustBadges';
import FinalCtaBanner, { meta as finalCtaBannerMeta } from '@/components/catalog/finalCta/FinalCtaBanner';
import FinalCtaSimple, { meta as finalCtaSimpleMeta } from '@/components/catalog/finalCta/FinalCtaSimple';
import FinalCtaSplit, { meta as finalCtaSplitMeta } from '@/components/catalog/finalCta/FinalCtaSplit';
import ServicesGrid, { meta as servicesGridMeta } from '@/components/catalog/services/ServicesGrid';
import ServicesAccordion, { meta as servicesAccordionMeta } from '@/components/catalog/services/ServicesAccordion';
import ServicesPanel, { meta as servicesPanelMeta } from '@/components/catalog/services/ServicesPanel';
import FaqAccordion, { meta as faqAccordionMeta } from '@/components/catalog/faq/FaqAccordion';
import FaqStickyAside, { meta as faqStickyAsideMeta } from '@/components/catalog/faq/FaqStickyAside';
import TestimonialsGrid, { meta as testimonialsGridMeta } from '@/components/catalog/testimonials/TestimonialsGrid';
import TestimonialsCarousel from '@/components/catalog/testimonials/TestimonialsCarousel';
import ServicesShowcase, { meta as servicesShowcaseMeta } from '@/components/catalog/services/ServicesShowcase';
import ServicesSpotlight, { meta as servicesSpotlightMeta } from '@/components/catalog/services/ServicesSpotlight';
import WorkSpotlight, { meta as workSpotlightMeta } from '@/components/catalog/work/WorkSpotlight';
import WorkMasonry, { meta as workMasonryMeta } from '@/components/catalog/work/WorkMasonry';
import TestimonialsMarquee, { meta as testimonialsMarqueeMeta } from '@/components/catalog/testimonials/TestimonialsMarquee';
import DifferentiatorsIndex, { meta as differentiatorsIndexMeta } from '@/components/catalog/differentiators/DifferentiatorsIndex';
import DifferentiatorsPanels, { meta as differentiatorsPanelsMeta } from '@/components/catalog/differentiators/DifferentiatorsPanels';
import DifferentiatorsRail, { meta as differentiatorsRailMeta } from '@/components/catalog/differentiators/DifferentiatorsRail';
import StatsBand, { meta as statsBandMeta } from '@/components/catalog/stats/StatsBand';
import StatsLedger, { meta as statsLedgerMeta } from '@/components/catalog/stats/StatsLedger';
import PageHeaderEditorial, { meta as pageHeaderEditorialMeta } from '@/components/catalog/pageHeader/PageHeaderEditorial';
import PageHeaderOverlap, { meta as pageHeaderOverlapMeta } from '@/components/catalog/pageHeader/PageHeaderOverlap';
import PageHeaderMinimal, { meta as pageHeaderMinimalMeta } from '@/components/catalog/pageHeader/PageHeaderMinimal';
import AboutSticky, { meta as aboutStickyMeta } from '@/components/catalog/about/AboutSticky';
import FaqIndex, { meta as faqIndexMeta } from '@/components/catalog/faq/FaqIndex';
import ContactSplit, { meta as contactSplitMeta } from '@/components/catalog/contact/ContactSplit';
import ContactCardOverlap, { meta as contactCardOverlapMeta } from '@/components/catalog/contact/ContactCardOverlap';
import ContactInlineStrip, { meta as contactInlineStripMeta } from '@/components/catalog/contact/ContactInlineStrip';
import FooterColumns, { meta as footerColumnsMeta } from '@/components/catalog/footer/FooterColumns';
import FooterMinimal, { meta as footerMinimalMeta } from '@/components/catalog/footer/FooterMinimal';
// Neither SEO variant has a default export — their only rendered output was code that
// wirePage never imported. SeoPreviewBody shows what each variant actually produces.
import { meta as seoDefaultMeta } from '@/components/catalog/seo/SeoDefault';
import { buildJsonLd } from '@template/lib/structuredData';
import { meta as seoLocalBusinessMeta } from '@/components/catalog/seo/SeoLocalBusiness';
// New trade-specific + motion-flagship variants
import NavEmergencyBar, { meta as navEmergencyMeta } from '@/components/catalog/nav/NavEmergencyBar';
import TrustReviewsAggregate, { meta as trustReviewsMeta } from '@/components/catalog/trust/TrustReviewsAggregate';
import ServiceArea, { meta as serviceAreaMeta } from '@/components/catalog/trust/ServiceArea';
// Bespoke HVAC vertical-template components (fixed designs, no skin). Composed by
// VERTICAL_TEMPLATES, not offered individually — registered here so the Studio preview and
// compose-page can render them. See src/components/CATALOG-LEGACY.md.
import HvacNav, { meta as hvacNavMeta } from '@/components/catalog/nav/HvacNav';
import HvacHero, { meta as hvacHeroMeta } from '@/components/catalog/hero/HvacHero';
import HvacStatBand, { meta as hvacStatBandMeta } from '@/components/catalog/stats/HvacStatBand';
import HvacServices, { meta as hvacServicesMeta } from '@/components/catalog/services/HvacServices';
import HvacServiceArea, { meta as hvacServiceAreaMeta } from '@/components/catalog/trust/HvacServiceArea';
import HvacFaq, { meta as hvacFaqMeta } from '@/components/catalog/faq/HvacFaq';
import HvacReviews, { meta as hvacReviewsMeta } from '@/components/catalog/testimonials/HvacReviews';
import HvacFinalCta, { meta as hvacFinalCtaMeta } from '@/components/catalog/finalCta/HvacFinalCta';
import HvacFooter, { meta as hvacFooterMeta } from '@/components/catalog/footer/HvacFooter';
import HvacPageHeader, { meta as hvacPageHeaderMeta } from '@/components/catalog/pageHeader/HvacPageHeader';
// Per-service pages (service-page-spec.md): the header and body take serviceSlug, which only a
// service page has, so compose-page.tsx renders them on those pages; here they render nothing.
import HvacServiceHeader, { meta as hvacServiceHeaderMeta } from '@/components/catalog/pageHeader/HvacServiceHeader';
import HvacServiceDetail, { meta as hvacServiceDetailMeta } from '@/components/catalog/services/HvacServiceDetail';
import DetailServiceHeader, { meta as detailServiceHeaderMeta } from '@/components/catalog/pageHeader/DetailServiceHeader';
import DetailServiceDetail, { meta as detailServiceDetailMeta } from '@/components/catalog/services/DetailServiceDetail';
import LawnServiceHeader, { meta as lawnServiceHeaderMeta } from '@/components/catalog/pageHeader/LawnServiceHeader';
import LawnServiceDetail, { meta as lawnServiceDetailMeta } from '@/components/catalog/services/LawnServiceDetail';
import PlumbingServiceHeader, { meta as plumbingServiceHeaderMeta } from '@/components/catalog/pageHeader/PlumbingServiceHeader';
import PlumbingServiceDetail, { meta as plumbingServiceDetailMeta } from '@/components/catalog/services/PlumbingServiceDetail';
import RoofingServiceHeader, { meta as roofingServiceHeaderMeta } from '@/components/catalog/pageHeader/RoofingServiceHeader';
import RoofingHorizonServiceHeader, { meta as roofingHorizonServiceHeaderMeta } from '@/components/catalog/pageHeader/RoofingHorizonServiceHeader';
import PlumbingDeskServiceHeader, { meta as plumbingDeskServiceHeaderMeta } from '@/components/catalog/pageHeader/PlumbingDeskServiceHeader';
import LawnPlanBarServiceHeader, { meta as lawnPlanBarServiceHeaderMeta } from '@/components/catalog/pageHeader/LawnPlanBarServiceHeader';
import RoofingServiceDetail, { meta as roofingServiceDetailMeta } from '@/components/catalog/services/RoofingServiceDetail';
import RoofingHorizonServiceDetail, { meta as roofingHorizonServiceDetailMeta } from '@/components/catalog/services/RoofingHorizonServiceDetail';
import PlumbingDeskServiceDetail, { meta as plumbingDeskServiceDetailMeta } from '@/components/catalog/services/PlumbingDeskServiceDetail';
import LawnPlanBarServiceDetail, { meta as lawnPlanBarServiceDetailMeta } from '@/components/catalog/services/LawnPlanBarServiceDetail';
import HvacAbout, { meta as hvacAboutMeta } from '@/components/catalog/about/HvacAbout';
import HvacContact, { meta as hvacContactMeta } from '@/components/catalog/contact/HvacContact';
// Bespoke Roofing vertical-template components (vertical-templates-v1 Phase 5). Same contract
// as the Hvac* set above: fixed designs, no skin, composed by VERTICAL_TEMPLATES.
import RoofingNav, { meta as roofingNavMeta } from '@/components/catalog/nav/RoofingNav';
import RoofingHorizonNav, { meta as roofingHorizonNavMeta } from '@/components/catalog/nav/RoofingHorizonNav';
import PlumbingDeskNav, { meta as plumbingDeskNavMeta } from '@/components/catalog/nav/PlumbingDeskNav';
import LawnPlanBarNav, { meta as lawnPlanBarNavMeta } from '@/components/catalog/nav/LawnPlanBarNav';
import RoofingHero, { meta as roofingHeroMeta } from '@/components/catalog/hero/RoofingHero';
import RoofingHorizonHero, { meta as roofingHorizonHeroMeta } from '@/components/catalog/hero/RoofingHorizonHero';
import PlumbingDeskHero, { meta as plumbingDeskHeroMeta } from '@/components/catalog/hero/PlumbingDeskHero';
import LawnPlanBarHero, { meta as lawnPlanBarHeroMeta } from '@/components/catalog/hero/LawnPlanBarHero';
import RoofingStats, { meta as roofingStatsMeta } from '@/components/catalog/stats/RoofingStats';
import RoofingHorizonStats, { meta as roofingHorizonStatsMeta } from '@/components/catalog/stats/RoofingHorizonStats';
import PlumbingDeskStats, { meta as plumbingDeskStatsMeta } from '@/components/catalog/stats/PlumbingDeskStats';
import LawnPlanBarStats, { meta as lawnPlanBarStatsMeta } from '@/components/catalog/stats/LawnPlanBarStats';
import RoofingServices, { meta as roofingServicesMeta } from '@/components/catalog/services/RoofingServices';
import RoofingHorizonServices, { meta as roofingHorizonServicesMeta } from '@/components/catalog/services/RoofingHorizonServices';
import PlumbingDeskServices, { meta as plumbingDeskServicesMeta } from '@/components/catalog/services/PlumbingDeskServices';
import LawnPlanBarServices, { meta as lawnPlanBarServicesMeta } from '@/components/catalog/services/LawnPlanBarServices';
import RoofingTrust, { meta as roofingTrustMeta } from '@/components/catalog/trust/RoofingTrust';
import RoofingHorizonCoverage, { meta as roofingHorizonCoverageMeta } from '@/components/catalog/trust/RoofingHorizonCoverage';
import PlumbingDeskCoverage, { meta as plumbingDeskCoverageMeta } from '@/components/catalog/trust/PlumbingDeskCoverage';
import LawnPlanBarCoverage, { meta as lawnPlanBarCoverageMeta } from '@/components/catalog/trust/LawnPlanBarCoverage';
import RoofingFaq, { meta as roofingFaqMeta } from '@/components/catalog/faq/RoofingFaq';
import RoofingHorizonFaq, { meta as roofingHorizonFaqMeta } from '@/components/catalog/faq/RoofingHorizonFaq';
import PlumbingDeskFaq, { meta as plumbingDeskFaqMeta } from '@/components/catalog/faq/PlumbingDeskFaq';
import LawnPlanBarFaq, { meta as lawnPlanBarFaqMeta } from '@/components/catalog/faq/LawnPlanBarFaq';
import RoofingReviews, { meta as roofingReviewsMeta } from '@/components/catalog/testimonials/RoofingReviews';
import RoofingHorizonReviews, { meta as roofingHorizonReviewsMeta } from '@/components/catalog/testimonials/RoofingHorizonReviews';
import PlumbingDeskReviews, { meta as plumbingDeskReviewsMeta } from '@/components/catalog/testimonials/PlumbingDeskReviews';
import LawnPlanBarReviews, { meta as lawnPlanBarReviewsMeta } from '@/components/catalog/testimonials/LawnPlanBarReviews';
import RoofingFinalCta, { meta as roofingFinalCtaMeta } from '@/components/catalog/finalCta/RoofingFinalCta';
import RoofingHorizonFinalCta, { meta as roofingHorizonFinalCtaMeta } from '@/components/catalog/finalCta/RoofingHorizonFinalCta';
import PlumbingDeskFinalCta, { meta as plumbingDeskFinalCtaMeta } from '@/components/catalog/finalCta/PlumbingDeskFinalCta';
import LawnPlanBarFinalCta, { meta as lawnPlanBarFinalCtaMeta } from '@/components/catalog/finalCta/LawnPlanBarFinalCta';
import RoofingFooter, { meta as roofingFooterMeta } from '@/components/catalog/footer/RoofingFooter';
import RoofingHorizonFooter, { meta as roofingHorizonFooterMeta } from '@/components/catalog/footer/RoofingHorizonFooter';
import PlumbingDeskFooter, { meta as plumbingDeskFooterMeta } from '@/components/catalog/footer/PlumbingDeskFooter';
import LawnPlanBarFooter, { meta as lawnPlanBarFooterMeta } from '@/components/catalog/footer/LawnPlanBarFooter';
import RoofingPageHeader, { meta as roofingPageHeaderMeta } from '@/components/catalog/pageHeader/RoofingPageHeader';
import RoofingHorizonPageHeader, { meta as roofingHorizonPageHeaderMeta } from '@/components/catalog/pageHeader/RoofingHorizonPageHeader';
import PlumbingDeskPageHeader, { meta as plumbingDeskPageHeaderMeta } from '@/components/catalog/pageHeader/PlumbingDeskPageHeader';
import LawnPlanBarPageHeader, { meta as lawnPlanBarPageHeaderMeta } from '@/components/catalog/pageHeader/LawnPlanBarPageHeader';
import RoofingAbout, { meta as roofingAboutMeta } from '@/components/catalog/about/RoofingAbout';
import RoofingHorizonAbout, { meta as roofingHorizonAboutMeta } from '@/components/catalog/about/RoofingHorizonAbout';
import PlumbingDeskAbout, { meta as plumbingDeskAboutMeta } from '@/components/catalog/about/PlumbingDeskAbout';
import LawnPlanBarAbout, { meta as lawnPlanBarAboutMeta } from '@/components/catalog/about/LawnPlanBarAbout';
import RoofingContact, { meta as roofingContactMeta } from '@/components/catalog/contact/RoofingContact';
import RoofingHorizonContact, { meta as roofingHorizonContactMeta } from '@/components/catalog/contact/RoofingHorizonContact';
import PlumbingDeskContact, { meta as plumbingDeskContactMeta } from '@/components/catalog/contact/PlumbingDeskContact';
import LawnPlanBarContact, { meta as lawnPlanBarContactMeta } from '@/components/catalog/contact/LawnPlanBarContact';
// Bespoke Lawn Care vertical-template components (vertical-templates-v1 Phase 6). Same
// contract as Hvac*/Roofing*: fixed designs, no skin, composed by VERTICAL_TEMPLATES.
import LawnNav, { meta as lawnNavMeta } from '@/components/catalog/nav/LawnNav';
import LawnHero, { meta as lawnHeroMeta } from '@/components/catalog/hero/LawnHero';
import LawnStats, { meta as lawnStatsMeta } from '@/components/catalog/stats/LawnStats';
import LawnServices, { meta as lawnServicesMeta } from '@/components/catalog/services/LawnServices';
import LawnTrust, { meta as lawnTrustMeta } from '@/components/catalog/trust/LawnTrust';
import LawnFaq, { meta as lawnFaqMeta } from '@/components/catalog/faq/LawnFaq';
import LawnReviews, { meta as lawnReviewsMeta } from '@/components/catalog/testimonials/LawnReviews';
import LawnFinalCta, { meta as lawnFinalCtaMeta } from '@/components/catalog/finalCta/LawnFinalCta';
import LawnFooter, { meta as lawnFooterMeta } from '@/components/catalog/footer/LawnFooter';
import LawnPageHeader, { meta as lawnPageHeaderMeta } from '@/components/catalog/pageHeader/LawnPageHeader';
import LawnAbout, { meta as lawnAboutMeta } from '@/components/catalog/about/LawnAbout';
import LawnContact, { meta as lawnContactMeta } from '@/components/catalog/contact/LawnContact';
// Bespoke Plumbing vertical-template components (vertical-templates-v1 Phase 8). Same
// contract as Hvac*/Roofing*/Lawn*: fixed designs, no skin, composed by VERTICAL_TEMPLATES.
import PlumbingNav, { meta as plumbingNavMeta } from '@/components/catalog/nav/PlumbingNav';
import PlumbingHero, { meta as plumbingHeroMeta } from '@/components/catalog/hero/PlumbingHero';
import PlumbingStats, { meta as plumbingStatsMeta } from '@/components/catalog/stats/PlumbingStats';
import PlumbingServices, { meta as plumbingServicesMeta } from '@/components/catalog/services/PlumbingServices';
import PlumbingTrust, { meta as plumbingTrustMeta } from '@/components/catalog/trust/PlumbingTrust';
import PlumbingFaq, { meta as plumbingFaqMeta } from '@/components/catalog/faq/PlumbingFaq';
import PlumbingReviews, { meta as plumbingReviewsMeta } from '@/components/catalog/testimonials/PlumbingReviews';
import PlumbingFinalCta, { meta as plumbingFinalCtaMeta } from '@/components/catalog/finalCta/PlumbingFinalCta';
import PlumbingFooter, { meta as plumbingFooterMeta } from '@/components/catalog/footer/PlumbingFooter';
import PlumbingPageHeader, { meta as plumbingPageHeaderMeta } from '@/components/catalog/pageHeader/PlumbingPageHeader';
import PlumbingAbout, { meta as plumbingAboutMeta } from '@/components/catalog/about/PlumbingAbout';
import PlumbingContact, { meta as plumbingContactMeta } from '@/components/catalog/contact/PlumbingContact';
// Bespoke Car Detailing vertical-template components (vertical-templates-v1 Phase 9, last
// vertical). Same contract as Hvac*/Roofing*/Lawn*/Plumbing*: fixed designs, no skin, composed
// by VERTICAL_TEMPLATES.
import DetailNav, { meta as detailNavMeta } from '@/components/catalog/nav/DetailNav';
import DetailHero, { meta as detailHeroMeta } from '@/components/catalog/hero/DetailHero';
import DetailStats, { meta as detailStatsMeta } from '@/components/catalog/stats/DetailStats';
import DetailServices, { meta as detailServicesMeta } from '@/components/catalog/services/DetailServices';
import DetailTrust, { meta as detailTrustMeta } from '@/components/catalog/trust/DetailTrust';
import DetailFaq, { meta as detailFaqMeta } from '@/components/catalog/faq/DetailFaq';
import DetailReviews, { meta as detailReviewsMeta } from '@/components/catalog/testimonials/DetailReviews';
import DetailFinalCta, { meta as detailFinalCtaMeta } from '@/components/catalog/finalCta/DetailFinalCta';
import DetailFooter, { meta as detailFooterMeta } from '@/components/catalog/footer/DetailFooter';
import DetailPageHeader, { meta as detailPageHeaderMeta } from '@/components/catalog/pageHeader/DetailPageHeader';
import DetailAbout, { meta as detailAboutMeta } from '@/components/catalog/about/DetailAbout';
import DetailContact, { meta as detailContactMeta } from '@/components/catalog/contact/DetailContact';
// Town pages, town + service pages and the /areas index (local SEO, Xander 2026-11-12). Shown here
// without a town, which is the /areas index; compose-page.tsx gives them their slugs on a town page.
import HvacTownHeader, { meta as hvacTownHeaderMeta } from '@/components/catalog/pageHeader/HvacTownHeader';
import HvacTownBody, { meta as hvacTownBodyMeta } from '@/components/catalog/trust/HvacTownBody';
import RoofingTownHeader, { meta as roofingTownHeaderMeta } from '@/components/catalog/pageHeader/RoofingTownHeader';
import RoofingHorizonTownHeader, { meta as roofingHorizonTownHeaderMeta } from '@/components/catalog/pageHeader/RoofingHorizonTownHeader';
import PlumbingDeskTownHeader, { meta as plumbingDeskTownHeaderMeta } from '@/components/catalog/pageHeader/PlumbingDeskTownHeader';
import LawnPlanBarTownHeader, { meta as lawnPlanBarTownHeaderMeta } from '@/components/catalog/pageHeader/LawnPlanBarTownHeader';
import RoofingTownBody, { meta as roofingTownBodyMeta } from '@/components/catalog/trust/RoofingTownBody';
import RoofingHorizonTownBody, { meta as roofingHorizonTownBodyMeta } from '@/components/catalog/trust/RoofingHorizonTownBody';
import PlumbingDeskTownBody, { meta as plumbingDeskTownBodyMeta } from '@/components/catalog/trust/PlumbingDeskTownBody';
import LawnPlanBarTownBody, { meta as lawnPlanBarTownBodyMeta } from '@/components/catalog/trust/LawnPlanBarTownBody';
import LawnTownHeader, { meta as lawnTownHeaderMeta } from '@/components/catalog/pageHeader/LawnTownHeader';
import LawnTownBody, { meta as lawnTownBodyMeta } from '@/components/catalog/trust/LawnTownBody';
import PlumbingTownHeader, { meta as plumbingTownHeaderMeta } from '@/components/catalog/pageHeader/PlumbingTownHeader';
import PlumbingTownBody, { meta as plumbingTownBodyMeta } from '@/components/catalog/trust/PlumbingTownBody';
import DetailTownHeader, { meta as detailTownHeaderMeta } from '@/components/catalog/pageHeader/DetailTownHeader';
import DetailTownBody, { meta as detailTownBodyMeta } from '@/components/catalog/trust/DetailTownBody';
// Pressure washing (Xander, approved 2026-11-18): the Wash* set, the same contract as Detail*.
import WashNav, { meta as washNavMeta } from '@/components/catalog/nav/WashNav';
import HvacFrameNav, { meta as hvacFrameNavMeta } from '@/components/catalog/nav/HvacFrameNav';
import DetailLanesNav, { meta as detailLanesNavMeta } from '@/components/catalog/nav/DetailLanesNav';
import WashHero, { meta as washHeroMeta } from '@/components/catalog/hero/WashHero';
import HvacFrameHero, { meta as hvacFrameHeroMeta } from '@/components/catalog/hero/HvacFrameHero';
import DetailLanesHero, { meta as detailLanesHeroMeta } from '@/components/catalog/hero/DetailLanesHero';
import WashStats, { meta as washStatsMeta } from '@/components/catalog/stats/WashStats';
import HvacFrameStats, { meta as hvacFrameStatsMeta } from '@/components/catalog/stats/HvacFrameStats';
import DetailLanesStats, { meta as detailLanesStatsMeta } from '@/components/catalog/stats/DetailLanesStats';
import WashServices, { meta as washServicesMeta } from '@/components/catalog/services/WashServices';
import HvacFrameServices, { meta as hvacFrameServicesMeta } from '@/components/catalog/services/HvacFrameServices';
import DetailLanesServices, { meta as detailLanesServicesMeta } from '@/components/catalog/services/DetailLanesServices';
import WashTrust, { meta as washTrustMeta } from '@/components/catalog/trust/WashTrust';
import WashFaq, { meta as washFaqMeta } from '@/components/catalog/faq/WashFaq';
import HvacFrameFaq, { meta as hvacFrameFaqMeta } from '@/components/catalog/faq/HvacFrameFaq';
import DetailLanesFaq, { meta as detailLanesFaqMeta } from '@/components/catalog/faq/DetailLanesFaq';
import WashReviews, { meta as washReviewsMeta } from '@/components/catalog/testimonials/WashReviews';
import HvacFrameReviews, { meta as hvacFrameReviewsMeta } from '@/components/catalog/testimonials/HvacFrameReviews';
import DetailLanesReviews, { meta as detailLanesReviewsMeta } from '@/components/catalog/testimonials/DetailLanesReviews';
import WashFinalCta, { meta as washFinalCtaMeta } from '@/components/catalog/finalCta/WashFinalCta';
import HvacFrameFinalCta, { meta as hvacFrameFinalCtaMeta } from '@/components/catalog/finalCta/HvacFrameFinalCta';
import DetailLanesFinalCta, { meta as detailLanesFinalCtaMeta } from '@/components/catalog/finalCta/DetailLanesFinalCta';
import WashFooter, { meta as washFooterMeta } from '@/components/catalog/footer/WashFooter';
import HvacFrameFooter, { meta as hvacFrameFooterMeta } from '@/components/catalog/footer/HvacFrameFooter';
import DetailLanesFooter, { meta as detailLanesFooterMeta } from '@/components/catalog/footer/DetailLanesFooter';
import WashPageHeader, { meta as washPageHeaderMeta } from '@/components/catalog/pageHeader/WashPageHeader';
import HvacFramePageHeader, { meta as hvacFramePageHeaderMeta } from '@/components/catalog/pageHeader/HvacFramePageHeader';
import DetailLanesPageHeader, { meta as detailLanesPageHeaderMeta } from '@/components/catalog/pageHeader/DetailLanesPageHeader';
import WashAbout, { meta as washAboutMeta } from '@/components/catalog/about/WashAbout';
import HvacFrameAbout, { meta as hvacFrameAboutMeta } from '@/components/catalog/about/HvacFrameAbout';
import DetailLanesAbout, { meta as detailLanesAboutMeta } from '@/components/catalog/about/DetailLanesAbout';
import WashContact, { meta as washContactMeta } from '@/components/catalog/contact/WashContact';
import HvacFrameContact, { meta as hvacFrameContactMeta } from '@/components/catalog/contact/HvacFrameContact';
import DetailLanesContact, { meta as detailLanesContactMeta } from '@/components/catalog/contact/DetailLanesContact';
import WashServiceHeader, { meta as washServiceHeaderMeta } from '@/components/catalog/pageHeader/WashServiceHeader';
import HvacFrameServiceHeader, { meta as hvacFrameServiceHeaderMeta } from '@/components/catalog/pageHeader/HvacFrameServiceHeader';
import DetailLanesServiceHeader, { meta as detailLanesServiceHeaderMeta } from '@/components/catalog/pageHeader/DetailLanesServiceHeader';
import WashServiceDetail, { meta as washServiceDetailMeta } from '@/components/catalog/services/WashServiceDetail';
import HvacFrameServiceDetail, { meta as hvacFrameServiceDetailMeta } from '@/components/catalog/services/HvacFrameServiceDetail';
import DetailLanesServiceDetail, { meta as detailLanesServiceDetailMeta } from '@/components/catalog/services/DetailLanesServiceDetail';
import WashTownHeader, { meta as washTownHeaderMeta } from '@/components/catalog/pageHeader/WashTownHeader';
import HvacFrameTownHeader, { meta as hvacFrameTownHeaderMeta } from '@/components/catalog/pageHeader/HvacFrameTownHeader';
import DetailLanesTownHeader, { meta as detailLanesTownHeaderMeta } from '@/components/catalog/pageHeader/DetailLanesTownHeader';
import WashTownBody, { meta as washTownBodyMeta } from '@/components/catalog/trust/WashTownBody';
import HvacFrameTownBody, { meta as hvacFrameTownBodyMeta } from '@/components/catalog/trust/HvacFrameTownBody';
import DetailLanesTownBody, { meta as detailLanesTownBodyMeta } from '@/components/catalog/trust/DetailLanesTownBody';
import WashWork, { meta as washWorkMeta } from '@/components/catalog/work/WashWork';
import HvacFrameWork, { meta as hvacFrameWorkMeta } from '@/components/catalog/work/HvacFrameWork';
import HvacJobs, { meta as hvacJobsMeta } from '@/components/catalog/work/HvacJobs';
import HvacOwner, { meta as hvacOwnerMeta } from '@/components/catalog/about/HvacOwner';
import RoofingJobs, { meta as roofingJobsMeta } from '@/components/catalog/work/RoofingJobs';
import RoofingOwner, { meta as roofingOwnerMeta } from '@/components/catalog/about/RoofingOwner';
import DetailJobs, { meta as detailJobsMeta } from '@/components/catalog/work/DetailJobs';
import DetailOwner, { meta as detailOwnerMeta } from '@/components/catalog/about/DetailOwner';
import PlumbingJobs, { meta as plumbingJobsMeta } from '@/components/catalog/work/PlumbingJobs';
import PlumbingOwner, { meta as plumbingOwnerMeta } from '@/components/catalog/about/PlumbingOwner';
import LawnJobs, { meta as lawnJobsMeta } from '@/components/catalog/work/LawnJobs';
import LawnOwner, { meta as lawnOwnerMeta } from '@/components/catalog/about/LawnOwner';
import WashServiceArea, { meta as washServiceAreaMeta } from '@/components/catalog/trust/WashServiceArea';
import HvacFrameServiceArea, { meta as hvacFrameServiceAreaMeta } from '@/components/catalog/trust/HvacFrameServiceArea';
import DetailLanesServiceArea, { meta as detailLanesServiceAreaMeta } from '@/components/catalog/trust/DetailLanesServiceArea';

import SeoPreviewBody from './SeoPreviewBody';
import type { SiteContent } from '@/data/site';
import { skinsFor, type SkinId } from '@/lib/skins';

export type VariantEntry = {
  name: string;
  id: string;
  label: string;
  skins: { id: SkinId; label: string }[];
  render: (skin: SkinId) => ReactNode;
  /** Lead-capture mode, used to gate finalCta/contact variants by plan tier. */
  leadMode?: 'phone' | 'email';
};

export type CategoryEntry = {
  id: 'nav' | 'pageHeader' | 'hero' | 'trust' | 'differentiators' | 'about' | 'services' | 'work' | 'stats' | 'testimonials' | 'faq' | 'finalCta' | 'contact' | 'footer' | 'seo';
  label: string;
  iconName: 'Compass' | 'Sun' | 'SealCheck' | 'Users' | 'ListChecks' | 'Briefcase' | 'Star' | 'Question' | 'Megaphone' | 'Phone' | 'Article' | 'Code' | 'Lightning' | 'ChartBar';
  variants: VariantEntry[];
};

/** Build the studio's component catalog bound to the current effective content. */
export function buildCategories(effective: SiteContent): CategoryEntry[] {
  // Starter clients capture leads by email; growth/enterprise by phone callback.
  //
  // A variant with NO `leadMode` adapts to either — it reads `_meta.selectedPlan` itself and
  // hands the mode to <LeadForm>. Those are always shown. Only a variant that hard-codes one
  // mode gets filtered by plan.
  //
  // This used to be `(v.leadMode ?? 'phone') === …`, which defaulted an absent leadMode to
  // 'phone' and so hid every adapting variant from starter clients. Combined with the
  // `*Starter` duplicates being the only email-mode variants — and none of them appearing in
  // the export allowlist — a starter client could not be built at all. Both halves of that
  // are now fixed; see the note in lib/export.ts CATALOG.
  const planMode = leadModeFor(effective._meta?.selectedPlan);
  const forPlan = (v: VariantEntry) => v.leadMode === undefined || v.leadMode === planMode;

  return [
    {
      id: 'nav',
      label: 'Nav',
      iconName: 'Compass',
      variants: [
        { name: 'NavMinimal',         id: navMinimalMeta.id,      label: navMinimalMeta.label,      skins: skinsFor('NavMinimal'),      render: (skin) => <NavMinimal content={effective} skin={skin} /> },
        { name: 'NavEmergencyBar',    id: navEmergencyMeta.id,    label: navEmergencyMeta.label,    skins: skinsFor('NavEmergencyBar'), render: (skin) => <NavEmergencyBar content={effective} skin={skin} /> },
        { name: 'HvacNav',            id: hvacNavMeta.id,         label: hvacNavMeta.label,         skins: skinsFor('HvacNav'),         render: () => <HvacNav content={effective} /> },
        { name: 'RoofingNav',         id: roofingNavMeta.id,      label: roofingNavMeta.label,      skins: skinsFor('RoofingNav'),      render: () => <RoofingNav content={effective} /> },
        { name: 'RoofingHorizonNav',         id: roofingHorizonNavMeta.id,      label: roofingHorizonNavMeta.label,      skins: skinsFor('RoofingHorizonNav'),      render: () => <RoofingHorizonNav content={effective} /> },
        { name: 'PlumbingDeskNav',         id: plumbingDeskNavMeta.id,      label: plumbingDeskNavMeta.label,      skins: skinsFor('PlumbingDeskNav'),      render: () => <PlumbingDeskNav content={effective} /> },
        { name: 'LawnPlanBarNav',         id: lawnPlanBarNavMeta.id,      label: lawnPlanBarNavMeta.label,      skins: skinsFor('LawnPlanBarNav'),      render: () => <LawnPlanBarNav content={effective} /> },
        { name: 'LawnNav',            id: lawnNavMeta.id,         label: lawnNavMeta.label,         skins: skinsFor('LawnNav'),         render: () => <LawnNav content={effective} /> },
        { name: 'PlumbingNav',        id: plumbingNavMeta.id,     label: plumbingNavMeta.label,     skins: skinsFor('PlumbingNav'),     render: () => <PlumbingNav content={effective} /> },
        { name: 'DetailNav',          id: detailNavMeta.id,       label: detailNavMeta.label,       skins: skinsFor('DetailNav'),       render: () => <DetailNav content={effective} /> },
        { name: 'WashNav',          id: washNavMeta.id,       label: washNavMeta.label,       skins: skinsFor('WashNav'),       render: () => <WashNav content={effective} /> },
        { name: 'HvacFrameNav',          id: hvacFrameNavMeta.id,       label: hvacFrameNavMeta.label,       skins: skinsFor('HvacFrameNav'),       render: () => <HvacFrameNav content={effective} /> },
        { name: 'DetailLanesNav',          id: detailLanesNavMeta.id,       label: detailLanesNavMeta.label,       skins: skinsFor('DetailLanesNav'),       render: () => <DetailLanesNav content={effective} /> },
      ],
    },
    {
      id: 'pageHeader',
      label: 'Page header',
      iconName: 'Article',
      // The catalog browser renders a placeholder header; the real per-route copy
      // (SiteContent.subpages[route].header) is supplied by compose-page.ts at render time.
      variants: [
        {
          name: 'PageHeaderSimple',
          id: pageHeaderSimpleMeta.id,
          label: pageHeaderSimpleMeta.label,
          skins: skinsFor('PageHeaderSimple'),
          render: () => (
            <PageHeaderSimple
              data={{ eyebrow: 'Page', title: 'Page title', sub: 'A lightweight header that opens a page.', cta: null }}
            />
          ),
        },
        { name: 'PageHeaderEditorial', id: pageHeaderEditorialMeta.id, label: pageHeaderEditorialMeta.label, skins: skinsFor('PageHeaderEditorial'), render: () => <PageHeaderEditorial data={{ eyebrow: 'Page', title: 'Page title', sub: 'A lightweight header that opens a page.', cta: null }} /> },
        { name: 'PageHeaderOverlap',  id: pageHeaderOverlapMeta.id,  label: pageHeaderOverlapMeta.label,  skins: skinsFor('PageHeaderOverlap'),  render: () => <PageHeaderOverlap data={{ eyebrow: 'Page', title: 'Page title', sub: 'A lightweight header that opens a page.', cta: null }} /> },
        { name: 'PageHeaderMinimal',  id: pageHeaderMinimalMeta.id,  label: pageHeaderMinimalMeta.label,  skins: skinsFor('PageHeaderMinimal'),  render: () => <PageHeaderMinimal data={{ eyebrow: 'Page', title: 'Page title', sub: 'A lightweight header that opens a page.', cta: null }} /> },
        { name: 'HvacPageHeader', id: hvacPageHeaderMeta.id, label: hvacPageHeaderMeta.label, skins: skinsFor('HvacPageHeader'), render: () => <HvacPageHeader data={{ eyebrow: 'Page', title: 'Page title', sub: 'A lightweight header that opens a page.', cta: null }} /> },
        { name: 'HvacServiceHeader', id: hvacServiceHeaderMeta.id, label: hvacServiceHeaderMeta.label, skins: skinsFor('HvacServiceHeader'), render: () => <HvacServiceHeader content={effective} /> },
        { name: 'DetailServiceHeader', id: detailServiceHeaderMeta.id, label: detailServiceHeaderMeta.label, skins: skinsFor('DetailServiceHeader'), render: () => <DetailServiceHeader content={effective} /> },
        { name: 'WashServiceHeader', id: washServiceHeaderMeta.id, label: washServiceHeaderMeta.label, skins: skinsFor('WashServiceHeader'), render: () => <WashServiceHeader content={effective} /> },
        { name: 'HvacFrameServiceHeader', id: hvacFrameServiceHeaderMeta.id, label: hvacFrameServiceHeaderMeta.label, skins: skinsFor('HvacFrameServiceHeader'), render: () => <HvacFrameServiceHeader content={effective} /> },
        { name: 'DetailLanesServiceHeader', id: detailLanesServiceHeaderMeta.id, label: detailLanesServiceHeaderMeta.label, skins: skinsFor('DetailLanesServiceHeader'), render: () => <DetailLanesServiceHeader content={effective} /> },
        { name: 'LawnServiceHeader', id: lawnServiceHeaderMeta.id, label: lawnServiceHeaderMeta.label, skins: skinsFor('LawnServiceHeader'), render: () => <LawnServiceHeader content={effective} /> },
        { name: 'PlumbingServiceHeader', id: plumbingServiceHeaderMeta.id, label: plumbingServiceHeaderMeta.label, skins: skinsFor('PlumbingServiceHeader'), render: () => <PlumbingServiceHeader content={effective} /> },
        { name: 'RoofingServiceHeader', id: roofingServiceHeaderMeta.id, label: roofingServiceHeaderMeta.label, skins: skinsFor('RoofingServiceHeader'), render: () => <RoofingServiceHeader content={effective} /> },
        { name: 'RoofingHorizonServiceHeader', id: roofingHorizonServiceHeaderMeta.id, label: roofingHorizonServiceHeaderMeta.label, skins: skinsFor('RoofingHorizonServiceHeader'), render: () => <RoofingHorizonServiceHeader content={effective} /> },
        { name: 'PlumbingDeskServiceHeader', id: plumbingDeskServiceHeaderMeta.id, label: plumbingDeskServiceHeaderMeta.label, skins: skinsFor('PlumbingDeskServiceHeader'), render: () => <PlumbingDeskServiceHeader content={effective} /> },
        { name: 'LawnPlanBarServiceHeader', id: lawnPlanBarServiceHeaderMeta.id, label: lawnPlanBarServiceHeaderMeta.label, skins: skinsFor('LawnPlanBarServiceHeader'), render: () => <LawnPlanBarServiceHeader content={effective} /> },
        { name: 'RoofingPageHeader', id: roofingPageHeaderMeta.id, label: roofingPageHeaderMeta.label, skins: skinsFor('RoofingPageHeader'), render: () => <RoofingPageHeader data={{ eyebrow: 'Page', title: 'Page title', sub: 'A lightweight header that opens a page.', cta: null }} /> },
        { name: 'RoofingHorizonPageHeader', id: roofingHorizonPageHeaderMeta.id, label: roofingHorizonPageHeaderMeta.label, skins: skinsFor('RoofingHorizonPageHeader'), render: () => <RoofingHorizonPageHeader data={{ eyebrow: 'Page', title: 'Page title', sub: 'A lightweight header that opens a page.', cta: null }} /> },
        { name: 'PlumbingDeskPageHeader', id: plumbingDeskPageHeaderMeta.id, label: plumbingDeskPageHeaderMeta.label, skins: skinsFor('PlumbingDeskPageHeader'), render: () => <PlumbingDeskPageHeader data={{ eyebrow: 'Page', title: 'Page title', sub: 'A lightweight header that opens a page.', cta: null }} /> },
        { name: 'LawnPlanBarPageHeader', id: lawnPlanBarPageHeaderMeta.id, label: lawnPlanBarPageHeaderMeta.label, skins: skinsFor('LawnPlanBarPageHeader'), render: () => <LawnPlanBarPageHeader data={{ eyebrow: 'Page', title: 'Page title', sub: 'A lightweight header that opens a page.', cta: null }} /> },
        { name: 'LawnPageHeader', id: lawnPageHeaderMeta.id, label: lawnPageHeaderMeta.label, skins: skinsFor('LawnPageHeader'), render: () => <LawnPageHeader data={{ eyebrow: 'Page', title: 'Page title', sub: 'A lightweight header that opens a page.', cta: null }} /> },
        { name: 'PlumbingPageHeader', id: plumbingPageHeaderMeta.id, label: plumbingPageHeaderMeta.label, skins: skinsFor('PlumbingPageHeader'), render: () => <PlumbingPageHeader data={{ eyebrow: 'Page', title: 'Page title', sub: 'A lightweight header that opens a page.', cta: null }} /> },
        { name: 'DetailPageHeader', id: detailPageHeaderMeta.id, label: detailPageHeaderMeta.label, skins: skinsFor('DetailPageHeader'), render: () => <DetailPageHeader data={{ eyebrow: 'Page', title: 'Page title', sub: 'A lightweight header that opens a page.', cta: null }} /> },
        { name: 'WashPageHeader', id: washPageHeaderMeta.id, label: washPageHeaderMeta.label, skins: skinsFor('WashPageHeader'), render: () => <WashPageHeader data={{ eyebrow: 'Page', title: 'Page title', sub: 'A lightweight header that opens a page.', cta: null }} /> },
        { name: 'HvacFramePageHeader', id: hvacFramePageHeaderMeta.id, label: hvacFramePageHeaderMeta.label, skins: skinsFor('HvacFramePageHeader'), render: () => <HvacFramePageHeader data={{ eyebrow: 'Page', title: 'Page title', sub: 'A lightweight header that opens a page.', cta: null }} /> },
        { name: 'DetailLanesPageHeader', id: detailLanesPageHeaderMeta.id, label: detailLanesPageHeaderMeta.label, skins: skinsFor('DetailLanesPageHeader'), render: () => <DetailLanesPageHeader data={{ eyebrow: 'Page', title: 'Page title', sub: 'A lightweight header that opens a page.', cta: null }} /> },
        { name: 'HvacTownHeader', id: hvacTownHeaderMeta.id, label: hvacTownHeaderMeta.label, skins: skinsFor('HvacTownHeader'), render: () => <HvacTownHeader content={effective} /> },
        { name: 'RoofingTownHeader', id: roofingTownHeaderMeta.id, label: roofingTownHeaderMeta.label, skins: skinsFor('RoofingTownHeader'), render: () => <RoofingTownHeader content={effective} /> },
        { name: 'RoofingHorizonTownHeader', id: roofingHorizonTownHeaderMeta.id, label: roofingHorizonTownHeaderMeta.label, skins: skinsFor('RoofingHorizonTownHeader'), render: () => <RoofingHorizonTownHeader content={effective} /> },
        { name: 'PlumbingDeskTownHeader', id: plumbingDeskTownHeaderMeta.id, label: plumbingDeskTownHeaderMeta.label, skins: skinsFor('PlumbingDeskTownHeader'), render: () => <PlumbingDeskTownHeader content={effective} /> },
        { name: 'LawnPlanBarTownHeader', id: lawnPlanBarTownHeaderMeta.id, label: lawnPlanBarTownHeaderMeta.label, skins: skinsFor('LawnPlanBarTownHeader'), render: () => <LawnPlanBarTownHeader content={effective} /> },
        { name: 'LawnTownHeader', id: lawnTownHeaderMeta.id, label: lawnTownHeaderMeta.label, skins: skinsFor('LawnTownHeader'), render: () => <LawnTownHeader content={effective} /> },
        { name: 'PlumbingTownHeader', id: plumbingTownHeaderMeta.id, label: plumbingTownHeaderMeta.label, skins: skinsFor('PlumbingTownHeader'), render: () => <PlumbingTownHeader content={effective} /> },
        { name: 'DetailTownHeader', id: detailTownHeaderMeta.id, label: detailTownHeaderMeta.label, skins: skinsFor('DetailTownHeader'), render: () => <DetailTownHeader content={effective} /> },
        { name: 'WashTownHeader', id: washTownHeaderMeta.id, label: washTownHeaderMeta.label, skins: skinsFor('WashTownHeader'), render: () => <WashTownHeader content={effective} /> },
        { name: 'HvacFrameTownHeader', id: hvacFrameTownHeaderMeta.id, label: hvacFrameTownHeaderMeta.label, skins: skinsFor('HvacFrameTownHeader'), render: () => <HvacFrameTownHeader content={effective} /> },
        { name: 'DetailLanesTownHeader', id: detailLanesTownHeaderMeta.id, label: detailLanesTownHeaderMeta.label, skins: skinsFor('DetailLanesTownHeader'), render: () => <DetailLanesTownHeader content={effective} /> },
      ],
    },
    {
      id: 'hero',
      label: 'Hero',
      iconName: 'Sun',
      variants: [
        { name: 'HeroSplit',     id: heroSplitMeta.id,     label: heroSplitMeta.label,     skins: skinsFor('HeroSplit'),     render: (skin) => <HeroSplit content={effective} skin={skin} /> },
        { name: 'HeroFormFocus', id: heroFormMeta.id,      label: heroFormMeta.label,      skins: skinsFor('HeroFormFocus'), render: (skin) => <HeroFormFocus content={effective} skin={skin} /> },
        { name: 'HeroOverlap',   id: heroOverlapMeta.id,   label: heroOverlapMeta.label,   skins: skinsFor('HeroOverlap'),   render: () => <HeroOverlap content={effective} /> },
        { name: 'HvacHero',      id: hvacHeroMeta.id,      label: hvacHeroMeta.label,      skins: skinsFor('HvacHero'),      render: () => <HvacHero content={effective} /> },
        { name: 'RoofingHero',   id: roofingHeroMeta.id,   label: roofingHeroMeta.label,   skins: skinsFor('RoofingHero'),   render: () => <RoofingHero content={effective} /> },
        { name: 'RoofingHorizonHero',   id: roofingHorizonHeroMeta.id,   label: roofingHorizonHeroMeta.label,   skins: skinsFor('RoofingHorizonHero'),   render: () => <RoofingHorizonHero content={effective} /> },
        { name: 'PlumbingDeskHero',   id: plumbingDeskHeroMeta.id,   label: plumbingDeskHeroMeta.label,   skins: skinsFor('PlumbingDeskHero'),   render: () => <PlumbingDeskHero content={effective} /> },
        { name: 'LawnPlanBarHero',   id: lawnPlanBarHeroMeta.id,   label: lawnPlanBarHeroMeta.label,   skins: skinsFor('LawnPlanBarHero'),   render: () => <LawnPlanBarHero content={effective} /> },
        { name: 'LawnHero',      id: lawnHeroMeta.id,      label: lawnHeroMeta.label,      skins: skinsFor('LawnHero'),      render: () => <LawnHero content={effective} /> },
        { name: 'PlumbingHero',  id: plumbingHeroMeta.id,  label: plumbingHeroMeta.label,  skins: skinsFor('PlumbingHero'),  render: () => <PlumbingHero content={effective} /> },
        { name: 'DetailHero',    id: detailHeroMeta.id,    label: detailHeroMeta.label,    skins: skinsFor('DetailHero'),    render: () => <DetailHero content={effective} /> },
        { name: 'WashHero',    id: washHeroMeta.id,    label: washHeroMeta.label,    skins: skinsFor('WashHero'),    render: () => <WashHero content={effective} /> },
        { name: 'HvacFrameHero',    id: hvacFrameHeroMeta.id,    label: hvacFrameHeroMeta.label,    skins: skinsFor('HvacFrameHero'),    render: () => <HvacFrameHero content={effective} /> },
        { name: 'DetailLanesHero',    id: detailLanesHeroMeta.id,    label: detailLanesHeroMeta.label,    skins: skinsFor('DetailLanesHero'),    render: () => <DetailLanesHero content={effective} /> },
      ],
    },
    {
      id: 'trust',
      label: 'Trust',
      iconName: 'SealCheck',
      variants: [
        { name: 'TrustBadges',   id: trustBadgesMeta.id,   label: trustBadgesMeta.label,   skins: skinsFor('TrustBadges'),   render: () => <TrustBadges content={effective} /> },
        { name: 'TrustReviewsAggregate', id: trustReviewsMeta.id, label: trustReviewsMeta.label, skins: skinsFor('TrustReviewsAggregate'), render: (skin) => <TrustReviewsAggregate content={effective} skin={skin} /> },
        { name: 'ServiceArea', id: serviceAreaMeta.id, label: serviceAreaMeta.label, skins: skinsFor('ServiceArea'), render: (skin: SkinId) => <ServiceArea content={effective} skin={skin} /> },
        { name: 'HvacServiceArea', id: hvacServiceAreaMeta.id, label: hvacServiceAreaMeta.label, skins: skinsFor('HvacServiceArea'), render: () => <HvacServiceArea content={effective} /> },
        { name: 'RoofingTrust', id: roofingTrustMeta.id, label: roofingTrustMeta.label, skins: skinsFor('RoofingTrust'), render: () => <RoofingTrust content={effective} /> },
        { name: 'RoofingHorizonCoverage', id: roofingHorizonCoverageMeta.id, label: roofingHorizonCoverageMeta.label, skins: skinsFor('RoofingHorizonCoverage'), render: () => <RoofingHorizonCoverage content={effective} /> },
        { name: 'PlumbingDeskCoverage', id: plumbingDeskCoverageMeta.id, label: plumbingDeskCoverageMeta.label, skins: skinsFor('PlumbingDeskCoverage'), render: () => <PlumbingDeskCoverage content={effective} /> },
        { name: 'LawnPlanBarCoverage', id: lawnPlanBarCoverageMeta.id, label: lawnPlanBarCoverageMeta.label, skins: skinsFor('LawnPlanBarCoverage'), render: () => <LawnPlanBarCoverage content={effective} /> },
        { name: 'LawnTrust', id: lawnTrustMeta.id, label: lawnTrustMeta.label, skins: skinsFor('LawnTrust'), render: () => <LawnTrust content={effective} /> },
        { name: 'PlumbingTrust', id: plumbingTrustMeta.id, label: plumbingTrustMeta.label, skins: skinsFor('PlumbingTrust'), render: () => <PlumbingTrust content={effective} /> },
        { name: 'DetailTrust', id: detailTrustMeta.id, label: detailTrustMeta.label, skins: skinsFor('DetailTrust'), render: () => <DetailTrust content={effective} /> },
        { name: 'WashTrust', id: washTrustMeta.id, label: washTrustMeta.label, skins: skinsFor('WashTrust'), render: () => <WashTrust content={effective} /> },
        { name: 'WashServiceArea', id: washServiceAreaMeta.id, label: washServiceAreaMeta.label, skins: skinsFor('WashServiceArea'), render: () => <WashServiceArea content={effective} /> },
        { name: 'HvacFrameServiceArea', id: hvacFrameServiceAreaMeta.id, label: hvacFrameServiceAreaMeta.label, skins: skinsFor('HvacFrameServiceArea'), render: () => <HvacFrameServiceArea content={effective} /> },
        { name: 'DetailLanesServiceArea', id: detailLanesServiceAreaMeta.id, label: detailLanesServiceAreaMeta.label, skins: skinsFor('DetailLanesServiceArea'), render: () => <DetailLanesServiceArea content={effective} /> },
        { name: 'HvacTownBody', id: hvacTownBodyMeta.id, label: hvacTownBodyMeta.label, skins: skinsFor('HvacTownBody'), render: () => <HvacTownBody content={effective} /> },
        { name: 'RoofingTownBody', id: roofingTownBodyMeta.id, label: roofingTownBodyMeta.label, skins: skinsFor('RoofingTownBody'), render: () => <RoofingTownBody content={effective} /> },
        { name: 'RoofingHorizonTownBody', id: roofingHorizonTownBodyMeta.id, label: roofingHorizonTownBodyMeta.label, skins: skinsFor('RoofingHorizonTownBody'), render: () => <RoofingHorizonTownBody content={effective} /> },
        { name: 'PlumbingDeskTownBody', id: plumbingDeskTownBodyMeta.id, label: plumbingDeskTownBodyMeta.label, skins: skinsFor('PlumbingDeskTownBody'), render: () => <PlumbingDeskTownBody content={effective} /> },
        { name: 'LawnPlanBarTownBody', id: lawnPlanBarTownBodyMeta.id, label: lawnPlanBarTownBodyMeta.label, skins: skinsFor('LawnPlanBarTownBody'), render: () => <LawnPlanBarTownBody content={effective} /> },
        { name: 'LawnTownBody', id: lawnTownBodyMeta.id, label: lawnTownBodyMeta.label, skins: skinsFor('LawnTownBody'), render: () => <LawnTownBody content={effective} /> },
        { name: 'PlumbingTownBody', id: plumbingTownBodyMeta.id, label: plumbingTownBodyMeta.label, skins: skinsFor('PlumbingTownBody'), render: () => <PlumbingTownBody content={effective} /> },
        { name: 'DetailTownBody', id: detailTownBodyMeta.id, label: detailTownBodyMeta.label, skins: skinsFor('DetailTownBody'), render: () => <DetailTownBody content={effective} /> },
        { name: 'WashTownBody', id: washTownBodyMeta.id, label: washTownBodyMeta.label, skins: skinsFor('WashTownBody'), render: () => <WashTownBody content={effective} /> },
        { name: 'HvacFrameTownBody', id: hvacFrameTownBodyMeta.id, label: hvacFrameTownBodyMeta.label, skins: skinsFor('HvacFrameTownBody'), render: () => <HvacFrameTownBody content={effective} /> },
        { name: 'DetailLanesTownBody', id: detailLanesTownBodyMeta.id, label: detailLanesTownBodyMeta.label, skins: skinsFor('DetailLanesTownBody'), render: () => <DetailLanesTownBody content={effective} /> },
      ],
    },
    {
      id: 'differentiators',
      label: 'Differentiators',
      iconName: 'Lightning',
      variants: [
        { name: 'DifferentiatorsIndex',  id: differentiatorsIndexMeta.id,  label: differentiatorsIndexMeta.label,  skins: skinsFor('DifferentiatorsIndex'),  render: (skin) => <DifferentiatorsIndex content={effective} skin={skin} /> },
        { name: 'DifferentiatorsPanels', id: differentiatorsPanelsMeta.id, label: differentiatorsPanelsMeta.label, skins: skinsFor('DifferentiatorsPanels'), render: (skin) => <DifferentiatorsPanels content={effective} skin={skin} /> },
        { name: 'DifferentiatorsRail',   id: differentiatorsRailMeta.id,   label: differentiatorsRailMeta.label,   skins: skinsFor('DifferentiatorsRail'),   render: (skin) => <DifferentiatorsRail content={effective} skin={skin} /> },
      ],
    },
    {
      id: 'about',
      label: 'About',
      iconName: 'Users',
      variants: [
        { name: 'AboutFeature',  id: aboutFeatureMeta.id,  label: aboutFeatureMeta.label,  skins: skinsFor('AboutFeature'),  render: (skin) => <AboutFeature content={effective} skin={skin} /> },
        { name: 'AboutStory',    id: aboutStoryMeta.id,    label: aboutStoryMeta.label,    skins: skinsFor('AboutStory'),    render: (skin) => <AboutStory content={effective} skin={skin} /> },
        { name: 'AboutSticky',   id: aboutStickyMeta.id,   label: aboutStickyMeta.label,   skins: skinsFor('AboutSticky'),   render: (skin) => <AboutSticky content={effective} skin={skin} /> },
        { name: 'HvacAbout',     id: hvacAboutMeta.id,     label: hvacAboutMeta.label,     skins: skinsFor('HvacAbout'),     render: () => <HvacAbout content={effective} /> },
        { name: 'HvacOwner', id: hvacOwnerMeta.id, label: hvacOwnerMeta.label, skins: skinsFor('HvacOwner'), render: () => <HvacOwner content={effective} /> },
        { name: 'RoofingOwner', id: roofingOwnerMeta.id, label: roofingOwnerMeta.label, skins: skinsFor('RoofingOwner'), render: () => <RoofingOwner content={effective} /> },
        { name: 'DetailOwner', id: detailOwnerMeta.id, label: detailOwnerMeta.label, skins: skinsFor('DetailOwner'), render: () => <DetailOwner content={effective} /> },
        { name: 'PlumbingOwner', id: plumbingOwnerMeta.id, label: plumbingOwnerMeta.label, skins: skinsFor('PlumbingOwner'), render: () => <PlumbingOwner content={effective} /> },
        { name: 'LawnOwner', id: lawnOwnerMeta.id, label: lawnOwnerMeta.label, skins: skinsFor('LawnOwner'), render: () => <LawnOwner content={effective} /> },
        { name: 'RoofingAbout',  id: roofingAboutMeta.id,  label: roofingAboutMeta.label,  skins: skinsFor('RoofingAbout'),  render: () => <RoofingAbout content={effective} /> },
        { name: 'RoofingHorizonAbout',  id: roofingHorizonAboutMeta.id,  label: roofingHorizonAboutMeta.label,  skins: skinsFor('RoofingHorizonAbout'),  render: () => <RoofingHorizonAbout content={effective} /> },
        { name: 'PlumbingDeskAbout',  id: plumbingDeskAboutMeta.id,  label: plumbingDeskAboutMeta.label,  skins: skinsFor('PlumbingDeskAbout'),  render: () => <PlumbingDeskAbout content={effective} /> },
        { name: 'LawnPlanBarAbout',  id: lawnPlanBarAboutMeta.id,  label: lawnPlanBarAboutMeta.label,  skins: skinsFor('LawnPlanBarAbout'),  render: () => <LawnPlanBarAbout content={effective} /> },
        { name: 'LawnAbout',     id: lawnAboutMeta.id,     label: lawnAboutMeta.label,     skins: skinsFor('LawnAbout'),     render: () => <LawnAbout content={effective} /> },
        { name: 'PlumbingAbout', id: plumbingAboutMeta.id, label: plumbingAboutMeta.label, skins: skinsFor('PlumbingAbout'), render: () => <PlumbingAbout content={effective} /> },
        { name: 'DetailAbout', id: detailAboutMeta.id, label: detailAboutMeta.label, skins: skinsFor('DetailAbout'), render: () => <DetailAbout content={effective} /> },
        { name: 'WashAbout', id: washAboutMeta.id, label: washAboutMeta.label, skins: skinsFor('WashAbout'), render: () => <WashAbout content={effective} /> },
        { name: 'HvacFrameAbout', id: hvacFrameAboutMeta.id, label: hvacFrameAboutMeta.label, skins: skinsFor('HvacFrameAbout'), render: () => <HvacFrameAbout content={effective} /> },
        { name: 'DetailLanesAbout', id: detailLanesAboutMeta.id, label: detailLanesAboutMeta.label, skins: skinsFor('DetailLanesAbout'), render: () => <DetailLanesAbout content={effective} /> },
      ],
    },
    {
      id: 'services',
      label: 'Services',
      iconName: 'ListChecks',
      variants: [
        { name: 'ServicesGrid',      id: servicesGridMeta.id,      label: servicesGridMeta.label,      skins: skinsFor('ServicesGrid'),      render: (skin) => <ServicesGrid content={effective} skin={skin} /> },
        { name: 'ServicesAccordion', id: servicesAccordionMeta.id, label: servicesAccordionMeta.label, skins: skinsFor('ServicesAccordion'), render: () => <ServicesAccordion content={effective} /> },
        { name: 'ServicesPanel',     id: servicesPanelMeta.id,     label: servicesPanelMeta.label,     skins: skinsFor('ServicesPanel'),     render: () => <ServicesPanel content={effective} /> },
        { name: 'ServicesShowcase',  id: servicesShowcaseMeta.id,  label: servicesShowcaseMeta.label,  skins: skinsFor('ServicesShowcase'),  render: (skin) => <ServicesShowcase content={effective} skin={skin} /> },
        { name: 'ServicesSpotlight', id: servicesSpotlightMeta.id, label: servicesSpotlightMeta.label, skins: skinsFor('ServicesSpotlight'), render: (skin) => <ServicesSpotlight content={effective} skin={skin} /> },
        { name: 'HvacServices',      id: hvacServicesMeta.id,      label: hvacServicesMeta.label,      skins: skinsFor('HvacServices'),      render: () => <HvacServices content={effective} /> },
        { name: 'HvacServiceDetail', id: hvacServiceDetailMeta.id, label: hvacServiceDetailMeta.label, skins: skinsFor('HvacServiceDetail'), render: () => <HvacServiceDetail content={effective} /> },
        { name: 'DetailServiceDetail', id: detailServiceDetailMeta.id, label: detailServiceDetailMeta.label, skins: skinsFor('DetailServiceDetail'), render: () => <DetailServiceDetail content={effective} /> },
        { name: 'WashServiceDetail', id: washServiceDetailMeta.id, label: washServiceDetailMeta.label, skins: skinsFor('WashServiceDetail'), render: () => <WashServiceDetail content={effective} /> },
        { name: 'HvacFrameServiceDetail', id: hvacFrameServiceDetailMeta.id, label: hvacFrameServiceDetailMeta.label, skins: skinsFor('HvacFrameServiceDetail'), render: () => <HvacFrameServiceDetail content={effective} /> },
        { name: 'DetailLanesServiceDetail', id: detailLanesServiceDetailMeta.id, label: detailLanesServiceDetailMeta.label, skins: skinsFor('DetailLanesServiceDetail'), render: () => <DetailLanesServiceDetail content={effective} /> },
        { name: 'LawnServiceDetail', id: lawnServiceDetailMeta.id, label: lawnServiceDetailMeta.label, skins: skinsFor('LawnServiceDetail'), render: () => <LawnServiceDetail content={effective} /> },
        { name: 'PlumbingServiceDetail', id: plumbingServiceDetailMeta.id, label: plumbingServiceDetailMeta.label, skins: skinsFor('PlumbingServiceDetail'), render: () => <PlumbingServiceDetail content={effective} /> },
        { name: 'RoofingServiceDetail', id: roofingServiceDetailMeta.id, label: roofingServiceDetailMeta.label, skins: skinsFor('RoofingServiceDetail'), render: () => <RoofingServiceDetail content={effective} /> },
        { name: 'RoofingHorizonServiceDetail', id: roofingHorizonServiceDetailMeta.id, label: roofingHorizonServiceDetailMeta.label, skins: skinsFor('RoofingHorizonServiceDetail'), render: () => <RoofingHorizonServiceDetail content={effective} /> },
        { name: 'PlumbingDeskServiceDetail', id: plumbingDeskServiceDetailMeta.id, label: plumbingDeskServiceDetailMeta.label, skins: skinsFor('PlumbingDeskServiceDetail'), render: () => <PlumbingDeskServiceDetail content={effective} /> },
        { name: 'LawnPlanBarServiceDetail', id: lawnPlanBarServiceDetailMeta.id, label: lawnPlanBarServiceDetailMeta.label, skins: skinsFor('LawnPlanBarServiceDetail'), render: () => <LawnPlanBarServiceDetail content={effective} /> },
        { name: 'RoofingServices',   id: roofingServicesMeta.id,   label: roofingServicesMeta.label,   skins: skinsFor('RoofingServices'),   render: () => <RoofingServices content={effective} /> },
        { name: 'RoofingHorizonServices',   id: roofingHorizonServicesMeta.id,   label: roofingHorizonServicesMeta.label,   skins: skinsFor('RoofingHorizonServices'),   render: () => <RoofingHorizonServices content={effective} /> },
        { name: 'PlumbingDeskServices',   id: plumbingDeskServicesMeta.id,   label: plumbingDeskServicesMeta.label,   skins: skinsFor('PlumbingDeskServices'),   render: () => <PlumbingDeskServices content={effective} /> },
        { name: 'LawnPlanBarServices',   id: lawnPlanBarServicesMeta.id,   label: lawnPlanBarServicesMeta.label,   skins: skinsFor('LawnPlanBarServices'),   render: () => <LawnPlanBarServices content={effective} /> },
        { name: 'LawnServices',      id: lawnServicesMeta.id,      label: lawnServicesMeta.label,      skins: skinsFor('LawnServices'),      render: () => <LawnServices content={effective} /> },
        { name: 'PlumbingServices',  id: plumbingServicesMeta.id,  label: plumbingServicesMeta.label,  skins: skinsFor('PlumbingServices'),  render: () => <PlumbingServices content={effective} /> },
        { name: 'DetailServices',    id: detailServicesMeta.id,    label: detailServicesMeta.label,    skins: skinsFor('DetailServices'),    render: () => <DetailServices content={effective} /> },
        { name: 'WashServices',    id: washServicesMeta.id,    label: washServicesMeta.label,    skins: skinsFor('WashServices'),    render: () => <WashServices content={effective} /> },
        { name: 'HvacFrameServices',    id: hvacFrameServicesMeta.id,    label: hvacFrameServicesMeta.label,    skins: skinsFor('HvacFrameServices'),    render: () => <HvacFrameServices content={effective} /> },
        { name: 'DetailLanesServices',    id: detailLanesServicesMeta.id,    label: detailLanesServicesMeta.label,    skins: skinsFor('DetailLanesServices'),    render: () => <DetailLanesServices content={effective} /> },
      ],
    },
    {
      id: 'work',
      label: 'Work',
      iconName: 'Briefcase',
      variants: [
        { name: 'RecentJobsGrid',      id: recentJobsGridMeta.id,      label: recentJobsGridMeta.label,      skins: skinsFor('RecentJobsGrid'),      render: (skin) => <RecentJobsGrid content={effective} skin={skin} /> },
        { name: 'BeforeAfter', id: beforeAfterMeta.id, label: beforeAfterMeta.label, skins: skinsFor('BeforeAfter'), render: (skin) => <BeforeAfter content={effective} skin={skin} /> },
        { name: 'WashWork', id: washWorkMeta.id, label: washWorkMeta.label, skins: skinsFor('WashWork'), render: () => <WashWork content={effective} /> },
        { name: 'HvacFrameWork', id: hvacFrameWorkMeta.id, label: hvacFrameWorkMeta.label, skins: skinsFor('HvacFrameWork'), render: () => <HvacFrameWork content={effective} /> },
        { name: 'HvacJobs', id: hvacJobsMeta.id, label: hvacJobsMeta.label, skins: skinsFor('HvacJobs'), render: () => <HvacJobs content={effective} /> },
        { name: 'RoofingJobs', id: roofingJobsMeta.id, label: roofingJobsMeta.label, skins: skinsFor('RoofingJobs'), render: () => <RoofingJobs content={effective} /> },
        { name: 'DetailJobs', id: detailJobsMeta.id, label: detailJobsMeta.label, skins: skinsFor('DetailJobs'), render: () => <DetailJobs content={effective} /> },
        { name: 'PlumbingJobs', id: plumbingJobsMeta.id, label: plumbingJobsMeta.label, skins: skinsFor('PlumbingJobs'), render: () => <PlumbingJobs content={effective} /> },
        { name: 'LawnJobs', id: lawnJobsMeta.id, label: lawnJobsMeta.label, skins: skinsFor('LawnJobs'), render: () => <LawnJobs content={effective} /> },
        { name: 'WorkSpotlight', id: workSpotlightMeta.id, label: workSpotlightMeta.label, skins: skinsFor('WorkSpotlight'), render: (skin) => <WorkSpotlight content={effective} skin={skin} /> },
        { name: 'WorkMasonry', id: workMasonryMeta.id, label: workMasonryMeta.label, skins: skinsFor('WorkMasonry'), render: (skin) => <WorkMasonry content={effective} skin={skin} /> },
      ],
    },
    {
      id: 'stats',
      label: 'Stats',
      iconName: 'ChartBar',
      variants: [
        { name: 'StatsBand',   id: statsBandMeta.id,   label: statsBandMeta.label,   skins: skinsFor('StatsBand'),   render: (skin) => <StatsBand content={effective} skin={skin} /> },
        { name: 'StatsLedger', id: statsLedgerMeta.id, label: statsLedgerMeta.label, skins: skinsFor('StatsLedger'), render: (skin) => <StatsLedger content={effective} skin={skin} /> },
        { name: 'HvacStatBand', id: hvacStatBandMeta.id, label: hvacStatBandMeta.label, skins: skinsFor('HvacStatBand'), render: () => <HvacStatBand content={effective} /> },
        { name: 'RoofingStats', id: roofingStatsMeta.id, label: roofingStatsMeta.label, skins: skinsFor('RoofingStats'), render: () => <RoofingStats content={effective} /> },
        { name: 'RoofingHorizonStats', id: roofingHorizonStatsMeta.id, label: roofingHorizonStatsMeta.label, skins: skinsFor('RoofingHorizonStats'), render: () => <RoofingHorizonStats content={effective} /> },
        { name: 'PlumbingDeskStats', id: plumbingDeskStatsMeta.id, label: plumbingDeskStatsMeta.label, skins: skinsFor('PlumbingDeskStats'), render: () => <PlumbingDeskStats content={effective} /> },
        { name: 'LawnPlanBarStats', id: lawnPlanBarStatsMeta.id, label: lawnPlanBarStatsMeta.label, skins: skinsFor('LawnPlanBarStats'), render: () => <LawnPlanBarStats content={effective} /> },
        { name: 'LawnStats', id: lawnStatsMeta.id, label: lawnStatsMeta.label, skins: skinsFor('LawnStats'), render: () => <LawnStats content={effective} /> },
        { name: 'PlumbingStats', id: plumbingStatsMeta.id, label: plumbingStatsMeta.label, skins: skinsFor('PlumbingStats'), render: () => <PlumbingStats content={effective} /> },
        { name: 'DetailStats', id: detailStatsMeta.id, label: detailStatsMeta.label, skins: skinsFor('DetailStats'), render: () => <DetailStats content={effective} /> },
        { name: 'WashStats', id: washStatsMeta.id, label: washStatsMeta.label, skins: skinsFor('WashStats'), render: () => <WashStats content={effective} /> },
        { name: 'HvacFrameStats', id: hvacFrameStatsMeta.id, label: hvacFrameStatsMeta.label, skins: skinsFor('HvacFrameStats'), render: () => <HvacFrameStats content={effective} /> },
        { name: 'DetailLanesStats', id: detailLanesStatsMeta.id, label: detailLanesStatsMeta.label, skins: skinsFor('DetailLanesStats'), render: () => <DetailLanesStats content={effective} /> },
      ],
    },
    {
      id: 'faq',
      label: 'FAQ',
      iconName: 'Question',
      variants: [
        { name: 'FaqAccordion',   id: faqAccordionMeta.id,   label: faqAccordionMeta.label,   skins: skinsFor('FaqAccordion'),   render: (skin) => <FaqAccordion content={effective} skin={skin} /> },
        { name: 'FaqStickyAside', id: faqStickyAsideMeta.id, label: faqStickyAsideMeta.label, skins: skinsFor('FaqStickyAside'), render: (skin) => <FaqStickyAside content={effective} skin={skin} /> },
        { name: 'FaqIndex',       id: faqIndexMeta.id,       label: faqIndexMeta.label,       skins: skinsFor('FaqIndex'),       render: (skin) => <FaqIndex content={effective} skin={skin} /> },
        { name: 'HvacFaq',        id: hvacFaqMeta.id,        label: hvacFaqMeta.label,        skins: skinsFor('HvacFaq'),        render: () => <HvacFaq content={effective} /> },
        { name: 'RoofingFaq',     id: roofingFaqMeta.id,     label: roofingFaqMeta.label,     skins: skinsFor('RoofingFaq'),     render: () => <RoofingFaq content={effective} /> },
        { name: 'RoofingHorizonFaq',     id: roofingHorizonFaqMeta.id,     label: roofingHorizonFaqMeta.label,     skins: skinsFor('RoofingHorizonFaq'),     render: () => <RoofingHorizonFaq content={effective} /> },
        { name: 'PlumbingDeskFaq',     id: plumbingDeskFaqMeta.id,     label: plumbingDeskFaqMeta.label,     skins: skinsFor('PlumbingDeskFaq'),     render: () => <PlumbingDeskFaq content={effective} /> },
        { name: 'LawnPlanBarFaq',     id: lawnPlanBarFaqMeta.id,     label: lawnPlanBarFaqMeta.label,     skins: skinsFor('LawnPlanBarFaq'),     render: () => <LawnPlanBarFaq content={effective} /> },
        { name: 'LawnFaq',        id: lawnFaqMeta.id,        label: lawnFaqMeta.label,        skins: skinsFor('LawnFaq'),        render: () => <LawnFaq content={effective} /> },
        { name: 'PlumbingFaq',    id: plumbingFaqMeta.id,    label: plumbingFaqMeta.label,    skins: skinsFor('PlumbingFaq'),    render: () => <PlumbingFaq content={effective} /> },
        { name: 'DetailFaq',      id: detailFaqMeta.id,      label: detailFaqMeta.label,      skins: skinsFor('DetailFaq'),      render: () => <DetailFaq content={effective} /> },
        { name: 'WashFaq',      id: washFaqMeta.id,      label: washFaqMeta.label,      skins: skinsFor('WashFaq'),      render: () => <WashFaq content={effective} /> },
        { name: 'HvacFrameFaq',      id: hvacFrameFaqMeta.id,      label: hvacFrameFaqMeta.label,      skins: skinsFor('HvacFrameFaq'),      render: () => <HvacFrameFaq content={effective} /> },
        { name: 'DetailLanesFaq',      id: detailLanesFaqMeta.id,      label: detailLanesFaqMeta.label,      skins: skinsFor('DetailLanesFaq'),      render: () => <DetailLanesFaq content={effective} /> },
      ],
    },
    {
      id: 'testimonials',
      label: 'Testimonials',
      iconName: 'Star',
      variants: [
        { name: 'TestimonialsGrid',     id: testimonialsGridMeta.id,     label: testimonialsGridMeta.label,     skins: skinsFor('TestimonialsGrid'),     render: (skin) => <TestimonialsGrid content={effective} skin={skin} /> },
        { name: 'TestimonialsCarousel', id: 'testimonials-carousel',     label: 'Testimonials / Carousel',      skins: skinsFor('TestimonialsCarousel'), render: () => <TestimonialsCarousel content={effective} /> },
        { name: 'TestimonialsMarquee',  id: testimonialsMarqueeMeta.id,  label: testimonialsMarqueeMeta.label,  skins: skinsFor('TestimonialsMarquee'), render: (skin) => <TestimonialsMarquee content={effective} skin={skin} /> },
        { name: 'HvacReviews',          id: hvacReviewsMeta.id,          label: hvacReviewsMeta.label,          skins: skinsFor('HvacReviews'),         render: () => <HvacReviews content={effective} /> },
        { name: 'RoofingReviews',       id: roofingReviewsMeta.id,       label: roofingReviewsMeta.label,       skins: skinsFor('RoofingReviews'),      render: () => <RoofingReviews content={effective} /> },
        { name: 'RoofingHorizonReviews',       id: roofingHorizonReviewsMeta.id,       label: roofingHorizonReviewsMeta.label,       skins: skinsFor('RoofingHorizonReviews'),      render: () => <RoofingHorizonReviews content={effective} /> },
        { name: 'PlumbingDeskReviews',       id: plumbingDeskReviewsMeta.id,       label: plumbingDeskReviewsMeta.label,       skins: skinsFor('PlumbingDeskReviews'),      render: () => <PlumbingDeskReviews content={effective} /> },
        { name: 'LawnPlanBarReviews',       id: lawnPlanBarReviewsMeta.id,       label: lawnPlanBarReviewsMeta.label,       skins: skinsFor('LawnPlanBarReviews'),      render: () => <LawnPlanBarReviews content={effective} /> },
        { name: 'LawnReviews',          id: lawnReviewsMeta.id,          label: lawnReviewsMeta.label,          skins: skinsFor('LawnReviews'),         render: () => <LawnReviews content={effective} /> },
        { name: 'PlumbingReviews',      id: plumbingReviewsMeta.id,      label: plumbingReviewsMeta.label,      skins: skinsFor('PlumbingReviews'),     render: () => <PlumbingReviews content={effective} /> },
        { name: 'DetailReviews',        id: detailReviewsMeta.id,        label: detailReviewsMeta.label,        skins: skinsFor('DetailReviews'),       render: () => <DetailReviews content={effective} /> },
        { name: 'WashReviews',        id: washReviewsMeta.id,        label: washReviewsMeta.label,        skins: skinsFor('WashReviews'),       render: () => <WashReviews content={effective} /> },
        { name: 'HvacFrameReviews',        id: hvacFrameReviewsMeta.id,        label: hvacFrameReviewsMeta.label,        skins: skinsFor('HvacFrameReviews'),       render: () => <HvacFrameReviews content={effective} /> },
        { name: 'DetailLanesReviews',        id: detailLanesReviewsMeta.id,        label: detailLanesReviewsMeta.label,        skins: skinsFor('DetailLanesReviews'),       render: () => <DetailLanesReviews content={effective} /> },
      ],
    },
    {
      id: 'finalCta',
      label: 'Final CTA',
      iconName: 'Megaphone',
      variants: [
        { name: 'FinalCtaBanner',   id: finalCtaBannerMeta.id,   label: finalCtaBannerMeta.label,   skins: skinsFor('FinalCtaBanner'),     render: () => <FinalCtaBanner content={effective} /> },
        { name: 'FinalCtaSimple',   id: finalCtaSimpleMeta.id,   label: finalCtaSimpleMeta.label,   skins: skinsFor('FinalCtaSimple'),   leadMode: finalCtaSimpleMeta.leadMode,   render: () => <FinalCtaSimple content={effective} /> },
        { name: 'FinalCtaSplit',    id: finalCtaSplitMeta.id,    label: finalCtaSplitMeta.label,    skins: skinsFor('FinalCtaSplit'),       render: (skin: SkinId) => <FinalCtaSplit content={effective} skin={skin} /> },
        { name: 'HvacFinalCta',     id: hvacFinalCtaMeta.id,     label: hvacFinalCtaMeta.label,     skins: skinsFor('HvacFinalCta'),        render: () => <HvacFinalCta content={effective} /> },
        { name: 'RoofingFinalCta',  id: roofingFinalCtaMeta.id,  label: roofingFinalCtaMeta.label,  skins: skinsFor('RoofingFinalCta'),     render: () => <RoofingFinalCta content={effective} /> },
        { name: 'RoofingHorizonFinalCta',  id: roofingHorizonFinalCtaMeta.id,  label: roofingHorizonFinalCtaMeta.label,  skins: skinsFor('RoofingHorizonFinalCta'),     render: () => <RoofingHorizonFinalCta content={effective} /> },
        { name: 'PlumbingDeskFinalCta',  id: plumbingDeskFinalCtaMeta.id,  label: plumbingDeskFinalCtaMeta.label,  skins: skinsFor('PlumbingDeskFinalCta'),     render: () => <PlumbingDeskFinalCta content={effective} /> },
        { name: 'LawnPlanBarFinalCta',  id: lawnPlanBarFinalCtaMeta.id,  label: lawnPlanBarFinalCtaMeta.label,  skins: skinsFor('LawnPlanBarFinalCta'),     render: () => <LawnPlanBarFinalCta content={effective} /> },
        { name: 'LawnFinalCta',     id: lawnFinalCtaMeta.id,     label: lawnFinalCtaMeta.label,     skins: skinsFor('LawnFinalCta'),        render: () => <LawnFinalCta content={effective} /> },
        { name: 'PlumbingFinalCta', id: plumbingFinalCtaMeta.id, label: plumbingFinalCtaMeta.label, skins: skinsFor('PlumbingFinalCta'),    render: () => <PlumbingFinalCta content={effective} /> },
        { name: 'DetailFinalCta',   id: detailFinalCtaMeta.id,   label: detailFinalCtaMeta.label,   skins: skinsFor('DetailFinalCta'),      render: () => <DetailFinalCta content={effective} /> },
        { name: 'WashFinalCta',   id: washFinalCtaMeta.id,   label: washFinalCtaMeta.label,   skins: skinsFor('WashFinalCta'),      render: () => <WashFinalCta content={effective} /> },
        { name: 'HvacFrameFinalCta',   id: hvacFrameFinalCtaMeta.id,   label: hvacFrameFinalCtaMeta.label,   skins: skinsFor('HvacFrameFinalCta'),      render: () => <HvacFrameFinalCta content={effective} /> },
        { name: 'DetailLanesFinalCta',   id: detailLanesFinalCtaMeta.id,   label: detailLanesFinalCtaMeta.label,   skins: skinsFor('DetailLanesFinalCta'),      render: () => <DetailLanesFinalCta content={effective} /> },
      ].filter(forPlan),
    },
    {
      id: 'contact',
      label: 'Contact',
      iconName: 'Phone',
      variants: [
        { name: 'ContactSplit',        id: contactSplitMeta.id,         label: contactSplitMeta.label,           skins: skinsFor('ContactSplit'),               render: (skin: SkinId) => <ContactSplit content={effective} skin={skin} /> },
        { name: 'ContactCardOverlap',  id: contactCardOverlapMeta.id,   label: contactCardOverlapMeta.label,     skins: skinsFor('ContactCardOverlap'),   render: (skin: SkinId) => <ContactCardOverlap content={effective} skin={skin} /> },
        { name: 'ContactInlineStrip',  id: contactInlineStripMeta.id,   label: contactInlineStripMeta.label,     skins: skinsFor('ContactInlineStrip'),   render: (skin: SkinId) => <ContactInlineStrip content={effective} skin={skin} /> },
        { name: 'HvacContact',         id: hvacContactMeta.id,          label: hvacContactMeta.label,            skins: skinsFor('HvacContact'),            render: () => <HvacContact content={effective} /> },
        { name: 'RoofingContact',      id: roofingContactMeta.id,       label: roofingContactMeta.label,         skins: skinsFor('RoofingContact'),         render: () => <RoofingContact content={effective} /> },
        { name: 'RoofingHorizonContact',      id: roofingHorizonContactMeta.id,       label: roofingHorizonContactMeta.label,         skins: skinsFor('RoofingHorizonContact'),         render: () => <RoofingHorizonContact content={effective} /> },
        { name: 'PlumbingDeskContact',      id: plumbingDeskContactMeta.id,       label: plumbingDeskContactMeta.label,         skins: skinsFor('PlumbingDeskContact'),         render: () => <PlumbingDeskContact content={effective} /> },
        { name: 'LawnPlanBarContact',      id: lawnPlanBarContactMeta.id,       label: lawnPlanBarContactMeta.label,         skins: skinsFor('LawnPlanBarContact'),         render: () => <LawnPlanBarContact content={effective} /> },
        { name: 'LawnContact',         id: lawnContactMeta.id,          label: lawnContactMeta.label,            skins: skinsFor('LawnContact'),            render: () => <LawnContact content={effective} /> },
        { name: 'PlumbingContact',     id: plumbingContactMeta.id,      label: plumbingContactMeta.label,        skins: skinsFor('PlumbingContact'),        render: () => <PlumbingContact content={effective} /> },
        { name: 'DetailContact',       id: detailContactMeta.id,        label: detailContactMeta.label,          skins: skinsFor('DetailContact'),          render: () => <DetailContact content={effective} /> },
        { name: 'WashContact',       id: washContactMeta.id,        label: washContactMeta.label,          skins: skinsFor('WashContact'),          render: () => <WashContact content={effective} /> },
        { name: 'HvacFrameContact',       id: hvacFrameContactMeta.id,        label: hvacFrameContactMeta.label,          skins: skinsFor('HvacFrameContact'),          render: () => <HvacFrameContact content={effective} /> },
        { name: 'DetailLanesContact',       id: detailLanesContactMeta.id,        label: detailLanesContactMeta.label,          skins: skinsFor('DetailLanesContact'),          render: () => <DetailLanesContact content={effective} /> },
      ].filter(forPlan),
    },
    {
      id: 'footer',
      label: 'Footer',
      iconName: 'Article',
      variants: [
        { name: 'FooterColumns',  id: footerColumnsMeta.id,  label: footerColumnsMeta.label,  skins: skinsFor('FooterColumns'),  render: (skin) => <FooterColumns content={effective} skin={skin} /> },
        { name: 'FooterMinimal',  id: footerMinimalMeta.id,  label: footerMinimalMeta.label,  skins: skinsFor('FooterMinimal'),  render: (skin) => <FooterMinimal content={effective} skin={skin} /> },
        { name: 'HvacFooter',     id: hvacFooterMeta.id,     label: hvacFooterMeta.label,     skins: skinsFor('HvacFooter'),     render: () => <HvacFooter content={effective} /> },
        { name: 'RoofingFooter',  id: roofingFooterMeta.id,  label: roofingFooterMeta.label,  skins: skinsFor('RoofingFooter'),  render: () => <RoofingFooter content={effective} /> },
        { name: 'RoofingHorizonFooter',  id: roofingHorizonFooterMeta.id,  label: roofingHorizonFooterMeta.label,  skins: skinsFor('RoofingHorizonFooter'),  render: () => <RoofingHorizonFooter content={effective} /> },
        { name: 'PlumbingDeskFooter',  id: plumbingDeskFooterMeta.id,  label: plumbingDeskFooterMeta.label,  skins: skinsFor('PlumbingDeskFooter'),  render: () => <PlumbingDeskFooter content={effective} /> },
        { name: 'LawnPlanBarFooter',  id: lawnPlanBarFooterMeta.id,  label: lawnPlanBarFooterMeta.label,  skins: skinsFor('LawnPlanBarFooter'),  render: () => <LawnPlanBarFooter content={effective} /> },
        { name: 'LawnFooter',     id: lawnFooterMeta.id,     label: lawnFooterMeta.label,     skins: skinsFor('LawnFooter'),     render: () => <LawnFooter content={effective} /> },
        { name: 'PlumbingFooter', id: plumbingFooterMeta.id, label: plumbingFooterMeta.label, skins: skinsFor('PlumbingFooter'), render: () => <PlumbingFooter content={effective} /> },
        { name: 'DetailFooter', id: detailFooterMeta.id, label: detailFooterMeta.label, skins: skinsFor('DetailFooter'), render: () => <DetailFooter content={effective} /> },
        { name: 'WashFooter', id: washFooterMeta.id, label: washFooterMeta.label, skins: skinsFor('WashFooter'), render: () => <WashFooter content={effective} /> },
        { name: 'HvacFrameFooter', id: hvacFrameFooterMeta.id, label: hvacFrameFooterMeta.label, skins: skinsFor('HvacFrameFooter'), render: () => <HvacFrameFooter content={effective} /> },
        { name: 'DetailLanesFooter', id: detailLanesFooterMeta.id, label: detailLanesFooterMeta.label, skins: skinsFor('DetailLanesFooter'), render: () => <DetailLanesFooter content={effective} /> },
      ],
    },
    {
      id: 'seo',
      label: 'SEO',
      iconName: 'Code',
      variants: [
        {
          name: 'SeoDefault',
          id: seoDefaultMeta.id,
          label: seoDefaultMeta.label,
          skins: skinsFor('SeoDefault'),
          render: () => (
            <SeoPreviewBody
              metadata={{
                title: effective.seo.title,
                description: effective.seo.description,
                alternates: { canonical: effective.seo.canonical },
              }}
              jsonLd={null}
            />
          ),
        },
        {
          name: 'SeoLocalBusiness',
          id: seoLocalBusinessMeta.id,
          label: seoLocalBusinessMeta.label,
          skins: skinsFor('SeoLocalBusiness'),
          render: () => (
            <SeoPreviewBody
              metadata={{
                title: effective.seo.title || effective.brand.name,
                description: effective.seo.description || effective.brand.tagline,
                alternates: { canonical: effective.seo.canonical },
              }}
              // The real builder the template ships, not a hand-copy. The previous inline
              // object had already drifted from the component it mirrored — it was missing
              // aggregateRating and openingHoursSpecification entirely, so the preview
              // disagreed with the (non-)output in both directions.
              jsonLd={buildJsonLd(effective)}
            />
          ),
        },
      ],
    },
  ];
}
