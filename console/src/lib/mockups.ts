/**
 * The six trade mockups and what one holds (Xander, 2026-11-26/27: site builds and Promote).
 *
 * A trade mockup is a reusable client folder, `clients/_mockup_<trade>`, with its own repo and live
 * Vercel link. Dropping a lead on its tile in the leads board's Site builds strip fills it from the
 * lead card; the operator builds the site in Intake and Studio, deploys it for a live link, closes
 * the sale in Onboard (the close wizard) and Promote creates the real client from it. The mockup
 * then goes back to its saved default for the next lead.
 *
 * Marks in the mockup's site `_meta`:
 *   - `mockup: { vertical }`: this folder is a trade mockup (also at rest);
 *   - `preview: { leadId, business, session, startedAt }`: the lead whose site build it holds. The
 *     session is new on every start, and every draft saved on a mockup carries it, so a tab or a
 *     browser copy from an earlier lead can never write into, open on, or deploy a later one.
 * Marks on a promoted client's site `_meta`:
 *   - `promotedFrom: { leadId, mockup, orderId, at }`;
 *   - `awaitingPayment: { orderId, since, mockup }` while it was promoted before payment.
 *
 * Pure and client-safe.
 */
import { LEAD_TRADE_VERTICALS, type LeadTradeVertical } from './leadTypes';
import { VERTICALS } from './verticals';

export const MOCKUP_PREFIX = '_mockup_';
export const MOCKUP_VERTICALS = LEAD_TRADE_VERTICALS;

/** `roofing` → `_mockup_roofing`, `lawn-care` → `_mockup_lawn_care` (the folders onboard.js made). */
export function mockupSlugFor(vertical: LeadTradeVertical): string {
  return `${MOCKUP_PREFIX}${vertical.replace(/-/g, '_')}`;
}

/** The trade a mockup folder is for, or null when the slug isn't one of the six. */
export function verticalOfMockupSlug(slug: string): LeadTradeVertical | null {
  return MOCKUP_VERTICALS.find((v) => mockupSlugFor(v) === slug) ?? null;
}

export function isMockupSlug(slug: string): boolean {
  return verticalOfMockupSlug(slug) !== null;
}

/** The label a trade goes by in the console ("HVAC", "Lawn Care"). */
export function tradeLabel(vertical: string): string {
  return VERTICALS.find((v) => v.id === vertical)?.label ?? vertical;
}

export interface MockupMark { vertical: LeadTradeVertical }
export interface PreviewMark { leadId: string; business: string; session: string; startedAt: string }
export interface AwaitingPaymentMark { orderId: string; since: string; mockup: string }
export interface PromotedFromMark { leadId: string; mockup: string; orderId: string; at: string }

type Meta = Record<string, unknown>;

function metaOf(site: unknown): Meta | null {
  if (!site || typeof site !== 'object') return null;
  const meta = (site as { _meta?: unknown })._meta;
  return meta && typeof meta === 'object' ? (meta as Meta) : null;
}

function objectAt<T>(meta: Meta | null, key: string): T | null {
  const v = meta?.[key];
  return v && typeof v === 'object' ? (v as T) : null;
}

export function mockupOf(site: unknown): MockupMark | null {
  return objectAt<MockupMark>(metaOf(site), 'mockup');
}

/** The lead a mockup holds, or null at rest. */
export function previewOf(site: unknown): PreviewMark | null {
  const p = objectAt<PreviewMark>(metaOf(site), 'preview');
  return p && typeof p.leadId === 'string' && p.leadId ? p : null;
}

/**
 * Whether this site's export is noindexed: a trade mockup HOLDING a lead's site build (2026-11-27,
 * PR #239's "After merge" step 2). Its live link then shows a real prospect's business before that
 * business is a client. A mockup at rest is the sample business and stays indexable, as #239 keeps
 * it. A real client is never a mockup slug, so it is never noindexed, whatever its `_meta` says.
 */
export function noindexWhileHeld(slug: string, site: unknown): boolean {
  return isMockupSlug(slug) && mockupOf(site) !== null && previewOf(site) !== null;
}

export function awaitingPaymentOf(site: unknown): AwaitingPaymentMark | null {
  return objectAt<AwaitingPaymentMark>(metaOf(site), 'awaitingPayment');
}

