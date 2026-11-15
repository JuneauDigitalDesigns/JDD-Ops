import 'server-only';
import { readSeoCompletedRun } from '@/lib/seoProposals';
import { makeSearchConsoleWeekly } from './searchConsoleWeeklyRule';

/**
 * Needs attention › Agency: the Search Console weekly run that didn't finish. One Upstash GET of
 * the agency's completed-run marker; the rule is ./searchConsoleWeeklyRule.ts.
 */
export const searchConsoleWeekly = makeSearchConsoleWeekly(readSeoCompletedRun);
