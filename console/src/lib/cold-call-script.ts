/**
 * The cold-call script: the sales tool's Script tab.
 *
 * 2026-11-17: Xander's four-phase flow (Introduction, Breaking the ice, Opening the sale, Booking)
 * plus Voicemail, from his draft, tightened with no substance dropped, pitching the outcome
 * (getting noticed, more business, not missing customers) rather than the product. It replaced the
 * Opener A / B / C script and its two "If they say yes" scripts; the PR shows old beside new. These
 * lines are NEW copy awaiting his read: don't reword one without his sign-off. No em-dashes or
 * en-dashes (house rule); test/cold-call-script.test.mjs holds that.
 *
 * Blanks are `{slot}` tokens. `fillScript` fills the ones the lead card knows and leaves the rest as
 * visible blanks: never a guess.
 *   - business: the lead's business name;
 *   - town: the card's main town (leadFacts: typed, else scanned and not dismissed), spoken
 *     without its state;
 *   - post: their most recent social post, filled live on the call;
 *   - stars / reviews: the card's Google rating and review count. VOICEMAIL ONLY (Xander,
 *     2026-11-17). These are the business's overall Google numbers, NOT the reviews typed for the
 *     site preview, which exist only to show on the preview site;
 *   - day / time: filled live on the call.
 * The voicemail's call-back number is CALLBACK_NUMBER, Xander's own, given 2026-11-17.
 *
 * Pure and client-safe: components/leads/ScriptTab.tsx renders it.
 */

import type { QueuedLead } from './leadTypes';
import { NEW_LEAD_NAME, leadFacts } from './leadFacts';

export type ScriptSlot = 'business' | 'town' | 'post' | 'stars' | 'reviews' | 'day' | 'time';

/** What a slot shows when the lead card has no value for it: a visible blank, never a guess. */
export const BLANK: Record<ScriptSlot, string> = {
  business: '[Business]',
  town: '[town]',
  post: '[their latest post]',
  stars: '[X]',
  reviews: '[X]',
  day: '[day]',
  time: '[time]',
};

/** Xander's call-back number, for the voicemail (his instruction, 2026-11-17). */
export const CALLBACK_NUMBER = '407-984-7493';

// ── The four-phase flow (Xander, 2026-11-17) ───────────────────────────────────────────────────
// 1 Introduction → 2 Breaking the ice → 3 Opening the sale → 4 Booking. Each step has its script
// and, under it, the answers that lead on. A "no" to the opening is an objection with its own
// script. Voicemail is reachable from the top at any time. Pitch the outcome, not the product.

export type PhaseId = 'intro' | 'icebreaker' | 'opening' | 'booking';
export const PHASES: { id: PhaseId; n: number; label: string }[] = [
  { id: 'intro', n: 1, label: 'Introduction' },
  { id: 'icebreaker', n: 2, label: 'Breaking the ice' },
  { id: 'opening', n: 3, label: 'Opening the sale' },
  { id: 'booking', n: 4, label: 'Booking' },
];

export type StepId = 'intro' | 'introNo' | 'icebreaker' | 'opening' | 'objNo' | 'objBusy' | 'objHaveSite' | 'booking' | 'voicemail';

/**
 * One line of a step:
 * - say: read it out;
 * - ask: a question to work in, in his own words;
 * - cue: when to say the next line (not read out);
 * - talk: a talking point to cover in his own words, with `bullets` to draw on (not read out).
 * `only: 'website'` keeps a line to leads whose card has a website; nothing stands in for it otherwise.
 */
export interface ScriptLine {
  kind: 'say' | 'ask' | 'cue' | 'talk';
  text: string;
  only?: 'website';
  /** Points to draw on, under a talking point. */
  bullets?: string[];
}

/**
 * What goes into every site JDD builds that makes it fast and easy for search engines to read: the
 * Terms of Service v6.0 "search-ready build" clause and plan summary (agency app/lib/legal), plus
 * the console's image pipeline (CoverImage: the main photo first, the rest as you scroll). Built in
 * from the start; NOT ongoing SEO, which the Terms exclude. Every item must stay true of the build.
 */
