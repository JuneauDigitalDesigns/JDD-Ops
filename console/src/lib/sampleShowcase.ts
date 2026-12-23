/**
 * The demo sites: they always show stock photos and sample jobs where nothing was given (Xander,
 * 2026-12-20). The HVAC trade mockup is shown to a lead as their site to be, and the three e2e
 * test sites prove every section works, so an empty About photo, bare service cards or a missing
 * jobs section would hide what is being shown.
 *
 * Every real client keeps "Hero only, labelled" (data/image-placeholders.ts), and so does every
 * other trade mockup for now ("For now, we can just do the HVAC mockup one"). A mockup promoted
 * into a client takes the client's slug, so the client's own rule applies from its first export.
 *
 * What a demo still never gets: sample reviews (lib/sampleReviews.ts, decided 2026-11-10 after
 * e2etestgrowth served the preset's three with Review markup), a stock face as the owner, and a
 * preset's identity on a mockup holding a lead (the export's withoutPresetIdentity).
 *
 * Pure and client-safe.
 */
export const SAMPLE_SHOWCASE_MOCKUPS: readonly string[] = ['_mockup_hvac'];
export const E2E_TEST_PREFIX = '_e2e_test_';

export function showsSampleContent(slug: string | null | undefined): boolean {
  const s = typeof slug === 'string' ? slug.trim() : '';
  if (!s) return false;
  return s.startsWith(E2E_TEST_PREFIX) || SAMPLE_SHOWCASE_MOCKUPS.includes(s);
}

/**
 * An e2e test client (`_e2e_test_*`). Their sites show placeholder numbers on purpose (Xander,
 * 2026-12-22): he reaches their receptionists by calling the Twilio numbers and through the forms,
 * so the export keeps whatever number each one already ships (lib/shippedNumber.ts is for real
 * clients only).
 */
export function isE2eTestClient(slug: string | null | undefined): boolean {
  return typeof slug === 'string' && slug.trim().startsWith(E2E_TEST_PREFIX);
}
