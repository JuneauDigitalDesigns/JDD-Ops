// The marks the platforms publish themselves (Xander, 2026-11-17), drawn exactly as published:
// Google's full-colour G, beside a link to a Business Profile only, and LinkedIn's "in" bug. Both
// come from lib/officialMarkData.ts, generated from the files Xander vendored in
// console/vendor/brand-official/ (console/scripts/vendor-official-marks.mjs). A brand with no file
// there yet gets null from officialMarkFor, and the footer keeps its plain symbol.
//
// Google's rules (partnermarketinghub.withgoogle.com, "How to show Google's brand", read
// 2026-11-17): always the full-colour G, never recoloured or otherwise changed, on a white or black
// background, with clear space equal to the G's width on every side. So a Google link is a white
// pill (Xander chose this for the dark footers, 2026-11-17, and it is white on a light footer too)
// whose padding and gap are the G's own width. Hover underlines the name; nothing changes the G.
//
// LinkedIn's rules (brand.linkedin.com/in-logo, read 2026-11-18): only the blue, black or white
// bug, never recoloured; "blue on a solid white background", or a solid light one. Nothing allows
// the blue bug on a dark background, and Xander supplied the blue bug only (2026-11-18). So on a
// dark footer it sits on the same white pill as the G, with clear space its own width (LinkedIn
// states none for the bug; this is the G's rule). A white bug, if one is ever vendored, sits on the
// dark footer as it is.
//
// A mark is an <img> of the platform's file, so no CSS colour, filter or opacity reaches it.
// Decorative: the link names the platform.
//
// BYTE-IDENTICAL in console/src/lib and template/src/lib (console/test/official-brand-marks.test.mjs).
import type { CSSProperties } from 'react';
import { OFFICIAL_MARK_DATA, type OfficialImage, type OfficialMarkData } from '@/lib/officialMarkData';

export type OfficialMarkId = 'google' | 'linkedin';
/** What the mark sits on: the dark trade footers, a light one, or a footer whose skin decides. */
export type MarkSurface = 'dark' | 'light' | 'any';

/** The G's height in a footer, in CSS pixels. Google states no minimum size. */
export const GOOGLE_G_PX = 13;
/** The "in" bug's height in a footer, in CSS pixels. */
export const LINKEDIN_BUG_PX = 15;

const GOOGLE_HOST = /(^|\.)(google\.[a-z.]+|goo\.gl|g\.page)$/i;
const LINKEDIN_HOST = /(^|\.)linkedin\.com$/i;

const hostOf = (url?: string) => {
  try {
    return new URL(url ?? '').hostname;
  } catch {
    return '';
  }
};

/** The official mark for a profile link, or null when it has none (or its file isn't vendored).
 *  The G only for a link that is a Google Business Profile: kind "google" on a Google address. */
export function officialMarkFor(link: { kind?: string; url?: string }, data: OfficialMarkData = OFFICIAL_MARK_DATA): OfficialMarkId | null {
  const kind = (link.kind ?? '').toLowerCase();
  const host = hostOf(link.url);
  if (kind === 'google') return data.google && GOOGLE_HOST.test(host) ? 'google' : null;
  if (data.linkedin && LINKEDIN_HOST.test(host)) return 'linkedin';
  return null;
}

function imageFor(id: OfficialMarkId, surface: MarkSurface, data: OfficialMarkData): OfficialImage | null {
  if (id === 'google') return data.google ?? null;
  const li = data.linkedin;
  if (!li) return null;
  return surface === 'dark' ? li.white ?? li.blue : li.blue;
}

const widthAt = (img: OfficialImage, height: number) => Math.round((img.width * height) / img.height);

/** One official mark, its own file at its own proportions. */
export function OfficialMark({ id, surface = 'any', size, data = OFFICIAL_MARK_DATA }: { id: OfficialMarkId; surface?: MarkSurface; size?: number; data?: OfficialMarkData }) {
  const img = imageFor(id, surface, data);
  if (!img) return null;
  const height = size ?? (id === 'google' ? GOOGLE_G_PX : LINKEDIN_BUG_PX);
  return (
    <img
      src={img.src}
      width={widthAt(img, height)}
      height={height}
      alt=""
      aria-hidden="true"
      loading="lazy"
      decoding="async"
      draggable={false}
      className="block shrink-0 select-none"
    />
  );
}

/** The white pill a Google link sits in: the footer adds its own corner shape. */
export const GOOGLE_PILL_CLASS = 'flex items-center bg-white text-[13px] font-semibold leading-none text-inkPanel underline-offset-2 hover:underline';

/** On a dark footer, does this mark go on the white pill? The G always; LinkedIn unless there is a white bug. */
export function onPill(id: OfficialMarkId, data: OfficialMarkData = OFFICIAL_MARK_DATA): boolean {
  return id === 'google' ? !!data.google : !!data.linkedin && !data.linkedin.white;
}

/** Clear space inside the pill: the mark's own width at the size it is drawn, on every side and before the name. */
export function markClearSpace(id: OfficialMarkId, data: OfficialMarkData = OFFICIAL_MARK_DATA): CSSProperties | undefined {
  const img = id === 'google' ? data.google : data.linkedin?.blue;
  if (!img) return undefined;
  const w = widthAt(img, id === 'google' ? GOOGLE_G_PX : LINKEDIN_BUG_PX);
  return { padding: `${w}px`, gap: `${w}px` };
}

export function googleClearSpace(data: OfficialMarkData = OFFICIAL_MARK_DATA): CSSProperties | undefined {
  return markClearSpace('google', data);
}