export const SITE_BUILD_POINTS: string[] = [
  'Pages are built ahead of time, so they load fast.',
  'Images are sized for each screen, in modern formats, with text descriptions.',
  'The main photo loads first, and the rest load as you scroll.',
  'Fonts are served with the site, not pulled from somewhere else.',
  'The design works on phones.',
  'Every page has its own title, description and main address for search engines.',
  'A sitemap, and a robots file that lets search engines in.',
  'Structured data that tells search engines about the business, its services and how the pages fit together.',
  'Link previews when the site is shared.',
  'A short summary for AI search tools.',
  'Secure HTTPS on every page.',
];

/**
 * Why an online presence matters, each with its source: verified against the source pages on
 * 2026-11-17 (the PR lists each URL and quote). Never add a figure without a source page behind it.
 */
export const PRESENCE_FACTS: string[] = [
  // brightlocal.com/research/local-consumer-review-survey (LCRS 2026, published 2026-02-11).
  '97% of consumers read reviews for local businesses (BrightLocal, 2026).',
  'After reading positive reviews, 54% of consumers go on to check the business’s website (BrightLocal, 2026).',
  '45% of consumers now use ChatGPT or other AI tools for local recommendations, up from 6% a year earlier (BrightLocal, 2026).',
  // thinkwithgoogle.com mobile-search-trends-consumers-to-stores.pdf (US smartphone users, 2016).
  '76% of people who search on their phone for something nearby visit a business within a day (Google, 2016).',
  // ecommons.cornell.edu, Anderson, "The Impact of Social Media on Lodging Performance" (hotels only).
  'In hotels, a review score one point higher let a hotel charge 11.2% more and keep the same occupancy (Cornell, 2012).',
  // Luca, HBS Working Paper 12-016: revenue, not price; independent Seattle restaurants.
  'For independent restaurants, one more star on Yelp meant 5 to 9% more revenue (Harvard Business School, 2011).',
  // invoca.com Lead Conversion Benchmarks 2026 and its 2026-08-19 blog (Invoca's own customers; it sells call tracking).
  'Across 70 million business calls, only 56% reached a live person, and 52% in home services (Invoca, 2026).',
];

export type AnswerId = 'yes' | 'no' | 'next' | 'tooBusy' | 'haveSite';

export interface ScriptStep {
  id: StepId;
  /** The phase it belongs to; voicemail stands apart. */
  phase: PhaseId | null;
  title: string;
  lines: ScriptLine[];
  /** A note to self, not read out. May hold blanks and a quoted line. */
  note?: string;
  /** The "They say" row: each answer and the step it opens. Empty: the flow ends here. */
  answers: { id: AnswerId; to: StepId }[];
  /** Show the card's social pages as links (phase 3). */
  showSocial?: boolean;
  /** Show the card's website and the lead's Notes, read-only, when the card has a website (phase 3). */
  showWebsiteNotes?: boolean;
}

