/**
 * A trade mockup's sample business never reaches an order (orchestrator, 2026-11-27: "Onboard must
 * never pre-fill the order's business address, or any other order, terms or Stripe field, from a
 * mockup's sample content").
 *
 * A mockup holding a lead keeps every sample value the lead had nothing for. On the site builds
 * click-through the Order step started from the mockup's site and carried the sample address
 * "123 Main St, Your City, ST 00000" into the order, the accepted terms PDF and Stripe's billing
 * details. So:
 *   - the Order step starts from a site value only when it isn't the sample's (`realOrBlank`);
 *   - a save or a terms acceptance whose order still holds a sample value is refused
 *     (`sampleField`), as the blank it really is.
 *
 * What counts as a sample value: the mockup's saved default (`mockup-default/site.ts`), which is the
 * sample site byte for byte. Without one, every brand value the lead didn't supply
 * (`_meta.lead_facts`) is treated as sample.
 */
import { mockupPaths, readSiteFile, findMockupHolding } from './mockupStore';
import type { OrderField } from './closeOrderForm';

type Json = Record<string, unknown>;

/** The brand fields a sample business fills that an order also states. */
const SAMPLE_BRAND_PATHS = ['name', 'short', 'long', 'legalName', 'address', 'email', 'phone'] as const;

/** The order's client fields checked against the samples, in the Order step's order. */
export const SAMPLE_CHECKED_FIELDS = ['legalName', 'dba', 'address', 'contactName', 'email', 'phone'] as const satisfies readonly OrderField[];

export interface MockupSamples {
  /** Lower-cased, whitespace-collapsed. */
  text: string[];
  /** Phone numbers, digits only. */
  digits: string[];
}

const norm = (v: unknown) => (typeof v === 'string' ? v.trim().toLowerCase().replace(/\s+/g, ' ') : '');
const digitsOf = (v: unknown) => {
  const d = typeof v === 'string' ? v.replace(/\D/g, '') : '';
  return d.length === 11 && d.startsWith('1') ? d.slice(1) : d;
};

/**
 * The samples of a mockup: its saved default's brand values, or (with no default) its current
 * brand values the lead didn't supply.
 */
export function mockupSamples(defaultSite: unknown, currentSite?: unknown): MockupSamples {
  const fromDefault = defaultSite && typeof defaultSite === 'object';
  const site = (fromDefault ? defaultSite : currentSite) as Json | undefined;
  const brand = (site?.brand ?? {}) as Json;
  const leadFacts = fromDefault ? [] : (((site?._meta as Json | undefined)?.lead_facts as unknown[]) ?? []);
  const out: MockupSamples = { text: [], digits: [] };
  for (const key of SAMPLE_BRAND_PATHS) {
    if (leadFacts.includes(`brand.${key}`)) continue;
    const v = brand[key];
    if (key === 'phone') {
      const d = digitsOf(v);
      if (d.length >= 7) out.digits.push(d);
    } else if (norm(v)) out.text.push(norm(v));
  }
  return out;
}

export function isSampleValue(value: unknown, samples: MockupSamples): boolean {
  if (norm(value) && samples.text.includes(norm(value))) return true;
  const d = digitsOf(value);
  return d.length >= 7 && samples.digits.includes(d);
}

/** `value`, unless it is the mockup's sample: then nothing, for the operator to fill in. */
export function realOrBlank(value: unknown, samples: MockupSamples): string {
  return typeof value === 'string' && !isSampleValue(value, samples) ? value : '';
}

/** The first order field that still holds a sample value, or null. */
export function sampleField(client: Partial<Record<(typeof SAMPLE_CHECKED_FIELDS)[number], unknown>> | null | undefined, samples: MockupSamples): (typeof SAMPLE_CHECKED_FIELDS)[number] | null {
  if (!client) return null;
  for (const f of SAMPLE_CHECKED_FIELDS) if (isSampleValue(client[f], samples)) return f;
  return null;
}

/** The samples of the mockup `slug` (ops root `repoRoot`), read from disk. */
export async function readMockupSamples(repoRoot: string, slug: string): Promise<MockupSamples> {
  const p = mockupPaths(repoRoot, slug);
  const def = await readSiteFile(p.defaultSite).catch(() => null);
  const cur = def ? null : await readSiteFile(p.siteFile).catch(() => null);
  return mockupSamples(def?.site ?? null, cur?.site);
}

/**
 * For an order on a lead a mockup holds: the first field still holding that mockup's sample, or
 * null (no mockup holds the lead, or nothing is a sample).
 */
export async function sampleFieldForLead(repoRoot: string, leadId: string, client: Parameters<typeof sampleField>[0]): Promise<(typeof SAMPLE_CHECKED_FIELDS)[number] | null> {
  if (!leadId) return null;
  const held = await findMockupHolding(repoRoot, leadId);
  if (!held) return null;
  return sampleField(client, await readMockupSamples(repoRoot, held.slug));
}
