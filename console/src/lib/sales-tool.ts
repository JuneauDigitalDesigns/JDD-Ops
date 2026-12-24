/**
 * The sales tool's words: what the system does, what each plan includes, and the objections a
 * prospect raises with the answer that meets each one.
 *
 * Replaced the branching call script (sales-script.ts) on 2026-11-10. Xander wanted a reference
 * he can glance at mid-call, not a wizard that walks him through one. Pure data + small helpers,
 * client-safe, same split as before: components/leads/SalesTool.tsx owns behaviour, this file owns
 * words.
 *
 * EVERY LINE HERE WAS APPROVED WORD FOR WORD by Xander on 2026-11-10 (the "Sales tool mockup"
 * artifact, copy lines 1 to 108), and the website-plan lines on 2026-11-24 (copy batch rows D2 to D6
 * and E7). Don't reword, add or drop a line without a fresh approval. No
 * em-dashes or en-dashes in any of it (house rule for copy); test/sales-tool.test.mjs holds that.
 *
 * Facts come from the agency site and the contract, never from memory:
 *   - prices, setup fees, minutes, overage: Schedule A,
 *     juneau-digital-designs/app/lib/legal/schedules.ts (the 2026-10-12 reprice);
 *   - feature lines: that repo's pricing page (pricingpageclient.tsx) and FAQ (app/data/faq.ts);
 *   - the demo line: that repo's app/data/demo-line.ts.
 * The console can't import the agency repo, so the figures are copied here. When Schedule A moves,
 * this file moves with it. The script this replaced had drifted to the pre-reprice prices
 * (Growth at $297, a thirty day notice period) and was being read out on calls.
 *
 * Deliberately left out (Xander, 2026-11-10): the first-month guarantee (defined in the agency's
 * code but stated in no page or contract text), and the Growth extras Schedule A lists beyond the
 * callback, pipeline and minutes (recordings, AI qualification, urgency extraction), until it is
 * settled which of those really differ from Starter.
 */

import { PLAN_LABELS } from '@jdd/schema';
import type { PlanInterest } from './leadTypes';

export const TOOL_NAME = 'Sales tool';

export const UI = {
  search: 'Search what they said',
  demo: 'Demo line',
  copy: 'Copy',
  copied: 'Copied',
  none: 'Nothing matches. Try one word, like price or robot.',
  hint: 'Press / to search. Esc closes.',
  say: 'Say',
  answeredBy: 'Answered by',
  addToCalendar: 'Add to calendar',
} as const;

/** The demo receptionist a prospect can ring. Mirrors the agency's app/data/demo-line.ts. */
export const DEMO_LINE = '(930) 222-1343';

export type SalesTab = 'script' | 'objections' | 'system' | 'plans';
/**
 * The tabs, in Xander's order (2026-11-18): Script, Objections, System, Plans. The Site preview tab
 * left for the Live Leads board (components/leads/BoardSitePreview.tsx). Keys 1 to 4 follow this order.
 */
export const TABS: { id: SalesTab; label: string }[] = [
  { id: 'script', label: 'Script' },
  { id: 'objections', label: 'Objections' },
  { id: 'system', label: 'System' },
  { id: 'plans', label: 'Plans' },
];

/* ─────────────────────────────  System  ───────────────────────────── */

export type FlowIcon = 'caller' | 'phone' | 'ai' | 'inbox';

/*
 * The System tab, rewritten 2026-11-16 to read aloud (Xander: "a line I can read word for word to
 * a client", in "you" and "your business"). The order is fixed: the website, then the phone, then
 * signing up. NEW COPY awaiting Xander's word-for-word read; k7 and k8 are unchanged on his
 * instruction. test/sales-tool-system.test.mjs holds the order and every point each section makes.
 *
 * Checked against Terms of Service v6.0 and its plan summary (agency PR #150, schedules.ts), this
 * repo's CLAUDE.md and the live code, 2026-11-16:
 *   - pages: Home, Services, About and Contact, plus a page per service the client gives enough
 *     detail for (the plan summary's site line). Town pages at launch (k12) wait on Xander's Terms
 *     change adding them to the base site (2026-11-16); later ones are the Search Growth add-on;
 *   - hosting, SSL, daily backups and uptime monitoring, and two content edits a month for text and
 *     colors (Starter and Growth; Enterprise is two per site), from the plan summary;
 *   - web forms: Starter records them in the portal; Growth and Enterprise have the AI call the
 *     person back first, typically within sixty seconds (plan summary), and the call lands in the portal;
 *   - owner texts: the live campaign (v1) sends a summary after each call the receptionist handles,
 *     only to an owner who opted in. New-lead texts for web forms wait on the v2 campaign
 *     (agency app/lib/owner-text-campaign.ts), so no line here says a website lead sends a text;
 *   - "in English or Spanish" is gone: nothing in provisioning sets the agent's language and no
 *     prompt mentions Spanish (flagged in the PR).
 */