export const STEPS: ScriptStep[] = [
  {
    id: 'intro',
    phase: 'intro',
    title: 'Introduction',
    lines: [
      { kind: 'cue', text: 'If they don’t say who they are when they answer:' },
      { kind: 'say', text: 'Hi, is this {business}?' },
      {
        kind: 'say',
        text: 'My name’s Xander, and I own a local web design agency. Do you have a moment? I have a few questions about your business.',
      },
    ],
    answers: [{ id: 'yes', to: 'icebreaker' }, { id: 'no', to: 'introNo' }],
  },
  {
    id: 'introNo',
    phase: 'intro',
    title: 'Introduction: not a good time',
    lines: [
      {
        kind: 'say',
        text: 'Is there a better time for me to call back, or can I send you an email with my questions and some information?',
      },
    ],
    answers: [],
  },
  {
    id: 'icebreaker',
    phase: 'icebreaker',
    title: 'Breaking the ice',
    lines: [
      { kind: 'say', text: 'I see you’re based in {town}.' },
      { kind: 'ask', text: 'How long have you been in business?' },
      { kind: 'ask', text: 'How many employees do you have?' },
      { kind: 'ask', text: 'What exactly do you do?' },
    ],
    answers: [{ id: 'next', to: 'opening' }],
  },
  {
    id: 'opening',
    phase: 'opening',
    title: 'Opening the sale',
    lines: [
      { kind: 'say', text: 'I saw your most recent post, about {post}.' },
      { kind: 'say', text: 'I also took a look at your website.', only: 'website' },
      // Xander, 2026-11-17: ask before pitching, in place of "I'd like to share some ideas with you."
      {
        kind: 'say',
        text: 'Now that you’ve told me a bit about yourself and what you do, is it okay if I tell you a bit about what I do?',
      },
      // Xander, 2026-11-17: no product pitch here. His own story, what makes a site work, why it
      // matters, then who he works with.
      {
        kind: 'talk',
        text:
          'Talk about your website work: building the website for your stepfather’s industrial air compressor business, ' +
          'and how it taught you how much a business’s online presence matters.',
      },
      {
        kind: 'talk',
        text: 'What makes a website fast and easy for search engines to read (built in from the start, not ongoing SEO):',
        bullets: SITE_BUILD_POINTS,
      },
      {
        kind: 'talk',
        text: 'Why an online presence matters, and why it lets a business charge more:',
        bullets: PRESENCE_FACTS,
      },
      {
        kind: 'say',
        text:
          'I’m looking to work with small businesses that have no online presence, or only some of one: they either have a ' +
          'website that isn’t ranking or performing well, or no website at all. And they sometimes miss calls while ' +
          'they’re on the job, and find it hard to win those leads back on their own.',
      },
      // Kept so the Yes / No answers below have a question to answer; Xander can cut it.
      { kind: 'say', text: 'Does that sound like something you’d be interested in?' },
    ],
    showSocial: true,
    showWebsiteNotes: true,
    answers: [
      { id: 'yes', to: 'booking' },
      { id: 'no', to: 'objNo' },
      { id: 'tooBusy', to: 'objBusy' },
      { id: 'haveSite', to: 'objHaveSite' },
    ],
  },
  {
    id: 'objNo',
    phase: 'opening',
    title: 'If they say no',
    lines: [
      {
        kind: 'say',
        text:
          'Okay, no problem. Just so you know, I’ve already put together some ideas for getting you noticed, the ' +
          'website’s already built, and you’re not being charged for anything. If you have some time in the next ' +
          'week or so, I’d love to sit down with you on a Zoom call and show you what I have.',
      },
    ],
    answers: [],
  },
  {
    id: 'objBusy',
    phase: 'opening',
    title: 'Too busy',
    lines: [
      {
        kind: 'say',
        text:
          'No problem, I don’t want to waste your time. How about we schedule a follow-up for another day? We can jump ' +
          'on a Zoom call and I’ll show you how you could get noticed and bring in more business, free of charge, no ' +
          'commitment, and you can tell me what you think then. I can send over some information in the meantime. ' +
          'What’s better, tomorrow morning or later in the week?',
      },
    ],
    note:
      'Lock in the time, then send the info: “I’ll text you the Zoom link for {day} at {time}, and I’ll send ' +
      'the information over with it. Does that work?”',
    answers: [],
  },
  {
    id: 'objHaveSite',
    phase: 'opening',
    title: 'Already have a website, or someone handling it',
    lines: [
      {
        kind: 'say',
        text:
          'That’s fine. If you want to stay with whoever’s handling your website now, no hard feelings. What we do is ' +
          'a little different: it’s built to get you noticed and bring in more business, with a more premium design. ' +
          'We bring all of your content over and rebuild your site on our infrastructure. If you have ten minutes, we ' +
          'could get on Zoom. It’s free, with no commitment. Tomorrow morning, or is the afternoon better?',
      },
    ],
    note: 'Don’t name whoever’s on the site. If they say yes, repeat the time and get off the phone.',
    answers: [],
  },
  {
    id: 'booking',
    phase: 'booking',
    title: 'Booking',
    lines: [
      {
        kind: 'say',
        text:
          'Sounds great. What I’d like to do is send you a short video by email explaining what we do and what we’ll ' +
          'do for you, and then set up a Zoom or Google Meet so we can sit down, talk it through, and I can answer all ' +
          'your questions. How does that sound?',
      },
    ],
    answers: [],
  },
  {
    id: 'voicemail',
    phase: null,
    title: 'Voicemail',
    lines: [
      {
        kind: 'say',
        text:
          'Hi {business}, my name’s Xander. I own a local web design agency. I just reached your voicemail. If I’d ' +
          'been a customer calling about a job, that would’ve been a missed customer, and that’s the kind of thing ' +
          'I help with. I work with local businesses like yours so they get noticed, get more business and stop missing ' +
          'customers. You came up on Google Maps, which is a good sign: you’ve got {stars} stars with {reviews} ' +
          'reviews. That’s solid. I’d like to share some ideas with you. Is that something you’d be interested in? ' +
          `Give me a call back at ${CALLBACK_NUMBER}.`,
      },
    ],
    answers: [],
  },
];

