/**
 * PATCH /api/leads, the sales-tool fields (2026-11-14): validate what the card sends and turn it
 * into a LeadPatch plus trail lines. Pure, so the tests run it.
 *
 * - websiteUrl: normalized to an absolute public http(s) URL, or null to clear.
 * - mainTown: a town name, or null to clear. serviceTowns: the whole list, deduped.
 * - trades: the whole chip list (a vertical id or a typed trade).
 * - reviews: the whole list. A review is a real customer's words, typed by the operator.
 * - photos: the URLs to KEEP. Removal only: a photo enters the lead only through a scan.
 * - scanAllowed: the "owner allowed the scan" tick, stored as the time it was ticked.
 * - googleRating / googleReviewCount: the business's overall Google numbers, for the cold-call
 *   script (2026-11-16). A blank (null, '', or absent) is NOT a clear: it changes nothing, so no
 *   card save can overwrite a stored value with a blank. A wrong value is fixed by typing the right one.
 * - socialPages: the whole list (lib/leadSocialPages.ts). null or '' changes nothing; a row without a
 *   real link refuses the save rather than being dropped.
 */
import { REVIEW_SOURCES } from '@jdd/schema';
import { normalizeUrl } from '@/lib/website-scan';
import { isPublicHost } from '@/lib/leadScan';
import { LEAD_TRADE_VERTICALS, type LeadReview, type LeadTrade, type LeadTradeVertical, type QueuedLead } from '@/lib/leadTypes';
import type { LeadPatch } from '@/lib/leadQueue';
import { SALES_ACTIVITY, SALES_FIELD_LABEL } from '@/lib/leadSalesCopy';
import { colorPresetById } from '@/data/palette-presets';
import { parseGoogleRating, parseGoogleReviewCount } from '@/lib/cold-call-script';
import { parseSocialPages } from '@/lib/leadSocialPages';
import { ACTIVITY_TEXT, colorPresetActivity, corrected, dismissedActivity, servicesActivity, socialActivity, taskActivity } from '@/lib/leadActivity';
import { applyTaskOp, parseTaskOp } from '@/lib/leadTasks';

export interface SalesBody {
  websiteUrl?: unknown;
  mainTown?: unknown;
  serviceTowns?: unknown;
  trades?: unknown;
  reviews?: unknown;
  photos?: unknown;
  scanAllowed?: unknown;
  services?: unknown;
  scanDismissed?: unknown;
  colorPreset?: unknown;
  googleRating?: unknown;
  googleReviewCount?: unknown;
  socialPages?: unknown;
  /** The board's top contender star. */
  starred?: unknown;
  /** One change to the To do list (lib/leadTasks.ts TaskOp). */
  taskOp?: unknown;
  /** The To do tab was opened: restarts Needs attention's "not opened for" clock. A view, not a change. */
  todoOpened?: unknown;
  /** Cold email notes (2026-11-28): text, or '' / null to clear. */
  websiteObservations?: unknown;
  personalNote?: unknown;
}

/** The longest a cold email note may be. */
export const MAX_COLD_NOTE = 1000;

type Out = { ok: true; patch: LeadPatch; activity: { kind: string; text: string }[] } | { ok: false; error: string };

const MAX_TOWN = 80;
const text = (v: unknown, max: number): string | null =>
  typeof v === 'string' && v.trim() && v.trim().length <= max ? v.replace(/\s+/g, ' ').trim() : null;

/** A list of short texts, trimmed and deduped case-insensitively, or null when any item is bad. */
function list(v: unknown, maxLen: number, maxItems: number): string[] | null {
  if (!Array.isArray(v) || v.length > maxItems) return null;
  const out: string[] = [];
  for (const t of v) {
    const s = text(t, maxLen);
    if (!s) return null;
    if (!out.some((o) => o.toLowerCase() === s.toLowerCase())) out.push(s);
  }
  return out;
}

const towns = (v: unknown) => list(v, MAX_TOWN, 30);

function trades(v: unknown): LeadTrade[] | null {
  if (!Array.isArray(v) || v.length > 12) return null;
  const out: LeadTrade[] = [];
  const key = (t: LeadTrade) => (t.kind === 'vertical' ? `v:${t.id}` : `c:${t.label.toLowerCase()}`);
  for (const raw of v) {
    const r = raw as { kind?: unknown; id?: unknown; label?: unknown };
    let t: LeadTrade;
    if (r?.kind === 'vertical' && (LEAD_TRADE_VERTICALS as readonly unknown[]).includes(r.id)) {
      t = { kind: 'vertical', id: r.id as LeadTradeVertical };
    } else if (r?.kind === 'custom' && text(r.label, 40)) {
      t = { kind: 'custom', label: text(r.label, 40)! };
    } else return null;
    if (!out.some((o) => key(o) === key(t))) out.push(t);
  }
  return out;
}

const DATE = /^\d{4}-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?$/;

