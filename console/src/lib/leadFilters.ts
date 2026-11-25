/**
 * Live Leads' filters and its two views (Xander, 2026-11-18).
 *
 * One filter set drives both views: Kanban stays Kanban (the matching cards, in their columns),
 * Grid stays Grid, and switching keeps the filters. Grid with no filters shows every lead. All the
 * filters stack: across kinds a lead must match each one; within one kind (two plans, three towns)
 * any of them will do.
 *
 * The whole state lives in the URL query (`filtersToQuery` / `parseFilters`), so a filtered board
 * can be reloaded, bookmarked or sent; the chosen view is also kept in localStorage, a per-viewer
 * convenience (LeadsView).
 *
 * Pure and client-safe. Never imports the preview builder (test/preview-spoke-pages.test.mjs keeps
 * that list exact), which is why a lead's verticals are read here from its own trade fields.
 */
import { PLAN_LABELS } from '@jdd/schema';
import { VERTICALS } from '@/lib/verticals';
import { leadFacts } from '@/lib/leadFacts';
import { LEAD_TRADE_VERTICALS, type LeadStage, type PlanInterest, type QueuedLead } from '@/lib/leadTypes';
import { LEAD_SOURCE_LABEL } from '@/lib/lead-meta';

/* ───────────────────────────── The words (NEW UI strings, 2026-11-18) ───────────────────────────── */

export const FILTER_UI = {
  kanban: 'Kanban',
  grid: 'Grid',
  viewLabel: 'View',
  added: 'Added',
  plan: 'Plan',
  industry: 'Industry',
  town: 'Town or area',
  website: 'Website',
  email: 'Email',
  stage: 'Stage',
  starred: 'Starred',
  source: 'Source',
  noPlan: 'No plan',
  hasWebsite: 'Website',
  noWebsite: 'No website',
  hasEmail: 'Has email',
  noEmail: 'No email',
  call: 'Call',
  websiteSource: 'Website',
  // The card's own words for a hand-added lead (lib/lead-meta.ts), not new wording (2026-11-18).
  manualSource: LEAD_SOURCE_LABEL.manual,
  last: (span: string) => `Last ${span}`,
  custom: 'Custom',
  customHint: 'Added in the last',
  units: { m: 'minutes', h: 'hours', d: 'days' } as const,
  onDay: (day: string) => `On ${day}`,
  between: (from: string, to: string) => `${from} to ${to}`,
  byDate: 'By date',
  pickHint: 'Pick a day, or a second day for a range.',
  from: 'From',
  to: 'To',
  time: 'Time (optional)',
  apply: 'Apply',
  prevMonth: 'Previous month',
  nextMonth: 'Next month',
  remove: (label: string) => `Remove filter: ${label}`,
  clear: 'Clear filters',
  count: (shown: number, total: number) => (shown === total ? `${total} lead${total === 1 ? '' : 's'}` : `${shown} of ${total} leads`),
  none: 'No leads match these filters.',
  noOptions: 'Nothing on the board to pick yet.',
  demoCalls: 'Demo calls',
} as const;

/* ───────────────────────────── The state ───────────────────────────── */

export type BoardView = 'kanban' | 'grid';
export const VIEWS: BoardView[] = ['kanban', 'grid'];

export type PlanFilter = PlanInterest | 'none';
export const PLAN_FILTERS: PlanFilter[] = ['website', 'starter', 'growth', 'enterprise', 'none'];
// Filter chips, so the short form (D7).
const PLAN_NAME: Record<PlanInterest, string> = {
  website: PLAN_LABELS.website.short,
  starter: PLAN_LABELS.starter.short,
  growth: PLAN_LABELS.growth.short,
  enterprise: PLAN_LABELS.enterprise.short,
};

/**
 * Call, Website or Added by hand: the lead's `source`, where the site's interest form is `form`.
 * Added by hand (`manual`) was added on 2026-11-18, Xander: every real lead was one, so Call or
 * Website alone hid them all.
 */
export type SourceFilter = 'call' | 'website' | 'manual';
export const SOURCE_FILTERS: SourceFilter[] = ['call', 'website', 'manual'];
const SOURCE_OF: Record<SourceFilter, QueuedLead['source']> = { call: 'call', website: 'form', manual: 'manual' };

/** Brand new, contacted, scheduled: the board's New, Contacted and Scheduled columns. */
export const STAGE_FILTERS = ['new', 'contacted', 'scheduled'] as const satisfies readonly LeadStage[];
export type StageFilter = (typeof STAGE_FILTERS)[number];

export type TimeUnit = 'm' | 'h' | 'd';
const UNIT_MS: Record<TimeUnit, number> = { m: 60_000, h: 3_600_000, d: 86_400_000 };