/** How a call is handled, in order. The order is real: human first, the AI only on no answer. */
export const FLOW: { icon: FlowIcon; label: string }[] = [
  { icon: 'caller', label: 'A customer calls' },
  { icon: 'phone', label: 'Your phone rings first' },
  { icon: 'ai', label: 'No answer? The AI picks up' },
  { icon: 'inbox', label: 'The lead lands in your portal' },
];

export type KeyPointId = 'k1' | 'k2' | 'k3' | 'k4' | 'k5' | 'k6' | 'k7' | 'k8' | 'k9' | 'k10' | 'k11' | 'k12';

export interface KeyPoint {
  id: KeyPointId;
  title: string;
  line: string;
}

export type KeyPointGroupId = 'website' | 'phone' | 'signup';

export interface KeyPointGroup {
  id: KeyPointGroupId;
  label: string;
  /** Show the call flow (FLOW) under this group's heading. */
  flow?: boolean;
  points: KeyPoint[];
}

export const KEY_POINT_GROUPS: KeyPointGroup[] = [
  {
    id: 'website',
    label: 'Your website',
    points: [
      {
        id: 'k5',
        title: 'A custom website',
        line: 'You get a custom website built for your business: a home page, a page for each service you give us the details for, and About and Contact pages.',
      },
      {
        // NEW 2026-11-16, awaiting Xander's read. Town pages are in the base site at launch only
        // (his decision, with a Terms change), built from the towns the onboarding wizard collects,
        // and only for a town with enough real detail: 3+ town facts of 2+ kinds (town-tagged job
        // photos, reviews, sourced notes; @jdd/schema pickAreaPages). Later pages come from the Search
        // Growth add-on once Search Console has about three months of data. No ranking promise.
        id: 'k12',
        title: 'Pages for the towns you serve',
        line:
          "At launch, the towns you give us during onboarding get their own pages too, as long as we have real details from each one, like jobs you've done and reviews from customers there. Later, our Search Growth add-on adds pages where people are actually searching, once there's about three months of search data. We don't promise rankings.",
      },
      {
        id: 'k9',
        title: 'Lead forms that feed your portal',
        line:
          'Your site has lead forms, and those leads come into your own custom portal. On Starter and Pro they go straight in. On Growth and Enterprise, the AI receptionist calls them back first, usually within a minute, and the call lands in your portal.',
      },
      {
        id: 'k11',
        title: 'We look after it',
        line: 'We handle the hosting, the SSL certificate, daily backups and uptime monitoring. You also get two content edits a month for your text and colors.',
      },
      {
        id: 'k6',
        title: 'We write it',
        line: 'You answer some questions about your business, and we write the site. Most people are done in one sitting.',
      },
    ],
  },
  {
    id: 'phone',
    label: 'Your phone',
    flow: true,
    points: [
      {
        id: 'k2',
        title: 'It replaces your voicemail',
        line: "It replaces your voicemail, and it never answers before you do.",
      },
      {
        id: 'k1',
        title: 'It rings you first',
        line: "Every call rings you first. If you don't pick up, the AI receptionist answers, 24/7.",
      },
      {
        id: 'k3',
        title: 'Every lead in one place',
        line: "Those leads land in your custom portal too, with the caller's name, their number and what they need. Calls and website leads, all in one place.",
      },
      {
        id: 'k4',
        title: "It doesn't make things up",
        line:
          "It doesn't make things up about your business. It works only from what you've told us, and it doesn't quote prices. It takes the caller's details and puts them in your portal.",
      },
      {
        id: 'k10',
        title: 'A text after every call',
        line: 'If you opt in, you get a text summary after every call the AI receptionist handles.',
      },
    ],
  },
  {
    id: 'signup',
    label: 'Signing up',
    points: [
      { id: 'k7', title: 'Live within a week', line: 'Preview within 72 hours of the onboarding form coming back.' },
      { id: 'k8', title: 'No contract', line: 'Month to month. No minimum term and no cancellation fee.' },
    ],
  },
];