function reviews(v: unknown): LeadReview[] | null {
  if (!Array.isArray(v) || v.length > 50) return null;
  const out: LeadReview[] = [];
  for (const raw of v) {
    const r = raw as Record<string, unknown>;
    const id = text(r?.id, 64);
    const q = typeof r?.q === 'string' && r.q.length <= 3000 ? r.q.trim() : null;
    const a = typeof r?.a === 'string' && r.a.length <= 120 ? r.a.trim() : null;
    // 0 (or absent) is "no rating": the review shows no stars, never a default of 5.
    const stars = r?.stars === undefined || r?.stars === null ? 0 : Number(r.stars);
    if (!id || q === null || a === null || !Number.isInteger(stars) || stars < 0 || stars > 5) return null;
    if (!(REVIEW_SOURCES as readonly unknown[]).includes(r.source)) return null;
    if (typeof r.verbatim !== 'boolean') return null;
    const review: LeadReview = { id, q, a, stars, source: r.source as LeadReview['source'], verbatim: r.verbatim };
    if (r.sourceUrl !== undefined && r.sourceUrl !== '') {
      if (typeof r.sourceUrl !== 'string' || !/^https?:\/\/[^\s/]+\.[^\s]+$/i.test(r.sourceUrl.trim())) return null;
      review.sourceUrl = r.sourceUrl.trim();
    }
    if (r.date !== undefined && r.date !== '') {
      if (typeof r.date !== 'string' || !DATE.test(r.date)) return null;
      review.date = r.date;
    }
    if (r.town !== undefined && r.town !== '') {
      const town = text(r.town, MAX_TOWN);
      if (!town) return null;
      review.town = town;
    }
    if (r.service !== undefined && r.service !== '') {
      const service = text(r.service, 80);
      if (!service) return null;
      review.service = service;
    }
    out.push(review);
  }
  return out;
}

