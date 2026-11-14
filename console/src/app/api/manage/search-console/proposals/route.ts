import { NextResponse } from 'next/server';
import { loadManageTarget } from '@/lib/manageSites';
import { accountEmailForSite, readSearchProfile } from '@/lib/searchProfileStore';
import {
  clientFacts,
  factsNeeded,
  listSiteProposals,
  markLiveIfServed,
  noReply,
  readApproved,
  readSearchConsoleSettings,
  readSeoHealth,
  stageOf,
  summarize,
} from '@/lib/seoProposals';
import { readCompositionManifest } from '@/lib/composition-manifest';
import { resolveRepoRoot, repoDirFor } from '@/lib/export';

/**
 * /manage › Search's data: the nightly job's proposals for one site with their page-addition stage
 * (2026-11-14), the client's facts (counts only), what each waiting page still needs, the 14-day
 * no-reply flag, the approved list, whether Search Console is set up, and the nightly job's
 * sign-in health. Also where "Live" comes from: a page being built, received or waiting whose
 * route the last export's ledger lists, and which the live site serves, moves to live here.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const LIVE_CHECK = new Set(['building', 'received', 'waiting']);

export async function GET(req: Request) {
  const url = new URL(req.url);
  const target = await loadManageTarget(url.searchParams.get('slug'), url.searchParams.get('site'));
  if (!target.ok) return NextResponse.json({ error: target.error }, { status: target.status });
  const { resolved } = target;
  const siteSlug = resolved.site.slug;
  const approved = await readApproved(resolved.dir).catch(() => []);
  const { googleAccount } = readSearchConsoleSettings(resolved.dir);
  const empty = { property: null, verifiedAt: null, proposals: [], approved, services: [], sharedFacts: {}, health: null, googleAccount };
  const accountEmail = await accountEmailForSite(resolved.env);
  if (!accountEmail) return NextResponse.json(empty);
  try {
    const [profile, proposals, health] = await Promise.all([
      readSearchProfile(accountEmail, siteSlug),
      listSiteProposals(accountEmail, siteSlug),
      readSeoHealth().catch(() => null),
    ]);
    const manifest = (() => {
      try {
        return readCompositionManifest(repoDirFor(resolveRepoRoot(), siteSlug));
      } catch {
        return null;
      }
    })();
    const shipped = new Set((manifest?.pages ?? []).filter((pg) => pg.pageType === 'spoke').map((pg) => pg.route));

    const rows = [];
    for (const p of proposals) {
      let stage = await stageOf(p);
      const townSlug = profile?.towns.find((t) => t.name.toLowerCase() === p.town.toLowerCase())?.slug;
      const route = p.service && townSlug ? `areas/${townSlug}/${p.service}` : null;
      if (route && profile?.property && LIVE_CHECK.has(stage) && shipped.has(route)) {
        if (await markLiveIfServed(accountEmail, siteSlug, p, route, profile.property)) stage = 'live';
      }
      const facts = stage === 'waiting' || stage === 'received' || stage === 'paused' ? await clientFacts(accountEmail, siteSlug, p.id) : null;
      const summary = summarize(facts);
      rows.push({
        ...p,
        stage,
        facts: summary,
        needed: stage === 'waiting' && profile ? await factsNeeded(p, profile, facts) : null,
        noReply: await noReply({ ...p, stage }, summary),
      });
    }
    return NextResponse.json({
      property: profile?.property ?? null,
      verifiedAt: profile?.verifiedAt ?? null,
      proposals: rows,
      approved,
      // The screen names a service by its own name and says how many shared facts a pair has (W33).
      services: (profile?.services ?? []).map((s) => ({ slug: s.slug, name: s.name })),
      sharedFacts: profile?.sharedFacts ?? {},
      health: health && health.state !== 'ok' ? health : null,
      // The client's Google account from the intake (console-only), to pre-fill the owner field.
      googleAccount,
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : String(err), approved }, { status: 502 });
  }
}