/**
 * The text line for when the v2 owner-text campaign is approved (it adds new-lead texts for the
 * website). NOT shown anywhere yet: it replaces k10's line when OWNER_TEXT_CAMPAIGN=v2 goes live.
 */
export const TEXT_LINE_V2 = 'If you opt in, you get a text whenever a new lead lands in your portal, from a call or your website.';

export const KEY_POINTS: KeyPoint[] = KEY_POINT_GROUPS.flatMap((g) => g.points);
export const keyPoint = (id: KeyPointId): KeyPoint => KEY_POINTS.find((k) => k.id === id) as KeyPoint;

/* ─────────────────────────────  Plans  ───────────────────────────── */

export type TierId = PlanInterest;

export interface PlanTier {
  id: TierId;
  /** The plan's name, from PLAN_LABELS. */
  name: string;
  /** For the table's column heads, which are tight. */
  short: string;
  line: string;
  /** Schedule A monthly price. Every plan is month to month. */
  monthly: string;
  setup: string;
}

export const PLAN_UI = {
  perMonth: '/mo',
  theirPick: 'Their pick',
} as const;

// Repriced 2026-12-03: Pro $297 -> $197, Growth $497 -> $297, Enterprise $1,097 -> $897. Onboarding
// fees and the website plan are unchanged. Mirrors app/lib/legal/schedules.ts in the agency repo.
export const TIERS: PlanTier[] = [
  { id: 'website', name: PLAN_LABELS.website.name, short: PLAN_LABELS.website.short, line: 'Catches every web lead', monthly: '$97', setup: '+ $297 setup' },
  { id: 'starter', name: PLAN_LABELS.starter.name, short: PLAN_LABELS.starter.short, line: 'Answers every missed call', monthly: '$197', setup: '+ $297 setup' },
  { id: 'growth', name: PLAN_LABELS.growth.name, short: PLAN_LABELS.growth.short, line: 'Works them like a team would', monthly: '$297', setup: '+ $297 setup' },
  { id: 'enterprise', name: PLAN_LABELS.enterprise.name, short: PLAN_LABELS.enterprise.short, line: 'For more than one shop', monthly: '$897', setup: '+ $697 setup' },
];

/**
 * A cell is a tick, a not-included mark, a plain value, or the carrier-approval tag. Plain values
 * are approved copy like everything else.
 */
export type PlanCell =
  | { kind: 'yes' }
  | { kind: 'no' }
  | { kind: 'text'; text: string }
  | { kind: 'gate'; text: string };

const yes: PlanCell = { kind: 'yes' };
const no: PlanCell = { kind: 'no' };
const text = (t: string): PlanCell => ({ kind: 'text', text: t });
const gate: PlanCell = { kind: 'gate', text: 'After carrier approval' };

export interface PlanRow {
  label: string;
  /** Starter, Pro, Growth, Enterprise, in TIERS order. */
  cells: [PlanCell, PlanCell, PlanCell, PlanCell];
}

/** The portal row's label today (v1 campaign): opt-in, after calls. */
export const PLAN_ROW_TEXT = 'Opt-in text after each call';
/** For when the v2 owner-text campaign is live (new-lead texts, calls and website). Shown nowhere yet. */
export const PLAN_ROW_TEXT_V2 = 'Opt-in text for each new lead';