export type AddedFilter =
  /** Added in the last `amount` minutes, hours or days. */
  | { kind: 'within'; amount: number; unit: TimeUnit }
  /** Added on a day, or between two (inclusive), each with an optional time (local, HH:MM). */
  | { kind: 'between'; fromDay: string; toDay: string; fromTime?: string; toTime?: string };

/** The relative choices, in Xander's order; anything else is Custom. */
export const RELATIVE_PRESETS: { amount: number; unit: TimeUnit; label: string }[] = [
  { amount: 10, unit: 'm', label: '10 minutes' },
  { amount: 1, unit: 'h', label: '1 hour' },
  { amount: 6, unit: 'h', label: '6 hours' },
  { amount: 12, unit: 'h', label: '12 hours' },
  { amount: 24, unit: 'h', label: '24 hours' },
  { amount: 7, unit: 'd', label: '7 days' },
  { amount: 30, unit: 'd', label: '30 days' },
];

export interface LeadFilters {
  added: AddedFilter | null;
  plans: PlanFilter[];
  verticals: string[];
  towns: string[];
  website: 'yes' | 'no' | null;
  email: 'yes' | 'no' | null;
  stages: StageFilter[];
  starred: boolean;
  sources: SourceFilter[];
}

export const NO_FILTERS: LeadFilters = { added: null, plans: [], verticals: [], towns: [], website: null, email: null, stages: [], starred: false, sources: [] };

export const isFiltered = (f: LeadFilters) =>
  Boolean(f.added || f.plans.length || f.verticals.length || f.towns.length || f.website || f.email || f.stages.length || f.starred || f.sources.length);

/* ───────────────────────────── What a lead is, for the filters ───────────────────────────── */

/** The card's Website line and the Website filter share this rule: the website field has a value. */
export const hasWebsite = (lead: Pick<QueuedLead, 'websiteUrl'>) => Boolean(lead.websiteUrl?.trim());

/** The Email filter's rule: the email field has a value (empty, null or whitespace-only is no email). */
export const hasEmail = (lead: Pick<QueuedLead, 'email'>) => Boolean(lead.email?.trim());

/** The lead's industry verticals: its trade chips, or the older single `trade` typed as one. */
export function leadVerticals(lead: Pick<QueuedLead, 'trades' | 'trade'>): string[] {
  const known = LEAD_TRADE_VERTICALS as readonly string[];
  if (lead.trades) return lead.trades.flatMap((t) => (t?.kind === 'vertical' && known.includes(t.id) ? [t.id] : []));
  const raw = (lead.trade ?? '').trim().toLowerCase();
  const v = raw ? VERTICALS.find((x) => known.includes(x.id) && (x.id === raw || x.label.toLowerCase() === raw)) : undefined;
  return v ? [v.id] : [];
}

export const verticalLabel = (id: string) => VERTICALS.find((v) => v.id === id)?.label ?? id;

/** The lead's main town and service towns, as its card and preview resolve them (lib/leadFacts.ts). */
export function leadTowns(lead: QueuedLead): string[] {
  const { facts, serviceTowns } = leadFacts(lead);
  const main = facts.mainTown?.value?.trim();
  return [...(main ? [main] : []), ...serviceTowns.map((t) => t.value.trim())].filter(Boolean);
}

const sameTown = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/* ───────────────────────────── Time ───────────────────────────── */

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function localMs(day: string, time: string | undefined, end: boolean): number {
  const [y, m, d] = day.split('-').map(Number);
  const [hh, mm] = (time ?? (end ? '23:59' : '00:00')).split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, end ? 59 : 0, end ? 999 : 0).getTime();
}

/** The window an Added filter covers, in epoch ms, inclusive; `now` for the relative kind. */
export function addedWindow(a: AddedFilter, now: number): { from: number; to: number } {
  if (a.kind === 'within') return { from: now - a.amount * UNIT_MS[a.unit], to: Number.POSITIVE_INFINITY };
  const from = localMs(a.fromDay, a.fromTime, false);
  const to = localMs(a.toDay, a.toTime, true);
  return from <= to ? { from, to } : { from: localMs(a.toDay, a.toTime, false), to: localMs(a.fromDay, a.fromTime, true) };
}

/* ───────────────────────────── Matching ───────────────────────────── */

/**
 * Whether a lead passes every filter. Added reads `receivedAt`, the moment the lead was created
 * (every path that makes a lead stamps it); a lead without one matches no Added filter.
 */