export function promotedFromOf(site: unknown): PromotedFromMark | null {
  return objectAt<PromotedFromMark>(metaOf(site), 'promotedFrom');
}

/**
 * Why this site must not be provisioned (onboard.js) or synced, or null. Word for word the same as
 * the ops root's lib/mockup-guard.js, which onboard.js runs; console/test/mockup-guard-parity
 * holds the two equal.
 */
export function provisioningRefusal(site: unknown): string | null {
  const meta = metaOf(site);
  if (!meta) return null;
  const preview = objectAt<Partial<PreviewMark>>(meta, 'preview');
  if (meta.mockup && preview && typeof preview.leadId === 'string' && preview.leadId) {
    const who = typeof preview.business === 'string' && preview.business.trim() ? preview.business.trim() : 'a lead';
    return `This trade mockup holds a site build for ${who}. Promote it from the console (Build, Promote step) and onboard the promoted client instead.`;
  }
  if (objectAt(meta, 'awaitingPayment')) {
    return 'This client was promoted before payment and is awaiting payment. Onboard it once the payment clears.';
  }
  return null;
}

/**
 * Whether a save or an export from a tab belongs to the build the mockup holds now. A tab opened
 * on an earlier lead (or on the mockup at rest) sends that session, or none; anything but the
 * current one is refused, so it can't write over or deploy a different lead's site. Not a mockup:
 * always fine.
 */
export function sessionMismatch(site: unknown, sent: unknown): boolean {
  if (!mockupOf(site)) return false;
  const current = previewOf(site)?.session ?? null;
  const given = typeof sent === 'string' && sent ? sent : null;
  return given !== current;
}

/**
 * Whether a saved copy of the Studio's work (this browser's, or the server draft) may open on this
 * page. On a trade mockup only a copy from the build it holds now: one from an earlier lead, or from
 * the mockup at rest, is someone else's site. Every other client: any copy.
 */
export function bundleFitsBuild(input: { isMockup: boolean; previewSession: string | null }, bundle: unknown): boolean {
  if (!bundle || typeof bundle !== 'object') return false;
  if (!input.isMockup) return true;
  const given = (bundle as { previewSession?: unknown }).previewSession;
  return (typeof given === 'string' && given ? given : null) === input.previewSession;
}

/**
 * What a lead card puts into a mockup: the card's facts and scanned photos, never its colour pick
 * or reviews (Xander, 2026-11-27: "colors and reviews are changed/created in the intake/studio").
 * `leadSitePatch` is the conversion's patch; these are the paths a mockup fill leaves out.
 */
export const MOCKUP_FILL_SKIPS = ['brand.palette', 'testimonials.items'] as const;

export function mockupFillPatch(patch: Record<string, unknown>): Record<string, unknown> {
  const out = { ...patch };
  for (const p of MOCKUP_FILL_SKIPS) delete out[p];
  return out;
}

/**
 * The `_meta` keys only the console reads: a trade mockup's marks, a promoted client's, and
 * `lead_facts` (which paths came from a lead card, lib/leadCarryover.ts), and `generatedPalette` (the
 * name of a palette made from the logo, lib/colorPresetEdits.ts). A client repo's
 * ContentMeta type has none of them, so written into its src/data/site.ts they fail its strict
 * build: every export of a mockup holding a lead, and of any client converted from a lead, did
 * (found 2026-11-28 on the site builds click-through). The ops root's lib/mockup-guard.js has the
 * same list for onboard.js; console/test/mockup-guard-parity.test.mjs holds them equal.
 */
export const SITE_BUILD_MARKS = ['mockup', 'preview', 'promotedFrom', 'awaitingPayment', 'lead_facts', 'generatedPalette'] as const;

/** `_meta` without the site-build marks, for anything written into a client repo. */
export function withoutSiteBuildMarks<T extends Record<string, unknown>>(meta: T): Omit<T, (typeof SITE_BUILD_MARKS)[number]> {
  const out: Record<string, unknown> = { ...meta };
  for (const k of SITE_BUILD_MARKS) delete out[k];
  return out as Omit<T, (typeof SITE_BUILD_MARKS)[number]>;
}
