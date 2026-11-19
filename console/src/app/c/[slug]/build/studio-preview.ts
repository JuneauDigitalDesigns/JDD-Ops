/**
 * The content the Studio's pages render: the effective content with the routing the export writes
 * beside it, so the Studio previews exactly the site that ships.
 *
 * - `nav`: the composition's routes, not the intake's hash anchors.
 * - `servicePages` and `areaPages`: the pages that exist, as the export writes them into site.ts.
 *   The town sections find their town in `areaPages` (townPageFor), so without it every town
 *   page's header and body drew nothing in the Studio: on _e2e_test_starter (2026-11-18) Winter
 *   Park, Maitland and Oviedo showed only their final call to action.
 * - Staged uploads shown through the console (lib/stagedUploads.ts).
 *
 * Preview only: the saved and exported content is `effective` itself, and the export derives its
 * own routing.
 */
import { navLinksFor, type SiteComposition } from '@/lib/pages';
import { withStagedPreviews } from '@/lib/stagedUploads';
import type { SiteContent } from '@/data/site';
import { areaPageRefs } from './area-page-sync';
import { servicePageSlugs } from './vertical-templates';

export function studioPreviewContent(effective: SiteContent, composition: SiteComposition): SiteContent {
  return withStagedPreviews({
    ...effective,
    nav: navLinksFor(composition),
    servicePages: servicePageSlugs(composition),
    areaPages: areaPageRefs(composition, effective),
  });
}
