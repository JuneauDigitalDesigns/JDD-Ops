/**
 * The /clients roster's tabs (Xander, 2026-11-27): one per plan, then Test clients.
 *
 *   | tab          | holds                                                                   |
 *   | ------------ | ----------------------------------------------------------------------- |
 *   | `website`    | the website plan, AND the legacy web-only shape (`starter` + declined)   |
 *   | `starter`    | Starter + AI Receptionist                                               |
 *   | `growth`     | Growth                                                                  |
 *   | `enterprise` | Enterprise                                                              |
 *   | `test`       | `_`-prefixed folders (`_e2e_test_*`) that aren't a trade mockup         |
 *
 * Trade mockups (`_mockup_*`) are in no tab: they live in the Site builds drawer.
 *
 * The legacy shape goes under Starter through `isWebOnly`, the one definition of "web-only" across
 * the stack, never through the plan id: a `starter` client who declined the receptionist was sold
 * the site alone, which is what the website plan is now.
 *
 * Tab names come from PLAN_LABELS, never from the id. A plan this version doesn't know is in no
 * plan tab (nothing here defaults to Starter): it goes to `other`, which the page shows only when
 * something is in it.
 *
 * Searching is across every tab: `searchAcrossTabs` ranks every match wherever it lives and says
 * which tab it is on. Pure and client-safe.
 */
import { PLAN_LABELS, isWebOnly } from '@jdd/schema';
import { isMockupSlug } from './mockups';

export const PLAN_TABS = ['website', 'starter', 'growth', 'enterprise'] as const;
export type PlanTab = (typeof PLAN_TABS)[number];
export type ClientTab = PlanTab | 'test' | 'other';

/** The tabs in order. `other` last, shown only when it holds something. */
export const CLIENT_TABS: readonly ClientTab[] = [...PLAN_TABS, 'test', 'other'];

export const TEST_TAB_LABEL = 'Test clients';
export const OTHER_TAB_LABEL = 'Other';

export function tabLabel(tab: ClientTab): string {
  if (tab === 'test') return TEST_TAB_LABEL;
  if (tab === 'other') return OTHER_TAB_LABEL;
  return PLAN_LABELS[tab].name;
}

/** What the grouping reads off any roster entry (a client, a signup, a pending onboarding). */
export interface TabSubject {
  slug: string;
  plan: string;
  receptionistMode?: string | null;
}

const isPlanTab = (plan: string): plan is PlanTab => (PLAN_TABS as readonly string[]).includes(plan);

/** Which tab an entry belongs on, or null for a trade mockup (the drawer holds those). */
export function tabFor(entry: TabSubject): ClientTab | null {
  if (isMockupSlug(entry.slug)) return null;
  if (entry.slug.startsWith('_')) return 'test';
  if (!isPlanTab(entry.plan)) return 'other';
  // Web-only reads plan + receptionistMode; the cast is the schema's own shape for those two.
  if (isWebOnly({ plan: entry.plan, receptionistMode: entry.receptionistMode ?? undefined } as Parameters<typeof isWebOnly>[0])) {
    return 'website';
  }
  return entry.plan;
}

/** How many entries each tab holds. Every tab is present, at 0 when empty. */
export function countByTab<T extends TabSubject>(entries: readonly T[]): Record<ClientTab, number> {
  const out = Object.fromEntries(CLIENT_TABS.map((t) => [t, 0])) as Record<ClientTab, number>;
  for (const e of entries) {
    const tab = tabFor(e);
    if (tab) out[tab] += 1;
  }
  return out;
}

/** The tabs to draw: every plan tab and Test clients always, Other only when it holds something. */
export function visibleTabs(counts: Record<ClientTab, number>): ClientTab[] {
  return CLIENT_TABS.filter((t) => t !== 'other' || counts.other > 0);
}

/** Case-insensitive substring match on display name or slug. An empty query matches everything. */
export function matchesQuery(name: string, slug: string, q: string): boolean {
  if (!q) return true;
  return name.toLowerCase().includes(q) || slug.toLowerCase().includes(q);
}

/** 0 = name or slug starts with the query, 1 = it only contains it. Lower ranks higher. */
export function matchRank(name: string, slug: string, q: string): number {
  return name.toLowerCase().startsWith(q) || slug.toLowerCase().startsWith(q) ? 0 : 1;
}

export interface SearchHit<T> {
  entry: T;
  tab: ClientTab;
}

/**
 * Every entry matching the query, from every tab, ranked: starts-with before contains, then name.
 * The active tab plays no part, so a client is found wherever it is filed. Mockups never match
 * (they're in the drawer). An empty query returns nothing: with no query the page shows the tab.
 */
export function searchAcrossTabs<T extends TabSubject & { name: string }>(entries: readonly T[], query: string): SearchHit<T>[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const hits: SearchHit<T>[] = [];
  for (const entry of entries) {
    const tab = tabFor(entry);
    if (tab && matchesQuery(entry.name, entry.slug, q)) hits.push({ entry, tab });
  }
  return hits.sort(
    (a, b) =>
      matchRank(a.entry.name, a.entry.slug, q) - matchRank(b.entry.name, b.entry.slug, q) ||
      a.entry.name.localeCompare(b.entry.name),
  );
}

/** Hits per tab, for the counts the tab strip shows while searching. */
export function hitsByTab<T>(hits: readonly SearchHit<T>[]): Record<ClientTab, number> {
  const out = Object.fromEntries(CLIENT_TABS.map((t) => [t, 0])) as Record<ClientTab, number>;
  for (const h of hits) out[h.tab] += 1;
  return out;
}
