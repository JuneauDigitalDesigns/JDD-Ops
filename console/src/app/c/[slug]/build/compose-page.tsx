/**
 * composePage — turn a PageInstance + site chrome into the ordered React nodes that make up
 * that page: nav, the page's body sections, footer. This is the single source of truth for
 * "render a page in the Studio", shared by the active-page preview and the tabbed all-pages
 * preview.
 *
 * Every section except `pageHeader` renders through the existing catalog (categories.tsx's
 * `render(skin)`, which reads the shared `effective` content). `pageHeader` is special: its copy
 * is per-route (SiteContent.subpages[route].header), so it's rendered directly with that slice,
 * and made inline-editable via an `editPrefix` so header text can be edited in the Studio.
 */
import type { ReactNode } from 'react';
import type { PageHeaderContent } from '@jdd/schema';
import type { SiteContent } from '@/data/site';
import { defaultSkin } from '@/lib/skins';
import PageHeaderSimple from '@/components/catalog/pageHeader/PageHeaderSimple';
import HvacPageHeader from '@/components/catalog/pageHeader/HvacPageHeader';
import RoofingPageHeader from '@/components/catalog/pageHeader/RoofingPageHeader';
import LawnPageHeader from '@/components/catalog/pageHeader/LawnPageHeader';
import PlumbingPageHeader from '@/components/catalog/pageHeader/PlumbingPageHeader';
import DetailPageHeader from '@/components/catalog/pageHeader/DetailPageHeader';
import WashPageHeader from '@/components/catalog/pageHeader/WashPageHeader';
import HvacFramePageHeader from '@/components/catalog/pageHeader/HvacFramePageHeader';
import DetailLanesPageHeader from '@/components/catalog/pageHeader/DetailLanesPageHeader';
import RoofingHorizonPageHeader from '@/components/catalog/pageHeader/RoofingHorizonPageHeader';
import PlumbingDeskPageHeader from '@/components/catalog/pageHeader/PlumbingDeskPageHeader';
import LawnPlanBarPageHeader from '@/components/catalog/pageHeader/LawnPlanBarPageHeader';
import HvacNav from '@/components/catalog/nav/HvacNav';
import HvacServiceHeader from '@/components/catalog/pageHeader/HvacServiceHeader';
import HvacServiceDetail from '@/components/catalog/services/HvacServiceDetail';
import HvacFinalCta from '@/components/catalog/finalCta/HvacFinalCta';
import DetailServiceHeader from '@/components/catalog/pageHeader/DetailServiceHeader';
import DetailServiceDetail from '@/components/catalog/services/DetailServiceDetail';
import DetailFinalCta from '@/components/catalog/finalCta/DetailFinalCta';
import LawnServiceHeader from '@/components/catalog/pageHeader/LawnServiceHeader';
import LawnServiceDetail from '@/components/catalog/services/LawnServiceDetail';
import LawnFinalCta from '@/components/catalog/finalCta/LawnFinalCta';
import PlumbingServiceHeader from '@/components/catalog/pageHeader/PlumbingServiceHeader';
import PlumbingServiceDetail from '@/components/catalog/services/PlumbingServiceDetail';
import PlumbingFinalCta from '@/components/catalog/finalCta/PlumbingFinalCta';
import RoofingServiceHeader from '@/components/catalog/pageHeader/RoofingServiceHeader';
import RoofingHorizonServiceHeader from '@/components/catalog/pageHeader/RoofingHorizonServiceHeader';
import PlumbingDeskServiceHeader from '@/components/catalog/pageHeader/PlumbingDeskServiceHeader';
import LawnPlanBarServiceHeader from '@/components/catalog/pageHeader/LawnPlanBarServiceHeader';
import RoofingServiceDetail from '@/components/catalog/services/RoofingServiceDetail';
import RoofingHorizonServiceDetail from '@/components/catalog/services/RoofingHorizonServiceDetail';
import PlumbingDeskServiceDetail from '@/components/catalog/services/PlumbingDeskServiceDetail';
import LawnPlanBarServiceDetail from '@/components/catalog/services/LawnPlanBarServiceDetail';
import RoofingFinalCta from '@/components/catalog/finalCta/RoofingFinalCta';
import RoofingHorizonFinalCta from '@/components/catalog/finalCta/RoofingHorizonFinalCta';
import PlumbingDeskFinalCta from '@/components/catalog/finalCta/PlumbingDeskFinalCta';
import LawnPlanBarFinalCta from '@/components/catalog/finalCta/LawnPlanBarFinalCta';
import HvacTownHeader from '@/components/catalog/pageHeader/HvacTownHeader';
import HvacTownBody from '@/components/catalog/trust/HvacTownBody';
import DetailTownHeader from '@/components/catalog/pageHeader/DetailTownHeader';
import DetailTownBody from '@/components/catalog/trust/DetailTownBody';
import WashServiceHeader from '@/components/catalog/pageHeader/WashServiceHeader';
import HvacFrameServiceHeader from '@/components/catalog/pageHeader/HvacFrameServiceHeader';
import DetailLanesServiceHeader from '@/components/catalog/pageHeader/DetailLanesServiceHeader';
import WashServiceDetail from '@/components/catalog/services/WashServiceDetail';
import HvacFrameServiceDetail from '@/components/catalog/services/HvacFrameServiceDetail';
import DetailLanesServiceDetail from '@/components/catalog/services/DetailLanesServiceDetail';
import WashFinalCta from '@/components/catalog/finalCta/WashFinalCta';
import HvacFrameFinalCta from '@/components/catalog/finalCta/HvacFrameFinalCta';
import DetailLanesFinalCta from '@/components/catalog/finalCta/DetailLanesFinalCta';
import WashTownHeader from '@/components/catalog/pageHeader/WashTownHeader';
import HvacFrameTownHeader from '@/components/catalog/pageHeader/HvacFrameTownHeader';
import DetailLanesTownHeader from '@/components/catalog/pageHeader/DetailLanesTownHeader';
import WashTownBody from '@/components/catalog/trust/WashTownBody';
import HvacFrameTownBody from '@/components/catalog/trust/HvacFrameTownBody';
import HvacServices from '@/components/catalog/services/HvacServices';
import HvacFrameServices from '@/components/catalog/services/HvacFrameServices';
import RoofingServices from '@/components/catalog/services/RoofingServices';
import RoofingHorizonServices from '@/components/catalog/services/RoofingHorizonServices';
import LawnServices from '@/components/catalog/services/LawnServices';
import LawnPlanBarServices from '@/components/catalog/services/LawnPlanBarServices';
import PlumbingServices from '@/components/catalog/services/PlumbingServices';
import PlumbingDeskServices from '@/components/catalog/services/PlumbingDeskServices';
import DetailServices from '@/components/catalog/services/DetailServices';
import DetailLanesServices from '@/components/catalog/services/DetailLanesServices';
import WashServices from '@/components/catalog/services/WashServices';
import { HOME_SERVICES } from '@/lib/sectionCaps';
import DetailLanesTownBody from '@/components/catalog/trust/DetailLanesTownBody';
import LawnTownHeader from '@/components/catalog/pageHeader/LawnTownHeader';
import LawnTownBody from '@/components/catalog/trust/LawnTownBody';
import PlumbingTownHeader from '@/components/catalog/pageHeader/PlumbingTownHeader';
import PlumbingTownBody from '@/components/catalog/trust/PlumbingTownBody';
import RoofingTownHeader from '@/components/catalog/pageHeader/RoofingTownHeader';
import RoofingHorizonTownHeader from '@/components/catalog/pageHeader/RoofingHorizonTownHeader';
import PlumbingDeskTownHeader from '@/components/catalog/pageHeader/PlumbingDeskTownHeader';
import LawnPlanBarTownHeader from '@/components/catalog/pageHeader/LawnPlanBarTownHeader';
import RoofingTownBody from '@/components/catalog/trust/RoofingTownBody';
import RoofingHorizonTownBody from '@/components/catalog/trust/RoofingHorizonTownBody';
import PlumbingDeskTownBody from '@/components/catalog/trust/PlumbingDeskTownBody';
import LawnPlanBarTownBody from '@/components/catalog/trust/LawnPlanBarTownBody';
import { SERVICE_PAGE_SECTIONS } from '@/lib/servicePageSections';
import { AREA_PAGE_SECTIONS } from '@/lib/areaPageSections';
import type { CategoryEntry } from './categories';
import { navHref, type PageInstance, type SectionRef, type SiteComposition } from '@/lib/pages';

