import { PLAN_IDS } from '@jdd/schema';
import type { Plan } from './types';

/**
 * The plan a pending-onboarding record names, or an error that says so.
 *
 * An unknown plan used to read as Starter, so a paid website client (or one on a plan this console
 * has not been updated for) was shown a receptionist stack that was never going to be built. Refuse
 * it by name instead: a loud failure here is the point. Pure, so a test can run the real rule.
 */
export function pendingPlanOrThrow(slug: string, plan: string): Plan {
  if (!(PLAN_IDS as readonly string[]).includes(plan)) {
    throw new Error(
      `Pending onboarding "${slug}" names the plan "${plan}", which this console does not know. ` +
        'Update @jdd/schema, or fix the record, before opening it.',
    );
  }
  return plan as Plan;
}
