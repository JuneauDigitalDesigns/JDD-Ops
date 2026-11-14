import { NextResponse } from 'next/server';
import { loadManageTarget } from '@/lib/manageSites';
import { accountEmailForSite } from '@/lib/searchProfileStore';
import { clientFacts, listSiteProposals, noReply, stageOf, summarize } from '@/lib/seoProposals';

/**
 * The count on the Search rail item (2026-11-14 mockup): pages that need JDD now. A page the
 * client paused, one whose facts arrived, and one waiting with no reply in 14 days. Read-only and
 * light: no live-site probes (the Search screen does those). Any failure counts as 0.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const target = await loadManageTarget(url.searchParams.get('slug'), url.searchParams.get('site'));
  if (!target.ok) return NextResponse.json({ count: 0 });
  try {
    const email = await accountEmailForSite(target.resolved.env);
    if (!email) return NextResponse.json({ count: 0 });
    const siteSlug = target.resolved.site.slug;
    let count = 0;
    for (const p of await listSiteProposals(email, siteSlug)) {
      const stage = await stageOf(p);
      if (stage === 'paused' || stage === 'received') count++;
      else if (stage === 'waiting' && (await noReply(p, summarize(await clientFacts(email, siteSlug, p.id))))) count++;
    }
    return NextResponse.json({ count });
  } catch {
    return NextResponse.json({ count: 0 });
  }
}
