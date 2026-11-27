/**
 * The lead/demo-call wire shapes, and the stage list.
 *
 * Split out of leadQueue.ts deliberately: that file is `server-only` because it holds the
 * Redis client, and LEAD_STAGES is a runtime VALUE the board and modal both need. Importing
 * it from there dragged `server-only` into the client bundle and the whole route 500'd. Types
 * alone would have been fine — they erase — but the array does not.
 *
 * So: shapes and constants here (client-safe), I/O in leadQueue.ts (server-only).
 *
 * This is a deliberate local copy of the producer's shapes in the agency site, NOT an import
 * from @jdd/schema. That package currently has uncommitted v1.6.0 work while its last released
 * tag — and all three consumers' pins — are v1.4.0, so promoting these would mean untangling
 * that first.
 *
 * The copies have deliberately diverged in one place: 'manual' is a console-only LeadSource with
 * no producer counterpart, because only this app can create a lead by hand. Nothing needs to
 * change on the site side — the only lead it ever reads back is via jdd:lead:by-call:{callId},
 * and a manual lead has no callId.
 */

import type { ReviewSource } from '@jdd/schema';
import type { SocialPlatform } from './leadSocialPages';

/**
 * The board's stages (Xander, 2026-11-15). There is no "won": a won lead is a New client, and only
 * the close wizard's conversion makes one (lib/closeConvert.ts). Records written before this carry
 * qualified, quoted or won; lib/leadStages.ts `normaliseStage` reads them as their new stage.
 */
export type LeadStage = 'new' | 'contacted' | 'scheduled' | 'client' | 'lost';
export type LeadSource = 'form' | 'call' | 'manual';
export type PlanInterest = 'website' | 'starter' | 'growth' | 'enterprise';

export const LEAD_STAGES: LeadStage[] = ['new', 'contacted', 'scheduled', 'client', 'lost'];

/** One entry in a lead's history. Written by both the agency site and this console. */
export interface LeadActivity {
  at: number;
  kind: string;
  text: string;
}

export interface QueuedLead {
  id: string;
  /** Epoch ms — doubles as the sorted-set score. */
  receivedAt: number;
  source: LeadSource;
  stage: LeadStage;
  /** Fractional sort position within its column; absent = never dragged. */
  order?: number;
  name: string;
  businessName: string;
  phone: string;
  email?: string | null;
  planInterest: PlanInterest | null;
  note?: string;
  trade?: string | null;
  /** → jdd:democall:item:{callId}, for source: 'call'. */
  callId?: string;
  notes?: string;
  activity: LeadActivity[];
  lostReason?: string;
  updatedAt?: number;
  convertedSlug?: string;
  /**
   * → `jdd:client:{id}`, set by the Convert action. The other half of the link lives on
   * the record as `leadId`.
   *
   * `convertedSlug` is kept alongside it rather than replaced: it is what the board reads
   * to label a won card, it predates this field on existing leads, and a slug can change
   * while this id cannot. Prefer this one when resolving; fall back to the slug.
   */
  clientRecordId?: string;
  /** When the close wizard converted it: the moment it became a New client. */
  becameClientAt?: number;
  /** When it left the board for Client Lead Cards, 24 hours after `becameClientAt`. */
  clientCardsAt?: number;
  /**
   * The trade mockup building this lead's site (lib/mockups.ts), set when the lead is dropped on a
   * Site builds tile and cleared by Clear mockup and Promote. The mockup's own `_meta.preview` is
   * the source of truth; this copy is what the board's card chip reads without opening folders.
   */
  siteBuild?: { mockup: string; vertical: string; startedAt: string };
  /** The client a mockup was promoted to: set by Promote, paid or unpaid. */
  promotedSlug?: string;

  // ── Sales tool (2026-11-14) ─────────────────────────────────────────────────
  // What the operator knows about the business, for the instant preview and, on conversion, the
  // client's starting data (lib/leadCarryover.ts). All optional: older leads, and every lead the
  // agency site writes, have none of them.

