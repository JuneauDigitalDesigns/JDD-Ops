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
 * The plans with an email form (website and Starter + AI, lib/leadMode.ts) never call back by
 * themselves, so their default is his line "Tell us what's going on and we'll get back to you."
 * (Xander, 2026-11-27). Growth and Enterprise keep the callback line.
 *
 * BYTE-IDENTICAL in console/src/lib and template/src/lib: catalog components import it in the Studio
 * and in every client repo (console/test/form-note-editable.test.mjs).
 */

import { leadModeFor } from '@/lib/leadMode';

export const FORM_NOTE_DEFAULT = "Tell us what's going on. We'll call you right back.";
/** The default on the plans whose form never places a callback (website, Starter + AI). */
export const FORM_NOTE_EMAIL_DEFAULT = "Tell us what's going on and we'll get back to you.";

/** The site's own line under the form heading, or its plan's default. */
export function formNote(content: unknown): string {
  const c = content && typeof content === 'object' ? (content as { hero?: { formNote?: unknown }; _meta?: { selectedPlan?: unknown } }) : undefined;
  const note = typeof c?.hero?.formNote === 'string' ? c.hero.formNote.trim() : '';
  if (note) return note;
  const plan = typeof c?._meta?.selectedPlan === 'string' ? c._meta.selectedPlan : null;
  return leadModeFor(plan) === 'email' ? FORM_NOTE_EMAIL_DEFAULT : FORM_NOTE_DEFAULT;
}