export const PLAN_ROWS: PlanRow[] = [
  { label: 'Website', cells: [text('1'), text('1'), text('1'), text('2 to 3')] },
  { label: 'AI receptionist and number', cells: [no, yes, yes, text('One per site')] },
  // Every plan puts web leads in the portal (copy batch D3, 2026-11-24).
  { label: 'Leads in the portal', cells: [yes, yes, yes, yes] },
  // Texts are opt-in, only after calls the receptionist handles, under the live campaign (v1), so the
  // website plan has none (D9). PLAN_ROW_TEXT_V2 replaces the label when the v2 campaign is live.
  { label: PLAN_ROW_TEXT, cells: [no, yes, yes, yes] },
  { label: 'Web form callback in about a minute', cells: [no, no, yes, yes] },
  // The Customers board comes with the receptionist (@jdd/schema v1.47.0, Xander 2026-11-25):
  // Pro has it, the website plan does not. The calendar stays Growth and Enterprise.
  { label: 'Customer pipeline', cells: [no, yes, yes, yes] },
  { label: 'Calendar', cells: [no, no, yes, yes] },
  // The receptionist books straight onto the calendar during the call (agency repo,
  // claude/ai-receptionist-booking): same gate as Calendar itself, Growth and Enterprise only.
  { label: 'Receptionist books appointments live on the call', cells: [no, no, yes, yes] },
  // The /review funnel page + QR (lib/site-review.js, 2026-12-03): every tier but the website
  // plan. Distinct from the automated review-request texts below, which stay Growth+.
  { label: 'Google review funnel page + QR code', cells: [no, yes, yes, yes] },
  { label: 'Automated review-request texts', cells: [no, no, gate, gate] },
  { label: 'AI minutes a month', cells: [no, text('100'), text('350'), text('1,050 shared')] },
  { label: 'Priority support', cells: [no, no, no, yes] },
];

export const PLAN_FOOTNOTES = [
  'Extra minutes $0.20 each.',
  'No AI on their line? Starter is the website on its own.',
] as const;

/* ─────────────────────────────  Objections  ───────────────────────────── */

export type ObjectionCategory = 'ai' | 'cost' | 'site' | 'timing';

export const CATEGORIES: { id: ObjectionCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'ai', label: 'The AI' },
  { id: 'cost', label: 'Cost and terms' },
  { id: 'site', label: 'Website' },
  { id: 'timing', label: 'Timing' },
];

export interface Objection {
  id: string;
  category: ObjectionCategory;
  /** What the prospect says. */
  says: string;
  /** What you say back. */
  answer: string;
  /** A second, quieter line under the answer. */
  followUp?: string;
  /** Points to go through after the answer, shown as a list under it. */
  bullets?: string[];
  /** Labelled lists after the answer, for an answer with more than one kind of point to pick from. */
  sections?: { label: string; bullets: string[] }[];
  /** The key point that backs the answer, shown as an "Answered by" link. */
  answeredBy?: KeyPointId;
  /** Offer the demo line. */
  demo?: boolean;
  /** Offer the missed-calls calculator. */
  calculator?: boolean;
  /** Offer Add to calendar. */
  calendar?: boolean;
  tag?: string;
  /** Extra words a search should find this by. Never shown. */
  keywords: string;
}

/** "What if it can't answer something?" today (v1 campaign): the text is opt-in and after calls. */
export const CANT_ANSWER =
  "It takes their details and puts the lead in your portal. It doesn't guess. If you opt in, you get a text summary after every call it handles.";
/** The same answer for when the v2 owner-text campaign is live. Shown nowhere yet. */
export const CANT_ANSWER_V2 =
  "It takes their details, puts the lead in your portal, and if you opt in, texts you that it's there. It doesn't guess.";

/**
 * Why an online presence matters, each with its source: verified against the source pages on
 * 2026-11-17 (PR #162 lists each URL, quote and caveat). Never add a figure without a source page
 * behind it. They back the "I don't need a website" objection (moved out of the Script, Xander,
 * 2026-11-17).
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


/**
 * "I already have a website, and it's working for me" (Xander, 2026-11-18): facts that are hard to
 * dismiss, each checked against its original page on 2026-11-18 (the PR lists each URL, quote and
 * caveat). Never add a figure without a source page behind it.
 */
