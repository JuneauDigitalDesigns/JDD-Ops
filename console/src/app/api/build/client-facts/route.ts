import { NextResponse, type NextRequest } from 'next/server';
import { loadManageTarget } from '@/lib/manageSites';
import { accountEmailForSite } from '@/lib/searchProfileStore';
import { listClientFacts, decideClientFact } from '@/lib/clientFactsStore';
import { guardOnboarded } from '@/lib/onboardingGate';

/**
 * Client-sent facts for the intake (lib/client-facts.ts). GET lists the site's records; POST keeps
 * or removes one item, writing back only its status and decidedAt (lib/clientFactsStore.ts).
 * A site with no portal account, or a console with no KV, simply has none.
 */
async function accountFor(slug: string): Promise<string | null> {
  const target = await loadManageTarget(slug);
  if (!target.ok) return null;
  return accountEmailForSite(target.resolved.env);
}

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get('slug');
  if (!slug) return NextResponse.json({ error: 'bad request' }, { status: 400 });
  const email = await accountFor(slug);
  if (!email) return NextResponse.json({ records: [] });
  try {
    return NextResponse.json({ records: await listClientFacts(email, slug) });
  } catch (e) {
    return NextResponse.json({ records: [], error: e instanceof Error ? e.message : 'read failed' }, { status: 502 });
  }
}

export async function POST(req: NextRequest) {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const { slug, proposalId, kind, id, status } = b;
  if (
    typeof slug !== 'string' || typeof proposalId !== 'string' || typeof id !== 'string'
    || (kind !== 'photo' && kind !== 'review' && kind !== 'job')
    || (status !== 'accepted' && status !== 'rejected')
  ) {
    return NextResponse.json({ error: 'bad request' }, { status: 400 });
  }
  const locked = await guardOnboarded(slug);
  if (locked) return locked;
  const email = await accountFor(slug);
  if (!email) return NextResponse.json({ error: 'no portal account for this site' }, { status: 404 });
  const out = await decideClientFact({ accountEmail: email, siteSlug: slug, proposalId, kind, id, status });
  return out.ok ? NextResponse.json({ record: out.record }) : NextResponse.json({ error: out.error }, { status: out.error === 'not found' ? 404 : 409 });
}
