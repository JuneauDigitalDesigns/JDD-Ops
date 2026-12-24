import 'server-only';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { opsRoot } from './paths';
import { getAccount } from './accountStore';
import type { ClientContext } from './types';
import type { TeardownPlan } from './teardownPlan';

/**
 * The calls PDF a leaver is owed, built from the teardown's own plan so it reads exactly what the
 * run is about to delete. The work is in jdd-ops/lib/exit/leaver-pdf.js, imported from outside the
 * app like teardownOps.ts does, because pdf-lib is jdd-ops's dependency.
 */

export interface LeaverPdf {
  bytes: Uint8Array;
  calls: number;
  inquiries: number;
  notes: string[];
}

interface LeaverPdfModule {
  buildLeaverPdf(p: {
    brandName: string;
    sites: Array<{ slug: string; name: string; siteTag: string | null; baseId: string | null; accountEmail: string | null; ingestToken: string | null }>;
    sharedWith: string[];
    baseExists: boolean | null;
    airtableApiKey: string | null;
    kvUrl: string | undefined;
    kvToken: string | undefined;
  }): Promise<LeaverPdf>;
}

export async function buildLeaverPdfFor(ctx: ClientContext, plan: TeardownPlan, airtableApiKey: string | null): Promise<LeaverPdf> {
  const url = pathToFileURL(resolve(opsRoot(), 'lib', 'exit', 'leaver-pdf.js')).href;
  const { buildLeaverPdf } = (await import(/* webpackIgnore: true */ url)) as LeaverPdfModule;

  // A client who moved down to the website plan keeps their old calls in `callHistory`; their
  // .env.local no longer names the base. An account that can't be read throws: guessing "no old
  // calls" here would leave them out of the only copy the client gets.
  const account = plan.portal.configured && plan.portal.email ? await getAccount(plan.portal.email) : null;

  return buildLeaverPdf({
    brandName: ctx.brandName,
    sites: plan.sites.map((s) => {
      const env = ctx.sites.find((c) => c.slug === s.siteSlug)?.env ?? {};
      const history = account?.sites.find((p) => p.slug === s.siteSlug)?.callHistory;
      return {
        slug: s.siteSlug,
        name: s.brandName,
        siteTag: env.AIRTABLE_SITE_TAG || null,
        baseId: env.AIRTABLE_BASE_ID || (ctx.isWebOnly ? null : plan.airtable.baseId) || history?.airtableBaseId || null,
        accountEmail: plan.portal.email ?? env.PORTAL_ACCOUNT_EMAIL ?? null,
        ingestToken: env.LEAD_INGEST_TOKEN || null,
      };
    }),
    sharedWith: plan.airtable.sharedWith,
    baseExists: plan.airtable.baseId ? plan.airtable.exists : null,
    airtableApiKey,
    kvUrl: process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL,
    kvToken: process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN,
  });
}
