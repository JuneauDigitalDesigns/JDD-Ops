import 'server-only';
import { awaitingPaymentOf, promotedFromOf } from './mockups';
import { cache } from 'react';
import { existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { isWebOnly, samePhone, type PortalSite } from '@jdd/schema';
import { clientsDir, clientDir } from './paths';
import { loadIntake, readEnvLocal, type RawSite } from './intake';
import type { ClientContext, ClientStatus, SiteInfo } from './types';

// Slug + dir conventions mirror onboard.js (single site = baseSlug; enterprise = baseSlug-N
// with each site under clients/{baseSlug}/site-N).
function siteSlugFor(baseSlug: string, count: number, i: number): string {
  return count === 1 ? baseSlug : `${baseSlug}-${i + 1}`;
}
/** Absolute folder for one provisioning site. Exported so /manage can locate its .env.local. */
export function siteDirFor(baseSlug: string, count: number, i: number): string {
  return count === 1 ? clientDir(baseSlug) : resolve(clientDir(baseSlug), `site-${i + 1}`);
}

function missingFor(site: RawSite): string[] {
  return site?._meta?.missing_fields ?? site?._meta?.missingFields ?? [];
}

function buildSiteInfo(baseSlug: string, count: number, i: number, site: RawSite): SiteInfo {
  const slug = siteSlugFor(baseSlug, count, i);
  const dir = siteDirFor(baseSlug, count, i);
  const env = readEnvLocal(dir);
  return {
    slug,
    brandName: site?.brand?.name ?? slug,
    brandShort: site?.brand?.short ?? null,
    canonical: site?.seo?.canonical ?? null,
    repoBuilt: existsSync(resolve(dir, 'repo')),
    env,
    missingFields: missingFor(site),
    accent: site?.brand?.palette?.accent ?? null,
    // The number the SITE advertises, which is not necessarily the number that was bought.
    // Surfaced so restingPhases can tell "number provisioned" from "number published" —
    // onboard.js swaps brand.phone to the Twilio number only after the purchase, and for a
    // long time it never did, leaving every caller bypassing /api/voice.
    brandPhone: site?.brand?.phone ?? null,
    // samePhone normalizes both sides through toE164, so a formatting difference between
    // site.ts and .env.local is not mistaken for a different line. Compared here rather than in
    // run-plan.ts so that module stays loadable by the tsx test runner — see SiteInfo.
    numberPublished: Boolean(env.TWILIO_NUMBER) && samePhone(site?.brand?.phone ?? null, env.TWILIO_NUMBER),
  };
}

// Gated on web-only, not on plan: a Starter WITH a receptionist provisions the full voice stack
// like Growth, so the only site that is "provisioned" on a Vercel project alone is a declined one.
function isProvisioned(webOnly: boolean, s: SiteInfo): boolean {
  if (webOnly) return Boolean(s.env.VERCEL_PROJECT_NAME);
  return Boolean(s.env.RETELL_AGENT_ID && s.env.TWILIO_NUMBER && s.env.AIRTABLE_BASE_ID);
}

function isCallbackWired(webOnly: boolean, s: SiteInfo): boolean {
  if (webOnly) return true; // web-only has no Make scenario
  return Boolean(s.env.RETELL_POST_CALL_WEBHOOK_URL); // set by onboard.js after the clone
}

function deriveStatus(webOnly: boolean, sites: SiteInfo[]): ClientStatus {
  if (sites.some((s) => !s.repoBuilt)) return 'needs-build';
  if (!sites.every((s) => isProvisioned(webOnly, s))) return 'ready';
  if (!sites.every((s) => isCallbackWired(webOnly, s))) return 'provisioned';
  return 'portal-pending';
}

/** Build the full client context for one base slug (or null if there's no such client). */
export async function getClientContext(baseSlug: string): Promise<ClientContext | null> {
  // No folder, no client. The stub below is for a client folder that exists but has no
  // readable site.ts yet; without this check it also answered for slugs that were simply
  // made up, which let /c/{anything} render a plausible-looking shell for a client that
  // does not exist. listClientContexts only ever passes real directory names, so this
  // guard is for the by-slug callers (the client shell and the manage routes).
  if (!existsSync(clientDir(baseSlug))) return null;

  const schemaAbs = resolve(clientDir(baseSlug), 'site.ts');
  const intake = await loadIntake(schemaAbs);
  const hasIntake = Boolean(intake);

  if (!intake) {
    // Folder exists but no readable site.ts — surface it as an unknown/needs-build stub.
    const repoBuilt = existsSync(resolve(clientDir(baseSlug), 'repo'));
    return {
      slug: baseSlug,
      plan: 'growth',
      brandName: baseSlug,
      isEnterprise: false,
      repoBuilt,
      detectedStatus: repoBuilt ? 'ready' : 'needs-build',
      schemaPath: `clients/${baseSlug}/site.ts`,
      hasIntake: false,
      sites: [],
      isWebOnly: false,
      receptionistModeVerified: false,
    };
  }

  const plan = intake.plan;
  const mode = intake.receptionistMode;
  // One definition of the rule, shared with onboard.js and the agency app. The cast supplies the
  // only two fields isWebOnly reads; PortalSite's other required fields are irrelevant here.
  const webOnly = isWebOnly({ plan, receptionistMode: mode } as PortalSite);
  const count = intake.sites.length;
  const sites = intake.sites.map((site, i) => buildSiteInfo(baseSlug, count, i, site));
  const isEnterprise = plan === 'enterprise' || count > 1;

  // A custom site we only manage (not a JDD-template build). It's already deployed elsewhere, so
  // it has no local repo/ and deriveStatus would wrongly call it 'needs-build'; report it 'live'
  // and let the Environment/Deployments sections refuse to push env or redeploy it.
  const externalManaged = intake.sites.some((s) => Boolean(s?._meta?.externalManaged));

  return {
    slug: baseSlug,
    plan,
    brandName: sites[0]?.brandName ?? baseSlug,
    isEnterprise,
    repoBuilt: sites.every((s) => s.repoBuilt),
    detectedStatus: externalManaged ? 'live' : deriveStatus(webOnly, sites),
    schemaPath: `clients/${baseSlug}/site.ts`,
    hasIntake,
    sites,
    receptionistMode: mode,
    ...(intake.webAddressManager ? { webAddressManager: intake.webAddressManager } : {}),
    isWebOnly: webOnly,
    // The website plan states the receptionist by being the plan, so it is never "unverified".
    receptionistModeVerified: mode != null || plan === 'website',
    externalManaged,
    awaitingPayment: awaitingPaymentOf(intake.sites[0]),
    promotedFromMockup: Boolean(promotedFromOf(intake.sites[0])),
  };
}

/**
 * Per-request memo of getClientContext.
 *
 * The /c/[slug] shell layout and the tool page beneath it are separate server components
 * with no way to pass props between them. Without this, every navigation inside a client
 * re-reads and re-parses site.ts once per component.
 */
export const getClientCached = cache(
  async (slug: string): Promise<ClientContext | null> => getClientContext(slug),
);

/**
 * Folders whose name starts with `_` are test fixtures, not clients — the `_e2e*` set the
 * provisioning tests run against.
 */
export function isFixtureSlug(slug: string): boolean {
  return slug.startsWith('_');
}

/**
 * List every client folder under clients/.
 *
 * Dotfiles are always skipped; `_`-prefixed fixtures are skipped unless asked for, so the
 * client index isn't mostly test data. (This docstring used to claim fixtures were hidden
 * while the filter only excluded dotfiles — they have been showing up in every roster.)
 *
 * getClientContext() deliberately does NOT apply this: a fixture stays openable by URL, so
 * /c/_e2e-starter works whether or not the index is showing it.
 */
/** How many `_`-prefixed test-client folders exist, so a roster hiding them can say so. */
export function countFixtureFolders(): number {
  const dir = clientsDir();
  if (!existsSync(dir)) return 0;
  return readdirSync(dir, { withFileTypes: true }).filter((d) => d.isDirectory() && isFixtureSlug(d.name)).length;
}

export async function listClientContexts(
  { includeFixtures = false }: { includeFixtures?: boolean } = {},
): Promise<ClientContext[]> {
  const dir = clientsDir();
  if (!existsSync(dir)) return [];
  const slugs = readdirSync(dir, { withFileTypes: true })
    .filter(
      (d) => d.isDirectory() && !d.name.startsWith('.') && (includeFixtures || !isFixtureSlug(d.name)),
    )
    .map((d) => d.name)
    .sort();

  const out: ClientContext[] = [];
  for (const slug of slugs) {
    const ctx = await getClientContext(slug);
    if (ctx) out.push(ctx);
  }
  return out;
}