export type ComposedNode = { key: string; node: ReactNode };

/** The services sections the HOME page hands `home` (at most HOME_SERVICES[name] services, then a
 *  button to /services), exactly as sectionSlugAttrs does at export. Every other page lists all. */
const HOME_SERVICES_RENDER: Record<string, (p: { content: SiteContent }) => ReactNode> = {
  HvacServices: (p) => <HvacServices {...p} home />,
  HvacFrameServices: (p) => <HvacFrameServices {...p} home />,
  RoofingServices: (p) => <RoofingServices {...p} home />,
  RoofingHorizonServices: (p) => <RoofingHorizonServices {...p} home />,
  LawnServices: (p) => <LawnServices {...p} home />,
  LawnPlanBarServices: (p) => <LawnPlanBarServices {...p} home />,
  PlumbingServices: (p) => <PlumbingServices {...p} home />,
  PlumbingDeskServices: (p) => <PlumbingDeskServices {...p} home />,
  DetailServices: (p) => <DetailServices {...p} home />,
  DetailLanesServices: (p) => <DetailLanesServices {...p} home />,
  WashServices: (p) => <WashServices {...p} home />,
};

/** The sections that take `serviceSlug` on a per-service page, by name. Kept in step with
 *  SERVICE_PAGE_SECTIONS (lib/servicePageSections.ts), which the export uses for the same job. */
