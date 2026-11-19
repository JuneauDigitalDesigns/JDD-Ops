import { permanentRedirect } from 'next/navigation';
import { onboardHref } from '@/lib/buildSteps';

/**
 * The runbook was its own tool here until 2026-11-18. It is now step 3 of Build
 * (lib/buildSteps.ts), so an old link or bookmark lands there, with its query kept: a
 * `?phase=` still opens that phase. Permanent (308): nothing lives at this address any more.
 *
 * The onboarding gate is the build page's, which redirects a client still waiting on the agency
 * site to Manage exactly as this page used to.
 */
export default function OnboardRedirect({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: Record<string, string | string[] | undefined>;
}) {
  permanentRedirect(onboardHref(params.slug, searchParams));
}