export const step = (id: StepId): ScriptStep => STEPS.find((s) => s.id === id) as ScriptStep;

/** The tab's own words. NEW UI strings (2026-11-17), listed in the PR for Xander's read. */
export const SCRIPT_UI = {
  say: 'Say',
  ask: 'Ask',
  talk: 'Talk about',
  note: 'Note',
  fromCard: 'From the lead card',
  blank: 'Fill in on the call',
  theyAnswer: 'They say',
  phases: 'Phases',
  answer: {
    yes: 'Yes',
    no: 'No',
    next: 'Next: open the sale',
    tooBusy: 'Too busy',
    haveSite: 'Already have a website',
  } satisfies Record<AnswerId, string>,
  voicemail: 'Voicemail',
  objections: 'More answers in Objections',
  back: 'Back',
  startOver: 'Start over',
  ends: 'The script ends here.',
  socialPages: 'Their social pages',
  website: 'Their website',
  websiteNotes: 'Your notes',
  noNotes: 'No notes on this lead yet.',
} as const;

export type ScriptPart =
  | { kind: 'text'; text: string }
  | { kind: 'filled'; slot: ScriptSlot; text: string }
  | { kind: 'blank'; slot: ScriptSlot; text: string };

export type ScriptValues = Partial<Record<ScriptSlot, string | null>>;

const SLOT = /\{(business|town|post|stars|reviews|day|time)\}/g;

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

/** "Kissimmee, FL" is read aloud as "Kissimmee". */
const spokenTown = (t: string) => t.replace(/,\s*[A-Z]{2}$/, '').trim();

/** What the lead card knows, by slot. Only the card's own values: nothing is guessed or defaulted. */
export function scriptValues(lead: QueuedLead): ScriptValues {
  const name = lead.businessName?.trim();
  const town = leadFacts(lead).facts.mainTown?.value;
  return {
    // A hand-made card's placeholder name is not the business's name: it stays a blank.
    business: name && name.toLowerCase() !== NEW_LEAD_NAME.toLowerCase() ? name : null,
    town: town ? spokenTown(town) : null,
    post: null,
    stars: formatRating(lead.googleRating),
    reviews: formatReviewCount(lead.googleReviewCount),
    day: null,
    time: null,
  };
}

/** The card has a website: the opening's website line and the Notes panel show. */
export const hasWebsite = (lead: Pick<QueuedLead, 'websiteUrl'>) => Boolean(lead.websiteUrl?.trim());

/** A step's lines for this lead: the website line only when the card has a website. */
export const linesFor = (s: ScriptStep, lead: Pick<QueuedLead, 'websiteUrl'>) =>
  s.lines.filter((l) => l.only !== 'website' || hasWebsite(lead));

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
