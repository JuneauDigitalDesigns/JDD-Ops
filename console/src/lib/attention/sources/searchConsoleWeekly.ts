import { makeSearchConsoleWeekly } from './searchConsoleWeeklyRule';

/**
 * Needs attention › Agency: the Search Console weekly run that didn't finish. One Upstash GET of
 * the agency's completed-run marker; the rule is ./searchConsoleWeeklyRule.ts.
 *
 * The KV reader is imported on the first read, not when this module loads. The registry is
 * imported by the test suite (home-briefing.test.mjs) and seoProposals is server-only, so a static
 * import would make the registry unimportable outside Next. It only ever runs in /api/briefing.
 */
export const searchConsoleWeekly = makeSearchConsoleWeekly(async () =>
  (await import('@/lib/seoProposals')).readSeoCompletedRun(),
);