const SERVICE_RENDER: Record<string, (p: { content: SiteContent; serviceSlug: string }) => ReactNode> = {
  HvacServiceHeader: (p) => <HvacServiceHeader {...p} />,
  HvacServiceDetail: (p) => <HvacServiceDetail {...p} />,
  HvacFinalCta: (p) => <HvacFinalCta {...p} />,
  DetailServiceHeader: (p) => <DetailServiceHeader {...p} />,
  DetailServiceDetail: (p) => <DetailServiceDetail {...p} />,
  DetailFinalCta: (p) => <DetailFinalCta {...p} />,
  LawnServiceHeader: (p) => <LawnServiceHeader {...p} />,
  LawnServiceDetail: (p) => <LawnServiceDetail {...p} />,
  LawnFinalCta: (p) => <LawnFinalCta {...p} />,
  PlumbingServiceHeader: (p) => <PlumbingServiceHeader {...p} />,
  PlumbingServiceDetail: (p) => <PlumbingServiceDetail {...p} />,
  PlumbingFinalCta: (p) => <PlumbingFinalCta {...p} />,
  RoofingServiceHeader: (p) => <RoofingServiceHeader {...p} />,
  RoofingHorizonServiceHeader: (p) => <RoofingHorizonServiceHeader {...p} />,
  PlumbingDeskServiceHeader: (p) => <PlumbingDeskServiceHeader {...p} />,
  LawnPlanBarServiceHeader: (p) => <LawnPlanBarServiceHeader {...p} />,
  RoofingServiceDetail: (p) => <RoofingServiceDetail {...p} />,
  RoofingHorizonServiceDetail: (p) => <RoofingHorizonServiceDetail {...p} />,
  PlumbingDeskServiceDetail: (p) => <PlumbingDeskServiceDetail {...p} />,
  LawnPlanBarServiceDetail: (p) => <LawnPlanBarServiceDetail {...p} />,
  RoofingFinalCta: (p) => <RoofingFinalCta {...p} />,
  RoofingHorizonFinalCta: (p) => <RoofingHorizonFinalCta {...p} />,
  PlumbingDeskFinalCta: (p) => <PlumbingDeskFinalCta {...p} />,
  LawnPlanBarFinalCta: (p) => <LawnPlanBarFinalCta {...p} />,
  WashServiceHeader: (p) => <WashServiceHeader {...p} />,
  HvacFrameServiceHeader: (p) => <HvacFrameServiceHeader {...p} />,
  DetailLanesServiceHeader: (p) => <DetailLanesServiceHeader {...p} />,
  WashServiceDetail: (p) => <WashServiceDetail {...p} />,
  HvacFrameServiceDetail: (p) => <HvacFrameServiceDetail {...p} />,
  DetailLanesServiceDetail: (p) => <DetailLanesServiceDetail {...p} />,
  WashFinalCta: (p) => <WashFinalCta {...p} />,
  HvacFrameFinalCta: (p) => <HvacFrameFinalCta {...p} />,
  DetailLanesFinalCta: (p) => <DetailLanesFinalCta {...p} />,
};

