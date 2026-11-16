/**
 * The cold-call script: the sales tool's Script tab (2026-11-16).
 *
 * Source: Xander's own `cold-call-script.html` (seven sections), plus his "If they say no" draft
 * (2026-11-16, the Script wizard). Tightened and punctuated on his
 * instruction ("fix punctuation and minor wording, tighten, drop no substance"); the PR that added
 * this file shows every section old beside new. These lines are NEW copy awaiting his read: don't
 * reword one without his sign-off. No em-dashes or en-dashes (house rule);
 * test/cold-call-script.test.mjs holds that.
 *
 * Blanks are `{slot}` tokens. `fillScript` fills the ones the lead card knows and leaves the rest as
 * visible blanks, the way the source's `.blank` spans read: never a guess.
 *   - business: the lead's business name;
 *   - stars / reviews: the card's Google rating and Google review count (`googleRating`,
 *     `googleReviewCount`). These are the business's overall Google numbers, NOT the reviews typed
 *     for the site preview (`reviews`), which exist only to show on the preview site;
 *   - yourNumber: no operator or agency phone setting exists in the console, so it is always a blank.
 *     (The demo line is the demo receptionist, not a number to call Xander back on.)
 *   - day / time: filled live on the call.
 *
 * Pure and client-safe: components/leads/ScriptTab.tsx renders it.
 */

import type { QueuedLead } from './leadTypes';
import { NEW_LEAD_NAME } from './leadFacts';

export type ScriptSlot = 'business' | 'stars' | 'reviews' | 'yourNumber' | 'day' | 'time';

/** What a slot shows when the lead card has no value for it. Matches the source script's blanks. */
export const BLANK: Record<ScriptSlot, string> = {
  business: '[Business]',
  stars: '[X]',
  reviews: '[X]',
  yourNumber: '[your number]',
  day: '[day]',
  time: '[time]',
};

export type ScriptSectionId = 'openerA' | 'openerB' | 'openerC' | 'yesA' | 'yesB' | 'no' | 'tooBusy' | 'haveSite';

export interface ScriptSection {
  id: ScriptSectionId;
  title: string;
  /** What to say, with `{slot}` blanks. */
  say: string;
  /** A note to self, not read out. May hold blanks and a quoted line. */
  note?: string;
}

export const SCRIPT_SECTIONS: ScriptSection[] = [
  {
    id: 'openerA',
    title: 'Opener A: they have a website, but they’re buried',
    say:
      'Hi, is this {business}? … Hey, my name’s Xander. I own a local web design agency. We’re looking at local ' +
      'service businesses like yours, and you came up on Google Maps, which is a good sign. You’ve got {stars} stars ' +
      'with {reviews} reviews. That’s solid. You’re just a little further down the list. We build smart websites, ' +
      'replace your voicemail with an AI receptionist, and collect the leads from your website and your phone calls in ' +
      'one custom portal. All of it is one low monthly price, plus a one-time fee for the website license. Is that ' +
      'something you’d be interested in?',
  },
  {
    id: 'openerB',
    title: 'Opener B: no website',
    say:
      'Hi, is this {business}? … Hey, my name’s Xander. I own a local web design agency. We’re looking at local ' +
      'service businesses like yours, and you came up on Google Maps, which is a good sign. You’ve got {stars} stars ' +
      'with {reviews} reviews. That’s solid. We also noticed you don’t have a website. Is that true? We’ve ' +
      'already built you a smart website. We can also replace your voicemail with an AI receptionist and collect the ' +
      'leads from your website and your phone calls in one custom portal. All of it is one low monthly price, plus a ' +
      'one-time fee for the website license. Is that something you’d be interested in?',
  },
  {
    id: 'openerC',
    title: 'Opener C: voicemail',
    say:
      'Hi {business}, my name’s Xander. I own a local web design agency. I just reached your voicemail. If I’d been ' +
      'a customer calling about a job, that would’ve been a missed lead, and that’s the problem we solve. We’re ' +
      'looking at local service businesses like yours, and you came up on Google Maps, which is a good sign. You’ve ' +
      'got {stars} stars with {reviews} reviews. That’s solid. We build smart websites, replace your voicemail with ' +
      'an AI receptionist, and collect the leads from your website and your phone calls in one custom portal. All of it ' +
      'is one low monthly price, plus a one-time fee for the website license. Is that something you’d be interested ' +
      'in? Give me a call back at {yourNumber}.',
  },
  {
    id: 'yesA',
    title: 'If they say yes: Opener A',
    say:
      'Great. We’ve actually already built you a website, if you’d like to take a look. The easiest way is a quick ' +
      'Zoom. Later today, or tomorrow morning?',
    note: 'They’ve already heard the price. Don’t say it again.',
  },
  {
    id: 'yesB',
    title: 'If they say yes: Opener B',
    say:
      'Sounds good. The best next step is a quick Zoom call whenever you’re next free, and I can answer the rest of ' +
      'your questions there. In the meantime, is it okay if I send over some information about our services?',
    note: 'They’ve already heard that the site is built, and they’ve already heard the price. Pin down a day before you hang up.',
  },
  {
    // NEW 2026-11-16, from Xander's draft for the Script wizard, tightened. Awaiting his read.
    id: 'no',
    title: 'If they say no',
    say:
      'Okay, no problem. Just so you know, the website’s already built, and you’re not being charged for ' +
      'anything. If you have some time in the next week or so, I’d love to sit down with you on a Zoom call and ' +
      'show you what I have.',
  },
  {
    id: 'tooBusy',
    title: 'Too busy',
    say:
      'No problem, I don’t want to waste your time. How about we schedule a follow-up for another day? We can jump on ' +
      'a Zoom call and I’ll show you what I have, free of charge, no commitment, and you can tell me what you think ' +
      'then. I can send over some information in the meantime. What’s better, tomorrow morning or later in the week?',
    note:
      'Lock in the time, then send the info: “I’ll text you the Zoom link for {day} at {time}, and I’ll send ' +
      'the information over with it. Does that work?”',
  },
  {
    id: 'haveSite',
    title: 'Already have a website, or someone handling it',
    say:
      'That’s fine. If you want to stay with whoever’s handling your website now, no hard feelings. We offer ' +
      'something a little different from what you have now, and a more premium website design. We bring all of your ' +
      'content over and rebuild your site on our infrastructure. If you have ten minutes, we could get on Zoom. It’s ' +
      'free, with no commitment. Tomorrow morning, or is the afternoon better?',
    note: 'Don’t name whoever’s on the site. If they say yes, repeat the time and get off the phone.',
  },
];