export const SITE_WORKING_FACTS: string[] = [
  // Think with Google, "Mobile site load time statistics" (Google data, March 2016; the live URL now
  // redirects, read from Google's own page as archived in December 2023).
  'Google found that 53% of visits are abandoned if a mobile site takes longer than three seconds to load (Google, 2016).',
  // Think with Google, "Find out how you stack up to new industry benchmarks for mobile page speed"
  // (chart credited Google/SOASTA Research, 2017; relative increases, not bounce rates).
  'As a mobile page goes from one second to three seconds to load, the chance a visitor leaves goes up 32%, and at five seconds it\u2019s up 90% (Google/SOASTA, 2017).',
  // gs.statcounter.com, Desktop vs Mobile vs Tablet, October 2026 (page views, not searches).
  'Nearly half of US web page views, 45%, now come from phones, and about 60% worldwide (StatCounter, October 2026).',
  // brightlocal.com/research/local-consumer-review-survey (LCRS 2026).
  PRESENCE_FACTS.find((f) => f.includes('54% of consumers'))!,
  'After reading positive reviews, 20% of consumers contact the business and 20% make an appointment (BrightLocal, 2026).',
  '80% of consumers say they\u2019re likely to use a business that responds to all of its reviews (BrightLocal, 2026).',
  // support.google.com/business/answer/10515606 (Google's own help page; no study or date given).
  'Google says customers are 2.7 times more likely to consider a business reputable if they find a complete Business Profile on Google Search and Maps (Google Business Profile Help, checked 2026).',
  // Invoca Lead Conversion Benchmarks 2026 (its own customers; Invoca sells call tracking).
  PRESENCE_FACTS.find((f) => f.includes('Invoca'))!,
];

/**
 * What a JDD build adds, strictly what Terms of Service v6.0 (agency app/lib/legal, on master) and the
 * code include: the search-ready build, service and town pages at launch where the client's details
 * support them, lead forms into the portal, and the receptionist on every plan but web-only. No
 * ranking promise: the Terms say "We do not promise any search ranking, traffic or number of inquiries."
 */
export const SITE_WORKING_BUILD: string[] = [
  'Pages built ahead of time so they load fast on a phone, with images sized for each screen.',
  'Structured data that tells Google about your business, your services and how your pages fit together.',
  'From launch, a page for each of your services, and a page for each town you work in where you give us real details about your work there.',
  'Lead forms that bring inquiries into your own portal.',
  'An AI receptionist that answers, 24/7, when you can\u2019t pick up, instead of sending callers to voicemail.',
  'No ranking promises: just the technical basics search engines look for, built in from the start.',
];

/** Questions that get them to check for themselves, each grounded in a fact above. */
export const SITE_WORKING_CHECKS: string[] = [
  'Do you know how long your site takes to load on a phone? Google\u2019s data says more than half of visitors leave after three seconds. I can run it through Google\u2019s free PageSpeed Insights test while we talk.',
  'Do you know how many calls you missed last month? Across 70 million business calls, only 56% reached a live person.',
];

