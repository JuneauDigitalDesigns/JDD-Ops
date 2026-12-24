/**
 * The rules behind `trialHold.ts`, pure so the test runs them (14-day free trial, 2026-12-03).
 */

/** The filings Twilio charges for. The profile and trust bundle submissions are free. */
export const PAID_FILINGS = new Set(['brand.register', 'campaign.create']);

export const TRIAL_FILING_HOLD = 'Free trial: this filing waits for the first payment.';
export const TRIAL_PROVISIONING_HOLD = "Free trial billing hasn't started. Use Start trial billing on the close, then provision.";

/** For a trial started on the website: no close wizard to press a button in, and the agency retries. */
export const SITE_TRIAL_PROVISIONING_HOLD = "Free trial billing hasn't started yet. It retries every hour. Provision once it has started.";

/** The agency's `trial` on `GET /api/ops/orders/:id` (`app/lib/trial-billing.ts` there). */
export interface OrderTrialView {
  days: number;
  onboardingSubmittedAt: number | null;
  startedAt: number | null;
  endsAt: number | null;
  subscriptionId: string | null;
  needsStart: boolean;
}

/**
 * Paid filings for a trial client wait for the first charge. "Gone through" is Stripe's `active`:
 * a trial subscription is `trialing` before day 14, `active` once the first invoice is paid, and
 * `past_due` / `unpaid` when it failed.
 */
export function trialFilingDecision(input: { step: string; trial: boolean; subscriptionStatus: string | null }): string | null {
  if (!input.trial || !PAID_FILINGS.has(input.step)) return null;
  return input.subscriptionStatus === 'active' ? null : TRIAL_FILING_HOLD;
}

/**
 * Real provisioning for a trial client waits for the trial's subscription: without it, nothing
 * would ever charge them. A view that couldn't be read holds too, since this is a trial client.
 */
export function trialProvisioningDecision(view: OrderTrialView | null, hold: string = TRIAL_PROVISIONING_HOLD): string | null {
  return view?.subscriptionId ? null : hold;
}