export function matchesFilters(lead: QueuedLead, f: LeadFilters, now: number): boolean {
  if (f.added) {
    if (!Number.isFinite(lead.receivedAt)) return false;
    const w = addedWindow(f.added, now);
    if (lead.receivedAt < w.from || lead.receivedAt > w.to) return false;
  }
  if (f.plans.length && !f.plans.includes(lead.planInterest ?? 'none')) return false;
  if (f.verticals.length && !leadVerticals(lead).some((v) => f.verticals.includes(v))) return false;
  if (f.towns.length && !leadTowns(lead).some((t) => f.towns.some((x) => sameTown(t, x)))) return false;
  if (f.website && hasWebsite(lead) !== (f.website === 'yes')) return false;
  if (f.email && hasEmail(lead) !== (f.email === 'yes')) return false;
  if (f.stages.length && !(f.stages as readonly string[]).includes(lead.stage)) return false;
  if (f.starred && !lead.starred) return false;
  if (f.sources.length && !f.sources.some((s) => SOURCE_OF[s] === lead.source)) return false;
  return true;
}

export const applyFilters = (leads: QueuedLead[], f: LeadFilters, now: number) => (isFiltered(f) ? leads.filter((l) => matchesFilters(l, f, now)) : leads);

/* ───────────────────────────── The URL ───────────────────────────── */

const KEYS = ['view', 'added', 'plan', 'industry', 'town', 'website', 'email', 'stage', 'starred', 'source'] as const;

export function addedToParam(a: AddedFilter): string {
  if (a.kind === 'within') return `${a.amount}${a.unit}`;
  const side = (day: string, time?: string) => (time ? `${day}T${time}` : day);
  const from = side(a.fromDay, a.fromTime);
  const to = side(a.toDay, a.toTime);
  return from === to ? from : `${from}..${to}`;
}

export function parseAdded(raw: string | null): AddedFilter | null {
  if (!raw) return null;
  const rel = /^(\d{1,5})([mhd])$/.exec(raw);
  if (rel) {
    const amount = Number(rel[1]);
    return amount > 0 ? { kind: 'within', amount, unit: rel[2] as TimeUnit } : null;
  }
  const side = (s: string) => {
    const [day, time] = s.split('T');
    if (!DAY.test(day) || Number.isNaN(new Date(`${day}T00:00`).getTime())) return null;
    if (time !== undefined && !TIME.test(time)) return null;
    return { day, time };
  };
  const [a, b, extra] = raw.split('..');
  if (extra !== undefined) return null;
  const from = side(a);
  const to = b === undefined ? from : side(b);
  if (!from || !to) return null;
  return { kind: 'between', fromDay: from.day, toDay: to.day, ...(from.time ? { fromTime: from.time } : {}), ...(to.time ? { toTime: to.time } : {}) };
}

/** The view and filters from a query; anything unknown or malformed is left out, never guessed. */
export function parseFilters(q: URLSearchParams): { view: BoardView | null; filters: LeadFilters } {
  const all = (k: string) => [...new Set(q.getAll(k).map((v) => v.trim()).filter(Boolean))];
  const view = q.get('view');
  const website = q.get('website');
  const email = q.get('email');
  return {
    view: (VIEWS as string[]).includes(view ?? '') ? (view as BoardView) : null,
    filters: {
      added: parseAdded(q.get('added')),
      plans: all('plan').filter((p): p is PlanFilter => (PLAN_FILTERS as string[]).includes(p)),
      verticals: all('industry').filter((v) => (LEAD_TRADE_VERTICALS as readonly string[]).includes(v)),
      towns: all('town').slice(0, 30),
      website: website === 'yes' || website === 'no' ? website : null,
      email: email === 'yes' || email === 'no' ? email : null,
      stages: all('stage').filter((s): s is StageFilter => (STAGE_FILTERS as readonly string[]).includes(s)),
      starred: q.get('starred') === '1',
      sources: all('source').filter((s): s is SourceFilter => (SOURCE_FILTERS as string[]).includes(s)),
    },
  };
}

/**
 * The query for a view and filters, keeping any other parameter already there (`open`, say).
 * Kanban is the default view, so it isn't written.
 */
export function filtersToQuery(view: BoardView, f: LeadFilters, keep: URLSearchParams = new URLSearchParams()): URLSearchParams {
  const q = new URLSearchParams(keep);
  for (const k of KEYS) q.delete(k);
  if (view !== 'kanban') q.set('view', view);
  if (f.added) q.set('added', addedToParam(f.added));
  for (const p of f.plans) q.append('plan', p);
  for (const v of f.verticals) q.append('industry', v);
  for (const t of f.towns) q.append('town', t);
  if (f.website) q.set('website', f.website);
  if (f.email) q.set('email', f.email);
  for (const s of f.stages) q.append('stage', s);
  if (f.starred) q.set('starred', '1');
  for (const s of f.sources) q.append('source', s);
  return q;
}

/* ───────────────────────────── Chips ───────────────────────────── */

export type FilterChip = { id: string; label: string };

