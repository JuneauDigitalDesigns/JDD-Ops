import 'server-only';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { SiteContent } from '@jdd/schema';
import { getPath } from '@/lib/merge';
import { parseIntakeSource } from '@/lib/intake';
import { rewriteClientSchema } from '@/lib/export';
import { applyLeadPatch, suppliedAt } from '@/lib/leadCarryover';
import { leadFacts, leadSitePatch } from '@/lib/leadFacts';
import { stageLeadPhotos } from '@/lib/leadPhotos';
import type { QueuedLead } from '@/lib/leadTypes';

/**
 * Write a lead's real facts into clients/<slug>/site.ts as gap fills (lib/leadCarryover.ts), on
 * either conversion path (lib/leadConversion.ts convertLead, lib/closeConvert.ts convertPaidOrder).
 *
 * Photos are downloaded only when the site has no hero photos of its own, so running this twice
 * stages nothing twice. Only the first site of an enterprise envelope is touched: a lead is one
 * business. Never throws on a missing or unreadable file; it reports what it did.
 */
export async function carryLeadIntoClient(
  repoRoot: string,
  slug: string,
  lead: QueuedLead,
): Promise<{ ok: boolean; filled: string[]; photosStaged: number; detail?: string }> {
  const file = resolve(repoRoot, 'clients', slug, 'site.ts');
  if (!existsSync(file)) return { ok: false, filled: [], photosStaged: 0, detail: 'no site.ts' };
  const src = readFileSync(file, 'utf8');
  const parsed = await parseIntakeSource(src);
  const site = parsed?.sites?.[0] as SiteContent | undefined;
  if (!parsed || !site) return { ok: false, filled: [], photosStaged: 0, detail: 'unreadable site.ts' };
  const isIntake = /^export\s+const\s+INTAKE\b/m.test(src);

  let refs: { ref: string; alt: string }[] = [];
  const photos = leadFacts(lead).photos;
  if (photos.length && !suppliedAt('images.hero.slides', getPath(site, 'images.hero.slides'))) {
    refs = (await stageLeadPhotos(photos)).refs;
  }

  const { site: next, filled } = applyLeadPatch(site, leadSitePatch(lead, refs));
  if (!filled.length) return { ok: true, filled, photosStaged: 0 };

  const data = isIntake ? { ...parsed, sites: [next, ...parsed.sites.slice(1)] } : next;
  if (!rewriteClientSchema(repoRoot, slug, data)) return { ok: false, filled: [], photosStaged: 0, detail: 'unrecognised site.ts' };
  return { ok: true, filled, photosStaged: filled.includes('images.hero.slides') ? refs.length : 0 };
}