export function parseSalesFields(body: SalesBody, existing: QueuedLead, now = Date.now()): Out {
  const patch: LeadPatch = {};
  const activity: { kind: string; text: string }[] = [];
  const diff = (label: string, before: string | undefined, after: string | undefined) => {
    if ((before ?? '') !== (after ?? '')) activity.push({ kind: 'field', text: `${label} corrected: "${before ?? '—'}" → "${after ?? '—'}"` });
  };

  if (body.websiteUrl !== undefined) {
    if (body.websiteUrl === null || body.websiteUrl === '') patch.websiteUrl = null;
    else {
      if (typeof body.websiteUrl !== 'string') return { ok: false, error: 'websiteUrl must be a string or null.' };
      let url: string;
      try {
        url = normalizeUrl(body.websiteUrl);
      } catch {
        return { ok: false, error: 'websiteUrl is not a website address.' };
      }
      if (!isPublicHost(new URL(url).hostname)) return { ok: false, error: 'websiteUrl is not a public website address.' };
      patch.websiteUrl = url;
    }
    diff(SALES_FIELD_LABEL.websiteUrl, existing.websiteUrl, patch.websiteUrl ?? undefined);
  }
  if (body.mainTown !== undefined) {
    if (body.mainTown === null || body.mainTown === '') patch.mainTown = null;
    else {
      const t = text(body.mainTown, MAX_TOWN);
      if (!t) return { ok: false, error: `mainTown must be a town name of at most ${MAX_TOWN} characters, or null.` };
      patch.mainTown = t;
    }
    diff(SALES_FIELD_LABEL.mainTown, existing.mainTown, patch.mainTown ?? undefined);
  }
  if (body.serviceTowns !== undefined) {
    const t = towns(body.serviceTowns);
    if (!t) return { ok: false, error: 'serviceTowns must be a list of town names.' };
    patch.serviceTowns = t;
    if (JSON.stringify(t) !== JSON.stringify(existing.serviceTowns ?? [])) activity.push({ kind: 'field', text: SALES_ACTIVITY.townsUpdated });
  }
  if (body.trades !== undefined) {
    const t = trades(body.trades);
    if (!t) return { ok: false, error: 'trades must be a list of { kind: "vertical", id } or { kind: "custom", label }.' };
    patch.trades = t;
    if (JSON.stringify(t) !== JSON.stringify(existing.trades ?? [])) activity.push({ kind: 'field', text: SALES_ACTIVITY.tradesUpdated });
  }
  if (body.reviews !== undefined) {
    const r = reviews(body.reviews);
    if (!r) return { ok: false, error: 'reviews must be a list of reviews (id, q, a, stars 0-5 (0 = no rating), source, verbatim).' };
    patch.reviews = r;
    if (JSON.stringify(r) !== JSON.stringify(existing.reviews ?? [])) activity.push({ kind: 'review', text: SALES_ACTIVITY.reviewsUpdated });
  }
  if (body.photos !== undefined) {
    if (!Array.isArray(body.photos) || body.photos.some((u) => typeof u !== 'string')) {
      return { ok: false, error: 'photos must be the list of photo URLs to keep.' };
    }
    const keep = new Set(body.photos as string[]);
    const before = existing.photos ?? [];
    patch.photos = before.filter((p) => keep.has(p.url));
    const removed = before.length - patch.photos.length;
    if (removed > 0) activity.push({ kind: 'photo', text: SALES_ACTIVITY.photosRemoved(removed) });
  }
  if (body.services !== undefined) {
    const s = list(body.services, 80, 30);
    if (!s) return { ok: false, error: 'services must be a list of service names.' };
    // Every change is in the trail since 2026-11-18 (lib/leadActivity.ts): added, removed, edited, reordered.
    patch.services = s;
    activity.push(...servicesActivity(existing.services ?? [], s));
  }
  if (body.scanDismissed !== undefined) {
    const d = list(body.scanDismissed, 200, 200);
    if (!d || d.some((k) => !/^(fact|service|town):./.test(k))) {
      return { ok: false, error: 'scanDismissed must be a list of keys: fact:<field>, service:<name> or town:<name>.' };
    }
    patch.scanDismissed = d;
    activity.push(...dismissedActivity(existing.scanDismissed ?? [], d));
  }
  if (body.scanAllowed !== undefined) {
    if (typeof body.scanAllowed !== 'boolean') return { ok: false, error: 'scanAllowed must be true or false.' };
    const was = typeof existing.scanAllowedAt === 'number';
    if (body.scanAllowed && !was) {
      patch.scanAllowedAt = now;
      activity.push({ kind: 'scan', text: SALES_ACTIVITY.scanAllowed });
    } else if (!body.scanAllowed && was) {
      patch.scanAllowedAt = null;
      activity.push({ kind: 'scan', text: SALES_ACTIVITY.scanDisallowed });
    }
  }
  // The site preview's Colors drawer pick (2026-11-15, D4). In the trail since 2026-11-18.
  if (body.colorPreset !== undefined) {
    if (typeof body.colorPreset !== 'string' || !colorPresetById(body.colorPreset)) {
      return { ok: false, error: 'colorPreset must be a preset id.' };
    }
    patch.colorPreset = body.colorPreset;
    activity.push(...colorPresetActivity(existing.colorPreset, body.colorPreset));
  }
  // The Google numbers and the social pages: in the trail since 2026-11-18 (every card write is).
  const blank = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && !v.trim());
  if (!blank(body.googleRating)) {
    const r = parseGoogleRating(body.googleRating);
    if (r === null) return { ok: false, error: 'googleRating must be a Google rating from 1 to 5, like 4.7.' };
    patch.googleRating = r;
    const e = corrected('Google rating', existing.googleRating, r);
    if (e) activity.push(e);
  }
  if (!blank(body.googleReviewCount)) {
    const n = parseGoogleReviewCount(body.googleReviewCount);
    if (n === null) return { ok: false, error: 'googleReviewCount must be a whole number of reviews, like 132.' };
    patch.googleReviewCount = n;
    const e = corrected('Google reviews', existing.googleReviewCount, n);
    if (e) activity.push(e);
  }
  if (!blank(body.socialPages)) {
    const s = parseSocialPages(body.socialPages);
    if (!s.ok) return { ok: false, error: s.error };
    patch.socialPages = s.pages;
    activity.push(...socialActivity(existing.socialPages ?? [], s.pages));
  }
  // The board's star (2026-11-18), in the trail.
  if (body.starred !== undefined) {
    if (typeof body.starred !== 'boolean') return { ok: false, error: 'starred must be true or false.' };
    patch.starred = body.starred;
    if (body.starred !== Boolean(existing.starred)) activity.push({ kind: 'star', text: body.starred ? ACTIVITY_TEXT.starOn : ACTIVITY_TEXT.starOff });
  }
  // The To do tab (2026-11-18): one change at a time, applied to the stored list, never a list sent
  // whole, so two quick changes can't undo each other. Each one is a line in the trail.
  if (body.taskOp !== undefined) {
    const op = parseTaskOp(body.taskOp);
    if (!op) return { ok: false, error: 'taskOp must be one change to a task: add, edit, check, uncheck, star, unstar, date or delete, with a task id, up to 200 characters of text and any date as YYYY-MM-DD.' };
    const r = applyTaskOp(existing.tasks, op, now);
    if (!r.ok) return { ok: false, error: r.error };
    patch.tasks = r.tasks;
    const line = taskActivity(op.kind, r.before, r.after);
    if (line) activity.push(line);
  }
  if (body.todoOpened !== undefined) {
    if (body.todoOpened !== true) return { ok: false, error: 'todoOpened must be true.' };
    patch.todoOpenedAt = now;
  }
  // Cold email notes: the words stay out of the trail (they can name people), only that they changed.
  for (const [key, label] of [['websiteObservations', 'Website observations'], ['personalNote', 'Something personal (P.S.)']] as const) {
    const v = body[key];
    if (v === undefined) continue;
    if (v !== null && typeof v !== 'string') return { ok: false, error: `${key} must be text or null.` };
    const t = (v ?? '').replace(/\r\n?/g, '\n').trim();
    if (t.length > MAX_COLD_NOTE) return { ok: false, error: `${label} is over ${MAX_COLD_NOTE} characters.` };
    if (t === (existing[key] ?? '')) continue;
    patch[key] = t;
    activity.push({ kind: 'field', text: t ? `${label} updated` : `${label} cleared` });
  }
  return { ok: true, patch, activity };
}