/** The tab's own words. NEW UI strings (2026-11-16), listed in the PR for Xander's read. */
export const SCRIPT_UI = {
  say: 'Say',
  note: 'Note',
  fromCard: 'From the lead card',
  blank: 'Fill in on the call',
} as const;

export type ScriptPart =
  | { kind: 'text'; text: string }
  | { kind: 'filled'; slot: ScriptSlot; text: string }
  | { kind: 'blank'; slot: ScriptSlot; text: string };

export type ScriptValues = Partial<Record<ScriptSlot, string | null>>;

const SLOT = /\{(business|stars|reviews|yourNumber|day|time)\}/g;

/** Splits a line at its blanks: a slot with a value is filled, one without stays a visible blank. */
export function fillScript(line: string, values: ScriptValues): ScriptPart[] {
  const out: ScriptPart[] = [];
  let at = 0;
  for (const m of line.matchAll(SLOT)) {
    if (m.index! > at) out.push({ kind: 'text', text: line.slice(at, m.index) });
    const slot = m[1] as ScriptSlot;
    const v = values[slot]?.trim();
    out.push(v ? { kind: 'filled', slot, text: v } : { kind: 'blank', slot, text: BLANK[slot] });
    at = m.index! + m[0].length;
  }
  if (at < line.length) out.push({ kind: 'text', text: line.slice(at) });
  return out;
}

/** The line as plain text, for the tests and for reading it back. */
export const scriptText = (parts: ScriptPart[]) => parts.map((p) => p.text).join('');