const fmtDay = (day: string, time?: string) => {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(y, m - 1, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  return time ? `${date}, ${time}` : date;
};

export function addedLabel(a: AddedFilter): string {
  if (a.kind === 'within') {
    const preset = RELATIVE_PRESETS.find((p) => p.amount === a.amount && p.unit === a.unit);
    const unit = FILTER_UI.units[a.unit];
    return FILTER_UI.last(preset?.label ?? `${a.amount} ${a.amount === 1 ? unit.replace(/s$/, '') : unit}`);
  }
  const from = fmtDay(a.fromDay, a.fromTime);
  const to = fmtDay(a.toDay, a.toTime);
  return a.fromDay === a.toDay && !a.fromTime && !a.toTime ? FILTER_UI.onDay(from) : FILTER_UI.between(from, to);
}

export const planLabel = (p: PlanFilter) => (p === 'none' ? FILTER_UI.noPlan : PLAN_NAME[p]);
const SOURCE_NAME: Record<SourceFilter, string> = { call: FILTER_UI.call, website: FILTER_UI.websiteSource, manual: FILTER_UI.manualSource };
export const sourceLabel = (s: SourceFilter) => SOURCE_NAME[s];

/** One removable chip per active choice, in the bar's order. */
export function filterChips(f: LeadFilters, stageLabel: (s: StageFilter) => string): FilterChip[] {
  return [
    ...(f.added ? [{ id: 'added', label: `${FILTER_UI.added}: ${addedLabel(f.added)}` }] : []),
    ...f.plans.map((p) => ({ id: `plan:${p}`, label: `${FILTER_UI.plan}: ${planLabel(p)}` })),
    ...f.verticals.map((v) => ({ id: `industry:${v}`, label: `${FILTER_UI.industry}: ${verticalLabel(v)}` })),
    ...f.towns.map((t) => ({ id: `town:${t}`, label: `${FILTER_UI.town}: ${t}` })),
    ...(f.website ? [{ id: 'website', label: f.website === 'yes' ? FILTER_UI.hasWebsite : FILTER_UI.noWebsite }] : []),
    ...(f.email ? [{ id: 'email', label: f.email === 'yes' ? FILTER_UI.hasEmail : FILTER_UI.noEmail }] : []),
    ...f.stages.map((s) => ({ id: `stage:${s}`, label: `${FILTER_UI.stage}: ${stageLabel(s)}` })),
    ...(f.starred ? [{ id: 'starred', label: FILTER_UI.starred }] : []),
    ...f.sources.map((s) => ({ id: `source:${s}`, label: `${FILTER_UI.source}: ${sourceLabel(s)}` })),
  ];
}

/** The filters without one chip. */
export function withoutChip(f: LeadFilters, id: string): LeadFilters {
  const [kind, ...rest] = id.split(':');
  const value = rest.join(':');
  switch (kind) {
    case 'added': return { ...f, added: null };
    case 'plan': return { ...f, plans: f.plans.filter((p) => p !== value) };
    case 'industry': return { ...f, verticals: f.verticals.filter((v) => v !== value) };
    case 'town': return { ...f, towns: f.towns.filter((t) => t !== value) };
    case 'website': return { ...f, website: null };
    case 'email': return { ...f, email: null };
    case 'stage': return { ...f, stages: f.stages.filter((s) => s !== value) };
    case 'starred': return { ...f, starred: false };
    case 'source': return { ...f, sources: f.sources.filter((s) => s !== value) };
    default: return f;
  }
}

/** Adds a value to a list filter, or takes it out if it's already there. */
export function toggled<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
}

/* ───────────────────────────── The choices on offer ───────────────────────────── */

/** The industries and towns the board's leads have, for the menus (plus any already chosen). */
export function filterOptions(leads: QueuedLead[], f: LeadFilters): { verticals: string[]; towns: string[] } {
  const verticals = new Set<string>(f.verticals);
  const towns = new Map<string, string>();
  for (const t of f.towns) towns.set(t.toLowerCase(), t);
  for (const l of leads) {
    for (const v of leadVerticals(l)) verticals.add(v);
    for (const t of leadTowns(l)) if (!towns.has(t.toLowerCase())) towns.set(t.toLowerCase(), t);
  }
  const order = LEAD_TRADE_VERTICALS as readonly string[];
  return {
    verticals: [...verticals].sort((a, b) => order.indexOf(a) - order.indexOf(b)),
    towns: [...towns.values()].sort((a, b) => a.localeCompare(b)),
  };
}

/** The view to open on: the URL's, then this viewer's last one, then Kanban. */
export function initialView(fromUrl: BoardView | null, stored: string | null): BoardView {
  if (fromUrl) return fromUrl;
  return (VIEWS as string[]).includes(stored ?? '') ? (stored as BoardView) : 'kanban';
}
export const VIEW_STORAGE_KEY = 'jdd:leads:view';