  /** The business's current website, normalized to an absolute http(s) URL. */
  websiteUrl?: string;
  /** The town the business is based in. */
  mainTown?: string;
  /** The other towns it serves; the main town is not repeated here. */
  serviceTowns?: string[];
  /** Trade chips, in the order picked. The first vertical chip is the preview's template. */
  trades?: LeadTrade[];
  /**
   * The operator's "owner allowed the scan" tick, as the epoch ms it was ticked. Absent means not
   * allowed: the scan route refuses (lib/leadScan.ts).
   */
  scanAllowedAt?: number;
  /** The last permitted scan's results. Replaced whole by the next scan. */
  scan?: LeadScan;
  /** Photos from the business's site that passed every check (lib/photoCheck.ts). URLs only. */
  photos?: LeadPhoto[];
  /** Reviews the operator typed in. Never scanned. */
  reviews?: LeadReview[];
  /** Services the operator typed on the card. Scanned ones stay in `scan.services`. */
  services?: string[];
  /**
   * Scanned items the operator removed, by key: `fact:<field>`, `service:<value>`, `town:<value>`
   * (values compared case-insensitively). Kept across rescans; dismissed items never carry over.
   */
  scanDismissed?: string[];
  /** Images the last scan found and refused, with why. Replaced by each scan, at most 40. */
  photosRejected?: LeadPhotoReject[];
  /**
   * The site preview's Colors drawer pick: a preset id from data/palette-presets.ts (2026-11-15, D4).
   * Carried into the client's palette on conversion unless onboarding gives one (leadSitePatch).
   */
  colorPreset?: string;

  // ── Cold-call script (2026-11-16) ──────────────────────────────────────────────────────────
  // The business's overall Google numbers, typed on the card, for the script's "[X] stars with [X]
  // reviews". Separate from `reviews` above, which exist only to show on the preview site: never
  // derived from them, never carried into them. Nothing scans these (no scan or Places data holds
  // a rating), and a card save never blanks one (lib/leadSalesInput.ts).

  /** Overall Google rating, 1 to 5, one decimal place (4.7). */
  googleRating?: number;
  /** Total Google review count. */
  googleReviewCount?: number;

  /**
   * The business's social pages, typed on the Business tab (2026-11-16), in the order added.
   * lib/leadSocialPages.ts: a save never blanks them.
   */
  socialPages?: LeadSocialPage[];

  /**
   * The preview's stock photo (2026-11-18): an Unsplash photo picked for a lead with no photos of
   * its own, so the preview looks like their trade. PREVIEW ONLY: never a client's image. It is not
   * one of `photos`, so leadFacts, the carryover, the close and the Studio never see it. Written only
   * by POST /api/leads/stock-photo; PATCH /api/leads ignores it.
   */
  stockPhoto?: LeadStockPhoto;
  /** Photos chosen per preview section, by slot (2026-11-18). Preview only. */
  previewPhotos?: Partial<Record<PreviewPhotoSlot, LeadPreviewPhoto>>;
  /** Marked a top contender on the board (2026-11-18): a visual marker on its card. */
  starred?: boolean;
  /**
   * The card's To do list (2026-11-18, lib/leadTasks.ts): tasks in the order added. At most one
   * open task is starred; that one shows on the board card.
   */
  tasks?: LeadTask[];
  /** When the To do tab was last opened: Needs attention's "not opened for" clock (lib/attention/sources/leadTodosRule.ts). */
  todoOpenedAt?: number;
}

/** One task on a lead's To do list. */
export interface LeadTask {
  /** A UUID the card makes, so the next change can name it before the save returns. */
  id: string;
  text: string;
  createdAt: number;
  /** Set when checked off; cleared when reopened. */
  doneAt?: number;
  /** The one task shown on the board card. Never set on a done task. */
  starred?: boolean;
}

/**
 * A photo chosen for one section of a lead's preview (Xander, 2026-11-18): uploaded and kept as one
 * of the lead's files on this machine (lib/leadFiles.ts), or a link typed in. It wins over the
 * lead's scanned photos, the Unsplash pick and the template's placeholders, for its section only.
 * Preview only: never carried over to a client.
 */
export type LeadPreviewPhoto =
  | { kind: 'upload'; fileId: string; url: string }
  | { kind: 'link'; url: string };

/**
 * The preview's photo sections: the hero, the about picture, each service's picture, and the two
 * logos (2026-11-21): the monogram in the nav ('monogram', images.nav.logoImage) and the wordmark in
 * the footer ('logo', images.footer.logoImage), keyed as the intake's Photos step keys them
 * (lib/photo-places.ts).
 */
