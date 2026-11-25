import type { Plan } from './types';

/**
 * The /manage rail. One source of truth for three consumers: the rail itself, the
 * [section] route validator, and the plan gate that decides whether a section exists
 * for a given client.
 *
 * Deliberately pure data — no JSX and no icon components — so a server component can
 * import it and hand the result to a client component without a serialization boundary
 * problem. ManageRail maps `icon` to a Phosphor component on its side.
 */

export type SectionId =
  | 'overview'
  | 'environment'
  | 'deployments'
  | 'domain'
  | 'voice-agent'
  | 'search'
  | 'messaging'
  | 'portal'
  | 'terms'
  | 'featured'
  | 'danger';

export interface ManageSection {
  id: SectionId;
  label: string;
  /** One line under the section title. */
  lede: string;
  /** Key into ManageRail's icon map. */
  icon: 'gauge' | 'sliders' | 'rocket' | 'globe' | 'microphone' | 'chat' | 'portal' | 'terms' | 'warning' | 'quotes' | 'search';
  /** Which plans get this section. */
  plans: Plan[];
  /** Hidden for a site without the receptionist (`website`, and the legacy web-only shape). */
  receptionist?: boolean;
  /** Rendered visually apart, after a spacer and rule, with a danger-toned icon. */
  danger?: boolean;
}

const ALL: Plan[] = ['website', 'starter', 'growth', 'enterprise'];
/**
 * Plans that register a per-client A2P brand. Its own constant rather than the receptionist gate: the two
 * happen to match today, but the voice gate is about the receptionist and has already moved
 * once (every tier has one since the 2026-10-12 reprice), while this one is about who texts
 * their own customers — Growth and Enterprise only (lib/a2p-register.js REGISTERING_PLANS).
 */
const A2P: Plan[] = ['growth', 'enterprise'];

export const MANAGE_SECTIONS: ManageSection[] = [
  {
    id: 'overview',
    label: 'Overview',
    lede: 'Health, recent activity, and the things worth acting on.',
    icon: 'gauge',
    plans: ALL,
  },
  {
    id: 'environment',
    label: 'Environment',
    lede: 'Edit this site’s env vars, then push them to Vercel.',
    icon: 'sliders',
    plans: ALL,
  },
  {
    id: 'deployments',
    label: 'Deployments',
    lede: 'Recent builds, and a redeploy when env changes need to take effect.',
    icon: 'rocket',
    plans: ALL,
  },
  {
    id: 'domain',
    label: 'Domain',
    lede: 'Where this site actually serves, and how to point a real domain at it.',
    icon: 'globe',
    plans: ALL,
  },
  {
    id: 'voice-agent',
    label: 'Voice agent',
    lede: 'The prompt the Retell agent answers with.',
    icon: 'microphone',
    plans: ALL,
    receptionist: true,
  },
  {
    // L11/L12 (2026-11-13): Google Search Console setup and the weekly job's page proposals.
    // Label W1, approved word for word; no lede of its own, so none is invented here.
    id: 'search',
    label: 'Search',
    lede: '',
    icon: 'search',
    plans: ALL,
  },
  {
    id: 'messaging',
    label: 'Messaging & A2P',
    lede: 'Register this client’s own texting brand and campaign with the carriers.',
    icon: 'chat',
    plans: A2P,
  },
  {
    id: 'portal',
    label: 'Portal',
    lede: 'Which account this client signs into the portal with.',
    icon: 'portal',
    plans: ALL,
  },
  {
    id: 'terms',
    label: 'Terms',
    lede: 'Accepted terms from a phone close, the call, and its recording.',
    icon: 'terms',
    plans: ALL,
  },
  {
    id: 'featured',
    label: 'Featured',
    lede: 'Publish this client to the agency homepage once they’ve opted in.',
    icon: 'quotes',
    plans: ALL,
  },
  {
    id: 'danger',
    label: 'Danger',
    lede: 'Tear down every resource provisioned for this client.',
    icon: 'warning',
    plans: ALL,
    danger: true,
  },
];

export function sectionsForPlan(plan: Plan, webOnly: boolean): ManageSection[] {
  return MANAGE_SECTIONS.filter((s) => s.plans.includes(plan) && !(s.receptionist && webOnly));
}

/** Resolve a URL segment to a section this client actually has. */
export function findSection(plan: Plan, webOnly: boolean, id: string): ManageSection | undefined {
  return sectionsForPlan(plan, webOnly).find((s) => s.id === id);
}

export const DEFAULT_SECTION: SectionId = 'overview';

/**
 * Section ids that were renamed, old → new, so a bookmark or an old link still lands on the
 * section. `agreement` became `terms` when the client contract became the Terms of Service (v6.0).
 */
export const RENAMED_SECTIONS: Readonly<Record<string, SectionId>> = { agreement: 'terms' };

/**
 * Where an old section URL lives now, keeping `?site=` (the enterprise site switcher), or null
 * when the segment was never renamed.
 */
export function renamedSectionHref(slug: string, section: string, site?: string | string[]): string | null {
  if (!Object.prototype.hasOwnProperty.call(RENAMED_SECTIONS, section)) return null;
  const s = Array.isArray(site) ? site[0] : site;
  const qs = s ? `?site=${encodeURIComponent(s)}` : '';
  return `/c/${slug}/manage/${RENAMED_SECTIONS[section]}${qs}`;
}