export const OBJECTIONS: Objection[] = [
  {
    id: 'robot-answering',
    category: 'ai',
    says: "I don't want a robot answering my phone",
    answer: "The AI never answers before you do. Your phone rings first, and it only steps in if nobody picks up. It's replacing your voicemail, not you.",
    answeredBy: 'k2',
    keywords: 'ai robot machine customers instead of me human',
  },
  {
    id: 'sound-like-robot',
    category: 'ai',
    says: "It'll sound like a robot",
    answer: "Call our demo line and decide for yourself. We'd rather you hear it than take our word for it.",
    demo: true,
    keywords: 'sound robot fake voice demo hear listen',
  },
  {
    id: 'too-expensive',
    category: 'cost',
    says: "That's too expensive",
    answer: "Here's the math though. Even one missed job a week, at a few hundred bucks, is more than the plan costs.",
    followUp: "Websites start at $97 a month. With the AI receptionist it's $297.",
    calculator: true,
    keywords: 'price expensive cost money afford budget cheap much',
  },
  {
    id: 'locked-in',
    category: 'cost',
    says: "I don't want to be locked in",
    answer: "No minimum term, no commitment period, and no cancellation fee. It's month to month, and if you cancel in your first 30 days, we refund your first month and your onboarding fee, and you don't keep the website.",
    answeredBy: 'k8',
    keywords: 'contract locked commitment cancel term',
  },
  {
    id: 'have-a-site',
    category: 'site',
    says: 'I already have a website',
    answer: "We build you a new one and bring over the content worth keeping. You won't have to start from scratch.",
    answeredBy: 'k5',
    keywords: 'website site already have',
  },
  {
    // NEW 2026-11-17 (Xander): soft, then the facts. Awaiting his word-for-word read.
    id: 'no-website-needed',
    category: 'site',
    says: "I don't need a website",
    answer: "I understand, and what you're doing now is probably working well for you. But did you know:",
    bullets: PRESENCE_FACTS,
    keywords: 'need website dont need online presence why internet google reviews word of mouth referrals',
  },
  {
    // NEW 2026-11-18 (Xander): acknowledge, then counters he can pick from. Awaiting his word-for-word read.
    id: 'site-working',
    category: 'site',
    says: "I already have a website, and it's working for me",
    answer: "I understand, and if it's bringing you work, that's great. But did you know:",
    sections: [
      { label: 'The numbers', bullets: SITE_WORKING_FACTS },
      { label: 'What we\u2019d add', bullets: SITE_WORKING_BUILD },
      { label: 'Ask them to check', bullets: SITE_WORKING_CHECKS },
    ],
    keywords: 'already have website working fine happy good enough speed slow mobile phone reviews google business profile missed calls',
  },
  {
    id: 'no-time',
    category: 'timing',
    says: "I don't have time for this",
    answer: 'You answer some questions about your business and we write it. Most people are done in one sitting.',
    answeredBy: 'k6',
    keywords: 'time busy write content effort work',
  },
  {
    id: 'cant-answer',
    category: 'ai',
    says: "What if it can't answer something?",
    // NEW wording 2026-11-16 (awaiting Xander), like k10: opt-in, after calls. CANT_ANSWER_V2 is for later.
    answer: CANT_ANSWER,
    answeredBy: 'k4',
    keywords: 'cant answer question wrong mistake make up',
  },
  {
    id: 'change-number',
    category: 'ai',
    says: "I don't want to change my number",
    answer: "You don't have to. Forward your line to the number we give you, or publish ours. Either works.",
    answeredBy: 'k1',
    keywords: 'number change forward forwarding phone line',
  },
  {
    id: 'google',
    category: 'site',
    says: 'Will I show up on Google?',
    answer: "We do the technical side properly: page speed, titles, structured data, sitemaps. We won't promise a ranking. Nobody controls Google's results.",
    keywords: 'google seo ranking search found',
  },
  {
    id: 'someone-answering',
    category: 'ai',
    says: 'I already have someone answering',
    answer: 'This is what catches the calls after they go home.',
    answeredBy: 'k1',
    keywords: 'receptionist staff someone answering office',
  },
  {
    id: 'own-site',
    category: 'cost',
    says: 'Do I own the site?',
    answer: 'Your content is always yours. If you leave, ask within 30 days and we hand over a full export.',
    keywords: 'own ownership leave export',
  },
  {
    id: 'keep-number',
    category: 'cost',
    says: 'Can I keep the number if I leave?',
    answer: 'Yes. Tell us within 30 days and we port it to your carrier for a one-time $50.',
    keywords: 'keep number port leave',
  },
  {
    id: 'busy',
    category: 'timing',
    says: "I'm busy",
    answer: "No problem, I'll be quick or I'll get out of your hair. Is now just bad timing, or should I catch you after five?",
    calendar: true,
    keywords: 'busy not interested later callback',
  },
  {
    id: 'think-about-it',
    category: 'timing',
    says: 'I need to think about it',
    answer: "Call the demo line tonight and hear it for yourself. Then let's talk tomorrow.",
    demo: true,
    keywords: 'think about it later maybe',
  },
  {
    id: 'no-ai',
    category: 'ai',
    says: "I don't want AI on my line at all",
    answer: "That's our Starter plan. We build and host the site for $97 a month and leave your phone alone.",
    tag: 'Starter',
    keywords: 'no ai website only without receptionist',
  },
];

