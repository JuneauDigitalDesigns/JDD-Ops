/**
 * Which privacy-policy sections an export shows when the client has no usable `.env.local`
 * (a client made on the console that has not been through onboard.js yet).
 *
 * Without this the policy showed every section, so a brand-new `website` client's /privacy
 * described a receptionist and AI callbacks the plan never has. The plan decides, by the same two
 * rules onboard.js provisions from:
 *   - receptionist sections unless the site is web-only (`isWebOnly`: the `website` plan, or the
 *     legacy Starter + declined);
 *   - callback sections on Growth and Enterprise only, an explicit list (never "not starter").
 *
 * A plan this does not know shows everything: a policy that over-describes is only wordy, and one
 * that hides calls a site records is false. Pure, so a test can run the real rule.
 */
export interface PrivacyFlags {
  receptionist: boolean;
  callback: boolean;
  /** False when nothing said which sections apply, so every section shows. */
  known: boolean;
}

export function privacyFlagsForExport(
  fromEnv: PrivacyFlags,
  plan: unknown,
  receptionistMode?: string | null,
): PrivacyFlags {
  if (fromEnv.known) return fromEnv;
  if (plan !== 'website' && plan !== 'starter' && plan !== 'growth' && plan !== 'enterprise') return fromEnv;
  const webOnly = plan === 'website' || (plan === 'starter' && receptionistMode === 'declined');
  const receptionist = !webOnly;
  return { receptionist, callback: receptionist && (plan === 'growth' || plan === 'enterprise'), known: true };
}