export type PreviewPhotoSlot = 'hero' | 'about' | 'monogram' | 'logo' | `service:${string}`;

/** An Unsplash photo shown in a lead's preview, with what its credit needs (lib/stockPhotos.ts). */
export interface LeadStockPhoto {
  source: 'unsplash';
  id: string;
  /** The hotlinked image (Unsplash requires hotlinking): urls.raw sized for a hero, ixid kept. */
  url: string;
  alt: string;
  width: number;
  height: number;
  photographer: string;
  /** The photographer's Unsplash profile, without UTM parameters (added when shown). */
  photographerUrl: string;
  /** The UTM source for the credit links: the Unsplash app's name. */
  utmSource: string;
  /** The search it came from: a new search runs only when this changes. */
  query: string;
  pickedAt: number;
}

/** One social page: the platform, picked from a list with Other, and the page's link. */
export interface LeadSocialPage {
  platform: SocialPlatform;
  /** An absolute http(s) link. */
  url: string;
}

/** Why a scanned image was not kept (lib/photoCheck.ts, lib/leadScan.ts). */
export type PhotoRejectReason =
  | 'logo-or-icon'
  | 'robots'
  | 'fetch-failed'
  | 'wrong-type'
  | 'too-small'
  | 'too-large'
  | 'aspect'
  | 'transparent'
  | 'not-a-photo'
  | 'blurry'
  | 'unreadable'
  | 'duplicate'
  | 'site-unreliable';

export interface LeadPhotoReject {
  url: string;
  sourcePage: string;
  reason: PhotoRejectReason;
}

/** The vertical templates a trade chip can name. */
export const LEAD_TRADE_VERTICALS = ['hvac', 'roofing', 'plumbing', 'lawn-care', 'car-detailing', 'pressure-washing'] as const;
export type LeadTradeVertical = (typeof LEAD_TRADE_VERTICALS)[number];

/** A trade chip: one of the vertical templates, or a trade typed in. */
export type LeadTrade = { kind: 'vertical'; id: LeadTradeVertical } | { kind: 'custom'; label: string };

/** One scanned fact and the page it was read on. */
export interface LeadFact {
  value: string;
  sourceUrl: string;
}

export const LEAD_SCAN_FIELDS = [
  'name', 'phone', 'email', 'address', 'mainTown', 'tagline', 'license', 'established', 'hours',
] as const;
export type LeadScanField = (typeof LEAD_SCAN_FIELDS)[number];

export interface LeadScan {
  at: number;
  /** The page the scan started from. */
  url: string;
  /** Every page that was read: robots.txt allowed each one. */
  pages: string[];
  facts: Partial<Record<LeadScanField, LeadFact>>;
  serviceTowns: LeadFact[];
  services: LeadFact[];
  /** How many candidate photos were looked at; `photos` on the lead holds the ones that passed. */
  photosChecked: number;
}

/**
 * A photo on the business's own site that passed every check. Stored as its URL: the preview
 * hotlinks it, and it is downloaded only on conversion (lib/leadPhotos.ts).
 */
export interface LeadPhoto {
  url: string;
  /** The page it was found on. */
  sourcePage: string;
  width: number;
  height: number;
  contentType: string;
  /** The page's own alt text, or ''. */
  alt: string;
}

/** A review the operator typed in from a real profile. `verbatim` is the word-for-word tick. */
export interface LeadReview {
  id: string;
  q: string;
  a: string;
  /** 1-5, or 0 for no rating (shown without stars). */
  stars: number;
  source: ReviewSource;
  sourceUrl?: string;
  /** ISO date (YYYY-MM-DD or YYYY-MM). */
  date?: string;
  town?: string;
  /** Service slug, if the review is about one. */
  service?: string;
  verbatim: boolean;
}

/**
 * One call to the demo number. EVERY call gets one, including the anonymous ones that never
 * become leads — that's the point of keeping it separate from the funnel.
 */
export interface DemoCall {
  callId: string;
  at: number;
  fromNumber: string | null;
  durationMs: number | null;
  outcome: string | null;
  disconnectionReason: string | null;
  summary: string | null;
  recordingUrl: string | null;
  /** Set when this call also produced a card, so the Calls tab can mark it. */
  leadId?: string;
}
