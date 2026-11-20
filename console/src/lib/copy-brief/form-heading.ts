/**
 * The lead form's heading (hero.formLabel) never mentions a quote (Xander, 2026-11-20: "My line is
 * the default, copywriter can still write the headings but it never writes anything about a quote").
 *
 * The copywriter's prompt says so (compile.ts, the hero line), and applyGeneratedCopy refuses a
 * generated heading that mentions one anyway, so the rule can't drift with the model. A refused
 * heading is not written: the field keeps what it had, and on a Starter site an empty heading shows
 * his default, "Tell us what you need" (lib/starterForm.ts).
 *
 * "Quote" in any form, and "estimate", which on a lead form means the same promise.
 */
const QUOTE = /\b(quot(e|es|ed|ing|ation|ations)|estimates?)\b/i;

export function mentionsQuote(text: unknown): boolean {
  return typeof text === 'string' && QUOTE.test(text);
}
