/**
 * The mode of a site's lead forms, from its plan. A client-repo copy of `leadModeFor` in
 * @jdd/schema (v1.45.0): catalog components run in every client repo, which has no
 * @jdd/schema dependency, so they cannot import the original.
 *
 * Email mode (no phone field, no AI-call consent box) is for the plans that never place a callback:
 * `website` and `starter`. Phone mode is an explicit Growth/Enterprise list, never "not starter",
 * so a plan this copy does not know, `website` before v1.45.0 included, can never get a consent
 * box for an AI call that will never come. A missing plan reads as phone, as it always did.
 *
 * `console/test/lead-mode-copy.test.mjs` keeps this equal to the schema's function, case by case.
 *
 * BYTE-IDENTICAL in console/src/lib and template/src/lib.
 */
export type LeadMode = 'email' | 'phone';

export function leadModeFor(plan: string | null | undefined): LeadMode {
  return plan === 'website' || plan === 'starter' ? 'email' : 'phone';
}

/**
 * Whether the site publishes the customer review funnel at /review: Pro and above (2026-12-03), so
 * never the web-only `website` plan. The export and onboard.js decide the page by the same fact;
 * this lets the footers drop their "Leave a review" link with it.
 */
export function hasReviewFunnel(plan: string | null | undefined): boolean {
  return plan !== 'website';
}
