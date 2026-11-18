/**
 * The lead card's social pages (Xander, 2026-11-16): the business's Facebook, Instagram, Yelp and
 * other pages, typed on the Business tab, one row per page.
 *
 * Pure and client-safe: the Business tab (what a row accepts) and PATCH /api/leads (what it stores)
 * both use it. The labels are NEW UI strings awaiting Xander's read.
 *
 * Saves never blank stored pages:
 *   - PATCH takes the whole list, built from the stored list plus the one change (the card's way for
 *     towns and services). A save that doesn't name `socialPages` leaves them alone.
 *   - null or '' is "no change", never "clear".
 *   - a row with a blank or bad URL refuses the whole save (400): it is never dropped, which would
 *     quietly shrink the stored list. A row being typed stays on the card until its URL is a URL.
 *   - removing a row is the one way a page leaves, and it is a click on that row's X.
 */

import type { LeadSocialPage, QueuedLead } from './leadTypes';

export const SOCIAL_PLATFORMS = [
  'facebook', 'instagram', 'linkedin', 'yelp', 'google', 'nextdoor', 'youtube', 'tiktok', 'x', 'other',
] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];

/** NEW UI strings (2026-11-16). */
export const SOCIAL_PLATFORM_LABEL: Record<SocialPlatform, string> = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  linkedin: 'LinkedIn',
  yelp: 'Yelp',
  google: 'Google Business Profile',
  nextdoor: 'Nextdoor',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  x: 'X (Twitter)',
  other: 'Other',
};

/** NEW UI strings (2026-11-16). */
export const SOCIAL_UI = {
  heading: 'Social pages',
  add: '+ Add a social page',
  platform: 'Platform',
  url: 'Page link',
  remove: 'Remove this page',
  badUrl: 'That isn’t a link yet.',
  // Reordering (2026-11-18). NEW UI strings, listed in the PR.
  move: (platform: string) => `Move ${platform}`,
  moveHint: 'Drag to reorder, or press the up and down arrow keys',
} as const;

/** The list with the page at `from` moved to `to`, the others keeping their order. */
export function movedPages<T>(pages: T[], from: number, to: number): T[] {
  if (from < 0 || from >= pages.length || to < 0 || to >= pages.length || from === to) return pages;
  const next = [...pages];
  const [p] = next.splice(from, 1);
  next.splice(to, 0, p);
  return next;
}

export const MAX_SOCIAL_PAGES = 20;
const MAX_URL = 500;

/**
 * A light check that it is a link: http(s), or a bare address that becomes one, with a dot in the
 * host. Returns the link as stored (absolute), or null.
 */
export function normalizeSocialUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const t = raw.trim();
  if (!t || t.length > MAX_URL || /\s/.test(t)) return null;
  if (/^[a-z][a-z\d+.-]*:/i.test(t) && !/^https?:\/\//i.test(t)) return null; // mailto:, javascript:, …
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
  } catch {
    return null;
  }
  const host = u.hostname;
  if (!host.includes('.') || host.startsWith('.') || host.endsWith('.')) return null;
  return u.toString();
}

const isPlatform = (v: unknown): v is SocialPlatform => (SOCIAL_PLATFORMS as readonly unknown[]).includes(v);

/** The whole list as PATCH stores it, or an error. Duplicate links (case-insensitive) keep the first. */
export function parseSocialPages(v: unknown): { ok: true; pages: LeadSocialPage[] } | { ok: false; error: string } {
  if (!Array.isArray(v) || v.length > MAX_SOCIAL_PAGES) {
    return { ok: false, error: `socialPages must be a list of at most ${MAX_SOCIAL_PAGES} pages.` };
  }
  const pages: LeadSocialPage[] = [];
  for (const raw of v) {
    const r = raw as { platform?: unknown; url?: unknown };
    if (!isPlatform(r?.platform)) return { ok: false, error: `socialPages: platform must be one of ${SOCIAL_PLATFORMS.join(', ')}.` };
    const url = normalizeSocialUrl(r.url);
    if (!url) return { ok: false, error: 'socialPages: every page needs a link, like https://facebook.com/yourbusiness.' };
    if (!pages.some((p) => p.url.toLowerCase() === url.toLowerCase())) pages.push({ platform: r.platform, url });
  }
  return { ok: true, pages };
}

/**
 * patchLead's write. Only a list replaces the stored pages: a patch without one (any other save) or
 * with a blank in its place leaves them alone.
 */
export function applySocialPages(next: Pick<QueuedLead, 'socialPages'>, patch: { socialPages?: unknown }): void {
  if (Array.isArray(patch.socialPages)) next.socialPages = patch.socialPages as LeadSocialPage[];
}
