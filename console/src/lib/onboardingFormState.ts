/**
 * Has the client's own onboarding form arrived from the agency site? (Xander, 2026-11-28: "We'll
 * already have some data at the end of selling and provisioning the client record for a new
 * client, but that doesn't signify that the website is ready. We need to make sure that we have
 * some kind of signal that we've actually received the onboarding information and data from the
 * client via the agency site ... surfaced in the client board and has a flag for it.")
 *
 * The one signal: the client's portal site carries `onboardingCompletedAt`. Only the agency's
 * onboarding submit route writes it (`app/api/portal/onboarding/route.ts`, `completeSiteOnboarding`),
 * at the moment the client sends the form. Nothing written at the sale or by Promote counts:
 *   - the site's `status` doesn't, since onboard.js sets it to "live" when it provisions;
 *   - the client record, the order and the promoted site.ts are all the operator's.
 *
 * Which clients are watched: those that came through the funnel, a client promoted from a trade
 * mockup (`_meta.promotedFrom`) or a converted lead (its client record has a `leadId`). Others
 * (an imported intake, a client from before the funnel) report nothing.
 *
 * It informs; it never blocks (orchestrator, 2026-11-28). Onboard and Next stay open.
 *
 * Pure, so the tests and the server reader (lib/onboardingForm.ts) share it.
 */

/** The chip, in the words the client board already uses for a client who hasn't sent the form. */
export const PENDING_ONBOARDING_LABEL = 'Pending Onboarding';
/** Its explanation, in the words the client shell already uses for the same state. */
export const WAITING_ON_FORM = 'Waiting on the client’s onboarding wizard.';

export type OnboardingFormState = 'waiting' | 'received';

export interface AccountSitesLike {
  sites: { slug: string; onboardingCompletedAt?: number | null }[];
}

export function onboardingFormState(input: {
  /** The client's slug and its sites' slugs (an enterprise client has one per site). */
  slugs: string[];
  /** `_meta.promotedFrom` is on its site.ts. */
  promoted: boolean;
  /** Its client record's `leadId`: it was converted from a lead. */
  leadId?: string | null;
  /** Its portal account, by the record's email; null when there is none yet (e.g. before payment). */
  account: AccountSitesLike | null;
}): OnboardingFormState | null {
  if (!input.promoted && !input.leadId) return null;
  const received = (input.account?.sites ?? []).some(
    (s) => input.slugs.includes(s.slug) && typeof s.onboardingCompletedAt === 'number' && s.onboardingCompletedAt > 0,
  );
  return received ? 'received' : 'waiting';
}