/** The objection the tool opens on before anything is chosen: price comes up on most calls. */
export const DEFAULT_OBJECTION = 'too-expensive';

/* ─────────────────────────────  Calculator  ───────────────────────────── */

export const CALC_UI = {
  open: 'Put their number on it',
  calls: 'Missed calls a week',
  job: 'Average job ($)',
  catchPct: '% they catch today',
  lost: 'Lost a year',
  won: 'Won back a year',
  note: 'Same math as the website. Illustrative.',
} as const;

/**
 * The missed-calls calculator's constants.
 *
 * Mirrors juneau-digital-designs/app/components/home/homepageclient.tsx (LEAD_RATE, CLOSE_RATE,
 * AI_RECOVERY_RATE). Keep them in sync: the number read out on a call is the number the prospect
 * can reproduce on the website.
 */
export const CALC = {
  LEAD_RATE: 0.37,
  CLOSE_RATE: 0.46,
  AI_RECOVERY_RATE: 0.5,
} as const;

export function fmtDollars(n: number): string {
  if (n >= 1_000_000) return '$' + (n / 1_000_000).toFixed(n >= 10_000_000 ? 1 : 2) + 'M';
  if (n >= 1000) return '$' + (n / 1000).toFixed(n >= 100_000 ? 0 : 1) + 'K';
  return '$' + Math.round(n).toLocaleString();
}

/** Yearly revenue lost to missed calls, and the share a receptionist wins back. */
export function calcOutcome(callsPerWeek: number, jobValue: number, catchPct: number) {
  const rec = Math.max(0, Math.min(100, Number.isFinite(catchPct) ? catchPct : 0));
  const annualLeadCalls = callsPerWeek * 52 * CALC.LEAD_RATE;
  const unrecovered = annualLeadCalls * (1 - rec / 100);
  const lost = unrecovered * CALC.CLOSE_RATE * jobValue;
  return { lost, won: lost * CALC.AI_RECOVERY_RATE };
}

/* ─────────────────────────────  Search  ───────────────────────────── */

export interface SearchResults {
  objections: Objection[];
  keyPoints: KeyPoint[];
  planRows: PlanRow[];
}

/** One case-insensitive substring match across all three tabs. Empty query matches nothing. */
export function searchSalesTool(query: string): SearchResults {
  const q = query.trim().toLowerCase();
  if (!q) return { objections: [], keyPoints: [], planRows: [] };
  const has = (s: string) => s.toLowerCase().includes(q);
  return {
    objections: OBJECTIONS.filter((o) => has(`${o.says} ${o.answer} ${o.followUp ?? ''} ${(o.bullets ?? []).join(' ')} ${(o.sections ?? []).flatMap((x) => [x.label, ...x.bullets]).join(' ')} ${o.keywords}`)),
    keyPoints: KEY_POINTS.filter((k) => has(`${k.title} ${k.line}`)),
    planRows: PLAN_ROWS.filter((r) => has(r.label)),
  };
}

/** Every string this file shows, for the house-rule test (no em-dashes or en-dashes in copy). */
export function allVisibleCopy(): string[] {
  const cells = PLAN_ROWS.flatMap((r) => r.cells.flatMap((c) => (c.kind === 'text' || c.kind === 'gate' ? [c.text] : [])));
  return [
    TOOL_NAME,
    ...Object.values(UI),
    DEMO_LINE,
    ...TABS.map((t) => t.label),
    ...FLOW.map((f) => f.label),
    ...KEY_POINT_GROUPS.flatMap((g) => [g.label, ...g.points.flatMap((p) => [p.title, p.line])]),
    ...Object.values(PLAN_UI),
    ...TIERS.flatMap((t) => [t.name, t.line, t.monthly, t.setup]),
    ...PLAN_ROWS.map((r) => r.label),
    ...cells,
    ...PLAN_FOOTNOTES,
    ...CATEGORIES.map((c) => c.label),
    ...OBJECTIONS.flatMap((o) => [o.says, o.answer, o.followUp ?? '', ...(o.bullets ?? []), ...(o.sections ?? []).flatMap((x) => [x.label, ...x.bullets]), o.tag ?? '']),
    ...Object.values(CALC_UI),
  ].filter(Boolean);
}