/** "4.7", and "5" rather than "5.0": it is read aloud. */
export function formatRating(r: number | undefined | null): string | null {
  if (typeof r !== 'number' || !isGoogleRating(r)) return null;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

/** "1,204". */
export function formatReviewCount(n: number | undefined | null): string | null {
  if (typeof n !== 'number' || !isGoogleReviewCount(n)) return null;
  return n.toLocaleString('en-US');
}

/** What the lead card knows, by slot. Only the card's own values: nothing is guessed or defaulted. */
export function scriptValues(lead: Pick<QueuedLead, 'businessName' | 'googleRating' | 'googleReviewCount'>): ScriptValues {
  const name = lead.businessName?.trim();
  return {
    // A hand-made card's placeholder name is not the business's name: it stays a blank.
    business: name && name.toLowerCase() !== NEW_LEAD_NAME.toLowerCase() ? name : null,
    stars: formatRating(lead.googleRating),
    reviews: formatReviewCount(lead.googleReviewCount),
    yourNumber: null,
    day: null,
    time: null,
  };
}

// ── The Script wizard (2026-11-16) ─────────────────────────────────────────────────────────────
// Step 1 shows one opener, picked from the card, with A / B / C always there to switch. Under A or
// B, four answers each open their script (step 2). Voicemail (C) has no answer: it ends at step 1.

export type OpenerId = 'openerA' | 'openerB' | 'openerC';
export const OPENERS: OpenerId[] = ['openerA', 'openerB', 'openerC'];

export type ResponseId = 'yes' | 'no' | 'tooBusy' | 'haveSite';

/** NEW UI strings (2026-11-16): the wizard's buttons and labels. */
export const WIZARD_UI = {
  openerLabel: { openerA: 'A: Website', openerB: 'B: No website', openerC: 'C: Voicemail' } satisfies Record<OpenerId, string>,
  switcher: 'Opener',
  pickedA: 'Picked from the lead card: it has a website.',
  pickedB: 'Picked from the lead card: no website on it.',
  theyAnswer: 'They say',
  response: { yes: 'Yes', no: 'No', tooBusy: 'Too busy', haveSite: 'Already have a website' } satisfies Record<ResponseId, string>,
  back: 'Back',
  startOver: 'Start over',
} as const;

export const RESPONSES: ResponseId[] = ['yes', 'no', 'tooBusy', 'haveSite'];

/** The opener the card points to: a website on the card is Opener A, anything else Opener B. */
export function defaultOpener(lead: Pick<QueuedLead, 'websiteUrl'>): 'openerA' | 'openerB' {
  return lead.websiteUrl?.trim() ? 'openerA' : 'openerB';
}

/** Whether an opener has an answer step. Voicemail ends where it is. */
export const hasResponses = (opener: OpenerId) => opener !== 'openerC';

/** The script an answer opens. Yes depends on the opener; the other three don't. */
export function responseSection(opener: 'openerA' | 'openerB', response: ResponseId): ScriptSectionId {
  if (response === 'yes') return opener === 'openerA' ? 'yesA' : 'yesB';
  return response;
}

export const scriptSection = (id: ScriptSectionId): ScriptSection => SCRIPT_SECTIONS.find((s) => s.id === id) as ScriptSection;

// ── The card's two Google fields ────────────────────────────────────────────────────────────────
// Shared by the card's fields (what they accept) and PATCH /api/leads (what it stores).

/** A Google rating: 1 to 5, at most one decimal place (Google shows 4.7, never 4.75). */
export function isGoogleRating(r: number): boolean {
  return Number.isFinite(r) && r >= 1 && r <= 5 && Math.abs(r * 10 - Math.round(r * 10)) < 1e-9;
}

/** A Google review count: a whole number, 0 or more. */
export function isGoogleReviewCount(n: number): boolean {
  return Number.isInteger(n) && n >= 0 && n <= 10_000_000;
}

/** "4.7" or 4.7 → 4.7. Anything else, a blank included, is null. */
export function parseGoogleRating(v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v.trim()) : NaN;
  return isGoogleRating(n) ? Math.round(n * 10) / 10 : null;
}

/** "1,204", "1204" or 1204 → 1204. Anything else, a blank included, is null. */
export function parseGoogleReviewCount(v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\s*\d{1,3}(,?\d{3})*\s*$/.test(v) ? Number(v.replace(/[,\s]/g, '')) : NaN;
  return isGoogleReviewCount(n) ? n : null;
}

/**
 * patchLead's write of the two numbers. Only a valid number replaces the stored value: a patch
 * without one (any other card save), or with a blank or junk in it, leaves the stored value alone.
 */
export function applyGoogleNumbers(
  next: Pick<QueuedLead, 'googleRating' | 'googleReviewCount'>,
  patch: { googleRating?: unknown; googleReviewCount?: unknown },
): void {
  if (typeof patch.googleRating === 'number' && isGoogleRating(patch.googleRating)) next.googleRating = patch.googleRating;
  if (typeof patch.googleReviewCount === 'number' && isGoogleReviewCount(patch.googleReviewCount)) {
    next.googleReviewCount = patch.googleReviewCount;
  }
}

/** The card's labels for the two fields. NEW UI strings (2026-11-16). */
export const GOOGLE_FIELD_LABEL = {
  googleRating: 'Google rating',
  googleReviewCount: 'Google reviews',
  addRating: 'Add Google rating',
  addReviewCount: 'Add Google reviews',
} as const;
