/**
 * Whether the operator marked the client insured: `extensions.insured === true`, set by a tick in
 * the intake's Business step, under the License row. Anything else (missing, false, a string) is
 * not insured.
 *
 * Why it exists: the five trade footers and the HVAC hero said "Licensed & insured" beside every
 * license number, and a license number says nothing about insurance (Xander's fix, 2026-11-14).
 * Those lines now say "Licensed" and add "& insured" only when this is true.
 *
 * Read structurally: `extensions` accepts unknown keys (@jdd/schema's zod passthrough), so the
 * field needs no schema bump, and client repos' SiteContent type doesn't have to know it.
 *
 * BYTE-IDENTICAL in console/src/lib and template/src/lib (console/test/insured-claim.test.mjs).
 * No imports: catalog components use it in the Studio and in every client repo.
 */
export function isInsured(content: unknown): boolean {
  const ext = content && typeof content === 'object' ? (content as { extensions?: unknown }).extensions : undefined;
  return !!ext && typeof ext === 'object' && (ext as { insured?: unknown }).insured === true;
}
