/**
 * The data side of a site build: filling a trade mockup from a lead card, and turning a mockup
 * into a promoted client (lib/mockups.ts has the marks; lib/mockupStore.ts does the files).
 *
 * Pure, so the tests run the same functions the routes do.
 */
import type { SiteContent } from '@jdd/schema';
import { siteFingerprint } from './siteDrift';
import { getPath, setPath } from './merge';
import { applyLeadPatch } from './leadCarryover';
import { leadSitePatch } from './leadFacts';
import { mockupFillPatch, type PreviewMark } from './mockups';
import type { QueuedLead } from './leadTypes';

type Site = SiteContent & { _meta?: Record<string, unknown> };
type Json = Record<string, unknown>;

/**
 * A mockup at its default, filled from a lead: the card's facts and scanned photos replace the
 * mockup's samples (tagged by applyLeadPatch, so Intake's chips say "Lead"), and the lead it now
 * holds. The mockup's own plan
 * is left alone: its live link runs on the mockup's website-plan env, and the order on the Onboard
 * step is where the client's plan is chosen.
 */
export function fillMockupFromLead(
  site: Site,
  input: { lead: QueuedLead; refs: { ref: string; alt: string }[]; session: string; now: Date },
): { site: Site; filled: string[]; preview: PreviewMark } {
  const { lead, refs, session, now } = input;
  const patch = mockupFillPatch(leadSitePatch(lead, refs));
  // The mockup's sample values are its own as far as the gap-fill rule can tell (hand-written,
  // not a preset's), so the lead would never replace them. Clear every path the lead has a value
  // for, let applyLeadPatch fill and tag them (Intake's chips then say "Lead"), and put the sample
  // back wherever the lead's value didn't take.
  let cleared = site;
  for (const path of Object.keys(patch)) cleared = setPath(cleared, path, null) as Site;
  const { site: filledSite, filled } = applyLeadPatch(cleared, patch);
  let restored = filledSite as Site;
  for (const path of Object.keys(patch)) {
    if (!filled.includes(path)) restored = setPath(restored, path, getPath(site, path)) as Site;
  }
  const preview: PreviewMark = {
    leadId: lead.id,
    business: (lead.businessName || lead.name || '').trim(),
    session,
    startedAt: now.toISOString(),
  };
  return { site: { ...restored, _meta: { ...(restored._meta ?? {}), preview } } as Site, filled, preview };
}

/** The details an order carries that replace the mockup's on Promote (Xander, 2026-11-26, D9). */
export interface OrderDetails {
  /** The business name the order states (its DBA, else its legal name). */
  name: string;
  address: string;
  /** Contact mobile and portal login: written only where the site has none (see below). */
  phone: string;
  email: string;
}

export interface PromoteInput {
  leadId: string;
  mockup: string;
  orderId: string;
  plan: 'website' | 'starter' | 'growth' | 'enterprise';
  receptionistMode?: string;
  details: OrderDetails;
  /** Promote unpaid: the client is created flagged Awaiting payment. */
  unpaid: boolean;
  now: Date;
}

const phoneHrefOf = (phone: string) => {
  const digits = phone.replace(/\D/g, '');
  if (!digits) return '';
  return `tel:+${digits.length === 10 ? `1${digits}` : digits}`;
};

/**
 * The promoted client's site: the mockup's, with the mockup's marks removed, where it came from
 * added, the order's plan, and the order's details.
 *
 * Which details the order replaces: the business name and the address, the two the client states
 * as the business's own on the Order step. The order's phone is the contact's mobile and its email
 * is the portal login: either can be a person's rather than the business's public line, so they
 * only fill a site that has none. Every path changed is returned, so the toast can say so.
 */
export function promotedSite(site: Site, input: PromoteInput): { site: Site; changed: string[] } {
  let next = JSON.parse(JSON.stringify(site)) as Site;
  const changed: string[] = [];
  const set = (path: string, value: string) => {
    if (!value || getPath(next, path) === value) return;
    next = setPath(next, path, value) as Site;
    changed.push(path);
  };
  const fill = (path: string, value: string) => {
    const cur = getPath(next, path);
    if (typeof cur === 'string' && cur.trim()) return;
    set(path, value);
  };

  const { details } = input;
  set('brand.name', details.name.trim());
  set('brand.short', details.name.trim());
  set('brand.address', details.address.trim());
  fill('brand.phone', details.phone.trim());
  if (changed.includes('brand.phone')) set('brand.phoneHref', phoneHrefOf(details.phone));
  fill('brand.email', details.email.trim());

  const meta: Json = { ...(next._meta ?? {}) };
  delete meta.mockup;
  delete meta.preview;
  meta.selectedPlan = input.plan;
  meta.promotedFrom = { leadId: input.leadId, mockup: input.mockup, orderId: input.orderId, at: input.now.toISOString() };
  if (input.unpaid) meta.awaitingPayment = { orderId: input.orderId, since: input.now.toISOString(), mockup: input.mockup };
  else delete meta.awaitingPayment;
  next = { ...next, _meta: meta } as Site;
  return { site: next, changed };
}

/** The INTAKE envelope onboard.js reads, as the close's conversion writes it (seedClientFolder). */
export function promotedEnvelope(site: Site, input: Pick<PromoteInput, 'plan' | 'receptionistMode'>): Json {
  return {
    plan: input.plan,
    ...(input.plan !== 'website' && input.receptionistMode ? { receptionistMode: input.receptionistMode } : {}),
    siteCount: 1,
    sites: [site],
  };
}

/**
 * The mockup's draft, carried to the promoted client: its copy of the site becomes the promoted
 * site, an edit of a path the order replaced takes the order's value, the fingerprint is stamped
 * on the new site.ts (so the client opens with no drift banner and the export doesn't refuse), and
 * the preview session goes.
 */
export function promotedDraft(
  draft: Json,
  input: { site: Site; changed: string[]; now: number },
): Json {
  const next: Json = { ...draft };
  delete next.previewSession;
  next.imported = input.site;
  const edits = { ...((draft.edits as Json | undefined) ?? {}) };
  for (const path of input.changed) {
    if (path in edits) edits[path] = getPath(input.site, path);
  }
  next.edits = edits;
  next.siteFingerprint = siteFingerprint(input.site);
  next.savedAt = input.now;
  return next;
}

/**
 * Every value in `data` that the map renames, replaced. Used for the mockup's `/img/<hash>`
 * photos, whose files live in the mockup's repo, which the promoted client won't have: Promote
 * stages each one into console/.uploads and points the client at `upload://<file>`.
 */
export function renameRefs<T>(data: T, map: Record<string, string>): T {
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return map[v] ?? v;
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') {
      const out: Json = {};
      for (const [k, val] of Object.entries(v)) out[k] = walk(val);
      return out;
    }
    return v;
  };
  return walk(data) as T;
}

/** Every `/img/<file>` ref in `data`: the mockup's localized photos. */
export function localImageRefs(data: unknown): string[] {
  const found = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === 'string') {
      if (/^\/img\/[A-Za-z0-9._-]+$/.test(v)) found.add(v);
      return;
    }
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.values(v).forEach(walk);
  };
  walk(data);
  return [...found];
}
