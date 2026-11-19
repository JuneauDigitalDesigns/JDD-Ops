import { redirect, notFound } from 'next/navigation';
import { getClientCached } from '@/lib/clients';
import { isManageable, SLUG_RE } from '@/lib/manageSites';
import { getPendingOnboardRecord, pendingKvConfigured } from '@/lib/pendingKv';
import { getOnboardingGate } from '@/lib/onboardingGate';
import { onboardHref } from '@/lib/buildSteps';

/**
 * /c/{slug} has no screen of its own — the shell is always showing one of its tools.
 * Which one depends on where the client actually is, so opening a card from the picker
 * lands on the useful thing rather than a fixed default you'd have to click past.
 *
 * The order matches the pipeline: a provisioned client is one you maintain, an unbuilt one
 * is one you build, and everything between is mid-onboarding: Build's Onboard step.
 *
 * Account is deliberately NOT a landing target, even for a live client. Opening a client
 * usually means something needs doing to it, and Manage is where the findings are. Account
 * answers a question you go looking for, not one you arrive with.
 */
export default async function ClientIndex({ params }: { params: { slug: string } }) {
  if (!SLUG_RE.test(params.slug)) notFound();

  const ctx = await getClientCached(params.slug);

  if (!ctx) {
    // Check KV — this may be a client who paid but hasn't had their folder created yet.
    //
    // The redirect MUST happen outside the catch. redirect() signals by throwing
    // NEXT_REDIRECT, so calling it inside the try meant the catch swallowed it and fell
    // straight through to notFound() — which is why a pending client 404'd here even
    // after the shell layout learned to resolve them.
    const pending = pendingKvConfigured()
      ? await getPendingOnboardRecord(params.slug).catch(() => null)
      : null;
    if (pending) redirect(`/c/${params.slug}/manage/overview`);
    notFound();
  }

  // A client still waiting on agency-site onboarding has nothing to build or provision, so it
  // lands where the welcome email lives. Same target the pending-onboarding branch uses.
  const gate = await getOnboardingGate(ctx);
  if (!gate.onboarded) redirect(`/c/${params.slug}/manage/overview`);

  if (isManageable(ctx)) redirect(`/c/${params.slug}/manage`);
  if (!ctx.hasIntake || ctx.detectedStatus === 'needs-build') redirect(`/c/${params.slug}/build`);
  redirect(onboardHref(params.slug));
}
