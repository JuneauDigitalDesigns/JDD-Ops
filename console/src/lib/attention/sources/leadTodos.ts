import { makeLeadTodos } from './leadTodosRule';

/**
 * Needs attention › Agency: every lead with open tasks, longest unopened To do tab first.
 * One read of the lead store; the rule is ./leadTodosRule.ts.
 *
 * The lead store is imported on the first read, not when this module loads: the registry is
 * imported by the test suite under plain node, and the store's KV client belongs to the server. It
 * only ever runs in /api/briefing. A store that isn't set up throws, so the list says "Couldn’t
 * check lead tasks" rather than an all-clear it never checked.
 */
export const leadTodos = makeLeadTodos(async () => {
  const { leadQueueConfigured, listLeads } = await import('@/lib/leadQueue');
  if (!leadQueueConfigured()) throw new Error('Lead queue not configured');
  return listLeads();
});
