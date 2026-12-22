import { NextResponse } from 'next/server';
import { getClientContext, siteDirFor } from '@/lib/clients';
import { loadIntake } from '@/lib/intake';
import { applyEnvUpdates, removeEnvKeys } from '@/lib/envFile';
import { loadTeardownOps, type StepResult } from '@/lib/teardownOps';
import { loadMakeApiKey } from '@/lib/opsSecrets';
import { appendAudit } from '@/lib/audit';
import { portalPlanOf, isLoopback } from '@/lib/portalPlanChange';
import { removeCallProfileForSite } from '@/lib/callProfileStore';
import { removeVercelEnvKeys } from '@/lib/vercelEnvRemove';
import { planEditError } from '@/lib/planChangeShared';
import {
  callHistoryFor,
  numberReleaseDate,
  publicPhoneOf,
  restoreOwnerPhone,
  VOICE_KEYS,
} from '@/lib/websiteDowngrade';
import {
  pushEnvAndRedeploy,
  schemaPathFor,
  writeCallHistoryToPortal,
  writePlanToSchema,
} from '@/lib/planChange';

/**
 * Pro → website (D7): the console half, once the change has taken effect.
 *
 * The client accepted the terms and Stripe moved them at the end of the paid period (the request
 * route), so the portal record says `website`. Only then does this run. Order matters, and each
 * step exists for a reason that cost something to learn:
 *
 *   1. The call history is written to the portal FIRST (B4). onboard.js re-running for a website
 *      site nulls the live Airtable base and agent ids, and a client who then cannot see their past
 *      calls was promised the opposite. If this write fails the whole run stops.
 *   2. The Make clone is deleted (nothing posts to it any more). The Airtable base is NEVER deleted:
 *      the portal keeps reading past calls through it. Teardown on exit still removes it.
 *   3. The owner's own line goes back on the site (`brand.phone`), because a receptionist site
 *      advertises the JDD number and the owner's line lived only in CLIENT_FORWARD_PHONE.
 *   4. The voice keys leave .env.local. onboard.js REFUSES to re-run a website site while
 *      TWILIO_NUMBER, RETELL_AGENT_ID, RETELL_LLM_ID or the Make ids are present.
 *   5. The keys leave the Vercel project (syncEnvToVercel only upserts), and the reconcile's call
 *      profile is removed, or the agency keeps alerting on a clone that no longer exists.
 *
 * Deliberately NOT done here:
 *   - The Retell agent and its LLM are KEPT, unbound from every number. Nobody has verified that
 *     deleting a Retell agent leaves its calls, and the portal plays recordings and transcripts
 *     through the agent id kept in `callHistory`. They stay until their last call is past the
 *     365-day retention; deleting them is a separate, verified step.
 *   - The Twilio number is NOT released. D7 gives the client 30 days to port it out. The route says
 *     which day it may go.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SLUG_RE = /^[A-Za-z0-9_-]+$/;
const MAKE_ZONE = 'https://us2.make.com/api/v2';

export async function POST(req: Request) {
  if (!isLoopback(req)) return NextResponse.json({ error: 'Available on localhost only.' }, { status: 403 });
  let body: { slug?: string; confirmSlug?: string };
  try {
    body = (await req.json()) as { slug?: string; confirmSlug?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }
  const slug = (body.slug ?? '').trim();
  if (!SLUG_RE.test(slug)) return NextResponse.json({ error: 'Invalid client slug.' }, { status: 400 });
  if ((body.confirmSlug ?? '').trim() !== slug) {
    return NextResponse.json({ error: 'Confirmation slug does not match.' }, { status: 400 });
  }

  const ctx = await getClientContext(slug);
  if (!ctx) return NextResponse.json({ error: `No client at clients/${slug}.` }, { status: 404 });
  const blocked = planEditError(ctx, 'website');
  if (blocked) return NextResponse.json({ error: blocked }, { status: 400 });

  const site = ctx.sites[0];
  const env = site.env as Record<string, string | undefined>;

  // Only once the downgrade has landed on the portal record.
  const portalPlan = await portalPlanOf(env.CLERK_USER_ID, site.slug);
  if (portalPlan !== 'website') {
    return NextResponse.json(
      {
        error: `The downgrade hasn't taken effect yet: the portal record says ${portalPlan ?? 'nothing'}, not website. Request it first; run this once their paid period has ended.`,
      },
      { status: 409 },
    );
  }

  const { repoRoot, file, exists } = schemaPathFor(slug);
  if (!exists) return NextResponse.json({ error: `No site.ts at clients/${slug}.` }, { status: 404 });
  const intake = await loadIntake(file);
  if (!intake?.sites?.length) return NextResponse.json({ error: 'Could not parse site.ts.' }, { status: 422 });

  // The owner's line must exist before anything is torn down, or the site would be left advertising
  // a number nothing answers.
  const restored = restoreOwnerPhone(intake.sites[0] as { brand?: Record<string, unknown> }, publicPhoneOf(env as Record<string, string | undefined>));
  if (!restored) {
    return NextResponse.json(
      { error: 'CLIENT_FORWARD_PHONE is missing or is not a US number, so the owner’s own line cannot be put back on the site. Fix it in Environment first.' },
      { status: 409 },
    );
  }

  const steps: StepResult[] = [];
  const effectiveAt = Date.now();

  // ── 1. Past calls, before any live id goes ────────────────────────────────
  const history = callHistoryFor(env, effectiveAt);
  const kept = await writeCallHistoryToPortal(site.slug, env.CLERK_USER_ID, history);
  if (!kept.ok) {
    return NextResponse.json(
      { error: `Past calls could not be recorded on the portal, so nothing was changed. ${kept.note ?? ''}`.trim() },
      { status: 502 },
    );
  }

  // ── 2. The Make clone ─────────────────────────────────────────────────────
  const scenarioId = env.MAKE_POST_CALL_SCENARIO_ID || env.MAKE_SCENARIO_ID;
  if (scenarioId) {
    const ops = await loadTeardownOps();
    steps.push(
      await ops.stopAndDeleteMakeScenario({ apiKey: loadMakeApiKey() ?? undefined, zone: MAKE_ZONE, scenarioId }),
    );
  }

  // ── 3. site.ts: plan, and the owner's line back ───────────────────────────
  intake.sites[0] = restored as typeof intake.sites[0];
  const shape = writePlanToSchema(repoRoot, file, slug, intake, 'website');
  if (!shape) return NextResponse.json({ error: 'Unrecognized site.ts shape.' }, { status: 422 });

  // ── 4. .env.local ─────────────────────────────────────────────────────────
  const dir = siteDirFor(slug, 1, 0);
  const releasedNumber = env.TWILIO_NUMBER ?? null;
  applyEnvUpdates(dir, { LEAD_CALLBACK: 'off' });
  const cleared = removeEnvKeys(dir, VOICE_KEYS);

  // ── 5. Vercel, and the reconcile ──────────────────────────────────────────
  const vercelKeys = await removeVercelEnvKeys(site.slug, VOICE_KEYS);
  const profile = await removeCallProfileForSite(env, site.slug).catch((e) => ({
    removed: false,
    reason: e instanceof Error ? e.message : 'failed',
  }));
  const envPush = await pushEnvAndRedeploy({ siteSlug: site.slug, dir, brandName: ctx.brandName });

  const failed = steps.filter((s) => s.outcome === 'failed');
  const releaseOn = numberReleaseDate(effectiveAt);
  appendAudit({
    slug,
    siteSlug: site.slug,
    action: 'plan.downgrade.website',
    ok: failed.length === 0 && vercelKeys.failed.length === 0,
    summary: `Plan starter → website for ${ctx.brandName}. Call history kept, Airtable base kept, Retell agent kept unbound, number kept until ${releaseOn}`,
    detail: {
      shape,
      cleared,
      vercelRemoved: vercelKeys.removed,
      vercelFailed: vercelKeys.failed,
      callProfileRemoved: profile.removed,
      steps: steps.map((s) => ({ resource: s.resource, outcome: s.outcome, message: s.message })),
      airtableKept: env.AIRTABLE_BASE_ID ?? null,
      agentKept: env.RETELL_AGENT_ID ?? null,
    },
  });

  return NextResponse.json({
    ok: true,
    plan: 'website',
    steps,
    clearedKeys: cleared,
    vercel: vercelKeys,
    callProfile: profile,
    callHistory: history ? { airtableBaseId: history.airtableBaseId, kept: true } : null,
    ...envPush,
    kept: {
      airtableBase: env.AIRTABLE_BASE_ID ?? null,
      retellAgent: env.RETELL_AGENT_ID ?? null,
      note: 'The Airtable base and the Retell agent and LLM are kept so past calls stay readable. Delete the agent only once it is verified that deleting it leaves its calls, or after its last call is past 365 days.',
    },
    twilioNumber: releasedNumber
      ? { number: releasedNumber, releaseOn, note: `Not released. The client has 30 days to port it out; release it in Twilio on or after ${releaseOn}.` }
      : null,
    note: 'Downgraded to the website plan. Re-run onboarding for this client: it will now accept the site without voice keys.',
  });
}
