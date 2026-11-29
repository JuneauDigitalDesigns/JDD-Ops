/**
 * Sites that must never reach provisioning (Xander, 2026-11-26/27, site builds and Promote).
 *
 * - A **trade mockup holding a lead's site build** (`_meta.mockup` + `_meta.preview.leadId`). The
 *   mockup is a reusable template with its own repo and live link; while it holds a prospect's
 *   site, an onboard.js run would push that prospect's details into the mockup's repo, portal
 *   link and env as if they were the mockup's. The prospect becomes a client through Promote,
 *   which creates their own folder, and that folder is what gets onboarded.
 * - A **client promoted before payment** (`_meta.awaitingPayment`). Provisioning spends money
 *   (a repo, a Vercel project, a number and an agent on the plans with a receptionist), so it
 *   waits for the payment. The close's conversion removes the flag when the payment clears.
 *
 * A mockup at rest (no lead) is a normal onboard.js target: that is how the mockups are made and
 * repaired.
 *
 * The console can't import from the ops root, so `console/src/lib/mockups.ts` has its own copy
 * of this predicate. `console/test/mockup-guard-parity.test.mjs` runs both on the same sites
 * and fails when they disagree.
 */

function metaOf(site) {
  return site && typeof site === 'object' && site._meta && typeof site._meta === 'object' ? site._meta : null;
}

/** Why this site must not be provisioned, or null when it may be. */
export function provisioningRefusal(site) {
  const meta = metaOf(site);
  if (!meta) return null;
  const preview = meta.preview && typeof meta.preview === 'object' ? meta.preview : null;
  if (meta.mockup && preview && typeof preview.leadId === 'string' && preview.leadId) {
    const who = typeof preview.business === 'string' && preview.business.trim() ? preview.business.trim() : 'a lead';
    return `This trade mockup holds a site build for ${who}. Promote it from the console (Build, Promote step) and onboard the promoted client instead.`;
  }
  const unpaid = meta.awaitingPayment && typeof meta.awaitingPayment === 'object' ? meta.awaitingPayment : null;
  if (unpaid) {
    return 'This client was promoted before payment and is awaiting payment. Onboard it once the payment clears.';
  }
  return null;
}

/**
 * The `_meta` keys only the console reads (console/src/lib/mockups.ts SITE_BUILD_MARKS, held equal
 * by console/test/mockup-guard-parity.test.mjs). A client repo's ContentMeta type has none of them,
 * so onboard.js drops them before it writes a repo's src/data/site.ts.
 */
export const CONSOLE_ONLY_META = ['mockup', 'preview', 'promotedFrom', 'awaitingPayment', 'lead_facts', 'generatedPalette'];

/** `content` with those keys taken out of its `_meta`. */
export function withoutConsoleOnlyMeta(content) {
  if (!content || typeof content !== 'object' || !content._meta || typeof content._meta !== 'object') return content;
  const meta = { ...content._meta };
  for (const k of CONSOLE_ONLY_META) delete meta[k];
  return { ...content, _meta: meta };
}

/** The first refusal across an intake's sites, or null. */
export function intakeProvisioningRefusal(intake) {
  const sites = Array.isArray(intake?.sites) ? intake.sites : [];
  for (const site of sites) {
    const refusal = provisioningRefusal(site);
    if (refusal) return refusal;
  }
  return null;
}
