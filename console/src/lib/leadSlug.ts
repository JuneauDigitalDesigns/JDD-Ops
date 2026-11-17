/**
 * The address of a lead's site preview in its own tab: /leads/live/{slug} (Xander, 2026-11-18).
 *
 * The slug is the business name, lowercase, spaces to hyphens, other punctuation stripped and
 * repeated hyphens collapsed: "Rivera Heating & Air" → "rivera-heating-air".
 *
 * Two leads with the same name never share an address, and an address never shows the wrong lead:
 *   - a name only one lead has: the plain slug;
 *   - a name several leads share: each gets the plain slug plus "-" and the first six characters of
 *     its own id. The suffix comes from the lead itself, so it never moves to another lead when one
 *     is deleted or a new one arrives;
 *   - the plain slug of a shared name doesn't guess: it lists the leads that share it;
 *   - the suffixed form always resolves to its own lead, even after the name stops being shared, so
 *     an old tab keeps showing the lead it was opened for.
 *
 * Pure and client-safe: the board computes the address, and the route resolves it.
 */

import type { QueuedLead } from './leadTypes';

type Named = Pick<QueuedLead, 'id' | 'businessName'>;

/** "Rivera Heating & Air" → "rivera-heating-air". A name with nothing left is "lead". */
export function baseSlug(name: string | null | undefined): string {
  const s = String(name ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // accents: "Café" → "cafe"
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return s || 'lead';
}

/** The lead's own six-character suffix: from its id, so it stays the lead's for good. */
export const idSuffix = (id: string) => String(id).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 6) || 'x';

/** Every lead's address: the plain slug when its name is its own, the suffixed one when it's shared. */
export function leadSlugs(leads: Named[]): Map<string, string> {
  const count = new Map<string, number>();
  for (const l of leads) count.set(baseSlug(l.businessName), (count.get(baseSlug(l.businessName)) ?? 0) + 1);
  const out = new Map<string, string>();
  for (const l of leads) {
    const b = baseSlug(l.businessName);
    out.set(l.id, (count.get(b) ?? 0) > 1 ? `${b}-${idSuffix(l.id)}` : b);
  }
  return out;
}

export type SlugMatch<L> = { kind: 'lead'; lead: L } | { kind: 'shared'; leads: L[]; slug: string } | { kind: 'none' };

/** What an address shows. Never a guess: a shared plain slug lists its leads instead. */
export function resolveLeadSlug<L extends Named>(leads: L[], slug: string): SlugMatch<L> {
  const want = String(slug ?? '').toLowerCase();
  if (!want) return { kind: 'none' };
  // A lead's suffixed form, or a name that is exactly this slug. When more than one lead answers to
  // it (a shared name, or a business literally named like another's suffixed address), list them all.
  const suffixed = leads.filter((l) => `${baseSlug(l.businessName)}-${idSuffix(l.id)}` === want);
  const plain = leads.filter((l) => baseSlug(l.businessName) === want && !suffixed.includes(l));
  const all = [...suffixed, ...plain];
  if (all.length === 1) return { kind: 'lead', lead: all[0] };
  if (all.length > 1) return { kind: 'shared', leads: all, slug: want };
  return { kind: 'none' };
}

/** The tab's address for a lead. */
export const previewHref = (slug: string) => `/leads/live/${encodeURIComponent(slug)}`;
