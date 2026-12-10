import { SERVICE_PAGE_SECTIONS } from '@/lib/servicePageSections';
import { HOME_SERVICES } from '@/lib/sectionCaps';

/**
 * The catalog sections of a town page (/areas/<town>) and a town + service spoke
 * (/areas/<town>/<service>) that render ONE town (local SEO, Xander 2026-11-12). wirePages and the
 * Studio hand each of them `townSlug`, and on a spoke `serviceSlug` too, the way service pages hand
 * SERVICE_PAGE_SECTIONS their `serviceSlug`.
 *
 * Each trade's town header and body (lib/TownPage.tsx draws them; Xander approved the mockups
 * "HVAC Town Pages" on 2026-11-12). Without a townSlug they draw the /areas index instead.
 */
export const AREA_PAGE_SECTIONS: ReadonlySet<string> = new Set<string>([
  'HvacTownHeader', 'HvacTownBody',
  'DetailTownHeader', 'DetailTownBody',
  'LawnTownHeader', 'LawnTownBody',
  'PlumbingTownHeader', 'PlumbingTownBody',
  'RoofingTownHeader', 'RoofingTownBody', 'RoofingHorizonTownHeader', 'PlumbingDeskTownHeader', 'LawnPlanBarTownHeader', 'RoofingHorizonTownBody', 'PlumbingDeskTownBody', 'LawnPlanBarTownBody',
  'WashTownHeader', 'HvacFrameTownHeader', 'DetailLanesTownHeader', 'WashTownBody', 'HvacFrameTownBody', 'DetailLanesTownBody',
]);

/**
 * The slug props a section gets on its page, as JSX attribute text (' serviceSlug="ac-repair"'),
 * or '' when it gets none. One function for wirePages, so a page file can never hand a section a
 * slug its page doesn't have:
 *   /services/<s>          -> SERVICE_PAGE_SECTIONS get serviceSlug
 *   /areas/<t>             -> AREA_PAGE_SECTIONS get townSlug
 *   /areas/<t>/<s> (spoke) -> AREA_PAGE_SECTIONS get townSlug and serviceSlug; SERVICE_PAGE_SECTIONS
 *                             (the vertical's final CTA) get serviceSlug, so the form opens with
 *                             the service already chosen.
 *   / (home)               -> the services sections in HOME_SERVICES get `home`, so they show at
 *                             most that many services and a button to /services (Xander,
 *                             2026-12-09); the Services page keeps listing every one.
 */
export function sectionSlugAttrs(page: { pageType: string; route: string }, sectionName: string): string {
  if (page.route === '' && Object.prototype.hasOwnProperty.call(HOME_SERVICES, sectionName)) return ' home';
  const parts = page.route.split('/');
  const attr = (k: string, v: string) => ` ${k}=${JSON.stringify(v)}`;
  if (page.pageType === 'service' && parts[0] === 'services' && parts.length === 2) {
    return SERVICE_PAGE_SECTIONS.has(sectionName) ? attr('serviceSlug', parts[1]) : '';
  }
  if (page.pageType === 'area' && parts[0] === 'areas' && parts.length === 2) {
    return AREA_PAGE_SECTIONS.has(sectionName) ? attr('townSlug', parts[1]) : '';
  }
  if (page.pageType === 'spoke' && parts[0] === 'areas' && parts.length === 3) {
    if (AREA_PAGE_SECTIONS.has(sectionName)) return attr('townSlug', parts[1]) + attr('serviceSlug', parts[2]);
    if (SERVICE_PAGE_SECTIONS.has(sectionName)) return attr('serviceSlug', parts[2]);
  }
  return '';
}
