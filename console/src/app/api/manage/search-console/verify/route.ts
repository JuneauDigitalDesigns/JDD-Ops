import { NextResponse } from 'next/server';
import { loadManageTarget } from '@/lib/manageSites';
import { setUpSearchConsole } from '@/lib/searchConsoleSetup';

/**
 * L11: the operator's Set up button. JDD verifies a site's Google Search Console property itself,
 * lists it, submits its sitemap, adds the client's Google account as an owner when given, and
 * publishes the site's search profile for the agency's weekly job. The client grants nothing.
 *
 * Every Deploy now does the same automatically, without an owner (D1: every site is verified at
 * go-live; see verifyAfterDeploy in lib/searchConsoleSetup.ts). This button stays for adding the
 * client as an owner, and for a site whose automatic run timed out.
 *
 * The client's Google account comes from the operator (`ownerEmail`), never inferred: a portal
 * sign-in address need not be a Google account. It is passed to Google only and never written to
 * the audit log or any file.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Body = { slug?: string; site?: string; ownerEmail?: string };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  let body: Body;
  try {
    body = (await req.json()) as Body;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }
  const target = await loadManageTarget(body.slug ?? null, body.site ?? null);
  if (!target.ok) return NextResponse.json({ error: target.error }, { status: target.status });

  const ownerEmail = (body.ownerEmail ?? '').trim();
  if (ownerEmail && !EMAIL.test(ownerEmail)) {
    return NextResponse.json({ error: 'That isn’t an email address.' }, { status: 400 });
  }

  const out = await setUpSearchConsole({ target, ownerEmail: ownerEmail || null, action: 'search-console.verify' });
  if (!out.ok) {
    return NextResponse.json(
      { error: out.error, ...(out.property ? { property: out.property } : {}), ...(out.steps ? { steps: out.steps } : {}) },
      { status: out.status },
    );
  }
  return NextResponse.json({ ok: true, property: out.property, source: out.source, steps: out.steps, profile: out.profile });
}