/** The town page sections, by name. Kept in step with AREA_PAGE_SECTIONS (lib/areaPageSections.ts),
 *  which the export uses for the same job. With no townSlug they draw the /areas index. */
type AreaProps = { content: SiteContent; townSlug?: string; serviceSlug?: string };
const AREA_RENDER: Record<string, (p: AreaProps) => ReactNode> = {
  HvacTownHeader: (p) => <HvacTownHeader {...p} />,
  HvacTownBody: (p) => <HvacTownBody {...p} />,
  DetailTownHeader: (p) => <DetailTownHeader {...p} />,
  DetailTownBody: (p) => <DetailTownBody {...p} />,
  LawnTownHeader: (p) => <LawnTownHeader {...p} />,
  LawnTownBody: (p) => <LawnTownBody {...p} />,
  PlumbingTownHeader: (p) => <PlumbingTownHeader {...p} />,
  PlumbingTownBody: (p) => <PlumbingTownBody {...p} />,
  RoofingTownHeader: (p) => <RoofingTownHeader {...p} />,
  RoofingHorizonTownHeader: (p) => <RoofingHorizonTownHeader {...p} />,
  PlumbingDeskTownHeader: (p) => <PlumbingDeskTownHeader {...p} />,
  LawnPlanBarTownHeader: (p) => <LawnPlanBarTownHeader {...p} />,
  RoofingTownBody: (p) => <RoofingTownBody {...p} />,
  RoofingHorizonTownBody: (p) => <RoofingHorizonTownBody {...p} />,
  PlumbingDeskTownBody: (p) => <PlumbingDeskTownBody {...p} />,
  LawnPlanBarTownBody: (p) => <LawnPlanBarTownBody {...p} />,
  WashTownHeader: (p) => <WashTownHeader {...p} />,
  HvacFrameTownHeader: (p) => <HvacFrameTownHeader {...p} />,
  DetailLanesTownHeader: (p) => <DetailLanesTownHeader {...p} />,
  WashTownBody: (p) => <WashTownBody {...p} />,
  HvacFrameTownBody: (p) => <HvacFrameTownBody {...p} />,
  DetailLanesTownBody: (p) => <DetailLanesTownBody {...p} />,
};

/** The slugs a town page section gets on its page: exactly what sectionSlugAttrs gives it at export. */
function areaSlugs(page: PageInstance): { townSlug?: string; serviceSlug?: string } {
  const parts = page.route.split('/');
  if (page.pageType === 'area' && parts[0] === 'areas' && parts.length === 2) return { townSlug: parts[1] };
  if (page.pageType === 'spoke' && parts[0] === 'areas' && parts.length === 3) return { townSlug: parts[1], serviceSlug: parts[2] };
  return {};
}

