/**
 * What the browser knows about a Site builds tile (GET /api/mockups), and the card's site-build
 * state derived from it. Client-safe: lib/siteBuilds.ts is the server side.
 */
import type { PreviewMark } from './mockups';

/** Where the held lead's close stands. */
export type HolderClose = 'none' | 'started' | 'awaiting-payment' | 'paid';

export interface SiteBuildTileView {
  vertical: string;
  label: string;
  slug: string;
  /** The mockup folder exists and is marked as one. */
  ready: boolean;
  holder: PreviewMark | null;
  liveHost: string | null;
  close: HolderClose;
}

/** The tile holding this lead's build, if any. */
export function tileForLead(tiles: SiteBuildTileView[], leadId: string): SiteBuildTileView | null {
  return tiles.find((t) => t.holder?.leadId === leadId) ?? null;
}
