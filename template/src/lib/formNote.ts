/**
 * The line under a lead form's heading (Xander, 2026-11-20). It was fixed template text in each
 * component; it is now hero.formNote (@jdd/schema v1.44.0), drawn through <E p="hero.formNote"> so
 * the Studio edits it per site where it shows, on every plan. His default, word for word and the
 * same on every trade, shows while the field is empty.
 *
 * It replaced, as the default: "Tell us what's going on. We'll call you right back." (kept, now
 * editable), lawn care's "We'll call you back with a quote." and roofing's storm-claim line, which
 * promised free inspections and adjuster handling no intake supplies.
 *
 * BYTE-IDENTICAL in console/src/lib and template/src/lib: catalog components import it in the Studio
 * and in every client repo (console/test/form-note-editable.test.mjs).
 */

export const FORM_NOTE_DEFAULT = "Tell us what's going on. We'll call you right back.";

/** The site's own line under the form heading, or the default. */
export function formNote(content: unknown): string {
  const hero = content && typeof content === 'object' ? (content as { hero?: { formNote?: unknown } }).hero : undefined;
  const note = typeof hero?.formNote === 'string' ? hero.formNote.trim() : '';
  return note || FORM_NOTE_DEFAULT;
}
