/**
 * Whether the client's own hours say they answer around the clock: "Open 24/7", "Open 24 hours",
 * or the onboarding wizard's emergency line, "Emergency calls answered 24/7" (juneau-digital-designs
 * wizard/model.ts hoursLine, written into extensions.hours.all). The schema has no separate
 * 24-hour or emergency flag, so the hours are the only fact that can support the promise.
 *
 * Why it exists: PlumbingTrust drew a giant "24/7" on every plumbing site, whatever the client's
 * hours (Xander approved the fix, 2026-11-14). A section that promises 24/7 shows it only when this
 * is true, and leaves the promise out otherwise.
 *
 * BYTE-IDENTICAL in console/src/lib and template/src/lib (console/test/plumbing-no-invented-247.test.mjs).
 * No imports: catalog components use it in the Studio and in every client repo.
 */
const AROUND_THE_CLOCK = /\b24\/7\b|\b24 ?hours\b|\b24h\b|\baround the clock\b/i;

export function openAllHours(hours: unknown): boolean {
  if (!hours || typeof hours !== 'object' || Array.isArray(hours)) return false;
  return Object.values(hours as Record<string, unknown>).some((v) => typeof v === 'string' && AROUND_THE_CLOCK.test(v));
}