// One page header per vertical, as the export writes them. They take the Studio's content so the
// header photo is the client's, not the template's sample CONTENT. Anything else falls back to
// PageHeaderSimple, as before.
const TRADE_PAGE_HEADERS: Record<string, (p: { data: PageHeaderContent; editPrefix?: string; content?: SiteContent }) => ReactNode> = {
  HvacPageHeader,
  RoofingPageHeader,
  LawnPageHeader,
  PlumbingPageHeader,
  DetailPageHeader,
  WashPageHeader,
  HvacFramePageHeader,
  DetailLanesPageHeader,
  RoofingHorizonPageHeader,
  PlumbingDeskPageHeader,
  LawnPlanBarPageHeader,
};

/** A neutral header used when a subpage has no generated header copy yet. */
function placeholderHeader(label: string): PageHeaderContent {
  return { eyebrow: '', title: label, sub: '', cta: null };
}

/**
 * Render one section ref for one page. Exported (not just used internally) so callers that need
 * to wrap individual sections — PageStudio's editable live preview, for hover-to-change-skin
 * chrome — can build their own node list from the same rendering logic instead of duplicating it.
 */
export function renderSection(
  ref: SectionRef,
  page: PageInstance,
  categories: CategoryEntry[],
  effective: SiteContent,
): ReactNode {
  if (page.route === '' && HOME_SERVICES[ref.name] && HOME_SERVICES_RENDER[ref.name]) {
    return HOME_SERVICES_RENDER[ref.name]({ content: effective });
  }
  if (ref.name === 'HvacNav') {
    return <HvacNav content={effective} currentPath={navHref(page.route)} />;
  }
  // A per-service page: its service sections render that one service (the export passes the same
  // slug), so the Studio previews exactly the page that ships.
  if (page.pageType === 'service' && SERVICE_PAGE_SECTIONS.has(ref.name) && SERVICE_RENDER[ref.name]) {
    return SERVICE_RENDER[ref.name]({ content: effective, serviceSlug: page.route.slice('services/'.length) });
  }
  // A town page, a town + service page or the /areas index: its town sections render that town
  // (and that service), or the index when the page names no town, as the export wires them.
  if (AREA_PAGE_SECTIONS.has(ref.name) && AREA_RENDER[ref.name]) {
    return AREA_RENDER[ref.name]({ content: effective, ...areaSlugs(page) });
  }
  // A spoke's final CTA opens its form with the service already chosen, as on a service page.
  if (page.pageType === 'spoke' && SERVICE_PAGE_SECTIONS.has(ref.name) && SERVICE_RENDER[ref.name]) {
    return SERVICE_RENDER[ref.name]({ content: effective, serviceSlug: areaSlugs(page).serviceSlug ?? '' });
  }
  if (ref.categoryId === 'pageHeader') {
    const data = effective.subpages?.[page.route]?.header ?? placeholderHeader(page.label);
    const editPrefix = `subpages.${page.route}.header`;
    // Each vertical's own page header, as the export writes it. Only HVAC was mapped, so the
    // other five verticals previewed PageHeaderSimple instead of the header that ships.
    const Header = TRADE_PAGE_HEADERS[ref.name];
    if (Header) return <Header data={data} editPrefix={editPrefix} content={effective} />;
    return <PageHeaderSimple data={data} editPrefix={editPrefix} />;
  }
  const variant = categories
    .find((c) => c.id === ref.categoryId)
    ?.variants.find((v) => v.name === ref.name);
  return variant ? variant.render(ref.skin ?? defaultSkin(ref.name)) : null;
}

/** The full page as ordered nodes: [nav, ...body sections, footer]. */
export function composePage(
  page: PageInstance,
  chrome: SiteComposition['chrome'],
  categories: CategoryEntry[],
  effective: SiteContent,
): ComposedNode[] {
  return [
    { key: 'nav', node: renderSection(chrome.nav, page, categories, effective) },
    ...page.sections.map((ref, i) => ({
      key: `${ref.categoryId}-${i}`,
      node: renderSection(ref, page, categories, effective),
    })),
    { key: 'footer', node: renderSection(chrome.footer, page, categories, effective) },
  ];
}
