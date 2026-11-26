/**
 * The heading over a Starter site's lead forms (Xander, 2026-11-20): "It can say Tell us what you
 * need by default, but it should still be editable in the studio".
 *
 * On Starter every form heading is hero.formLabel, drawn through <E p="hero.formLabel"> so the Studio
 * edits it where it shows. It reads STARTER_FORM_HEADING (@jdd/ui) while the field is empty or still
 * a preset's own text; a heading written for the site is kept. Growth and Enterprise keep their own
 * headings and never call this.
 *
 * PRESET_FORM_LABELS is every preset's hero.formLabel, word for word
 * (console/test/starter-form-message.test.mjs keeps it equal to the presets).
 *
 * BYTE-IDENTICAL in console/src/lib and template/src/lib: catalog components import it in the Studio
 * and in every client repo, which have no console data to read the presets from.
 */
import { STARTER_FORM_HEADING } from '@/lib/LeadForm';

export const PRESET_FORM_LABELS: readonly string[] = [
  "Get a free estimate, we'll reach out same day.",
  'Book your detail.',
  "Request a first appointment, we'll follow up promptly.",
  'Tell us what is going on and we will call you right back.',
  'Get a free lawn quote, no obligation.',
  'Book same-day service, we respond within the hour.',
  'Tell us what needs cleaning.',
  'Get a free roof estimate, no obligation.',
];

/**
 * Headings a preset used to carry, still read as a preset's on a site made before the change, so a
 * Starter form there shows its own heading rather than a retired one. Car detailing's promised
 * online booking the form doesn't do (Xander, 2026-11-26: "Book your detail.").
 */
export const RETIRED_PRESET_FORM_LABELS: readonly string[] = [
  'Book your detailing session online.',
];

/** A Starter form's heading: the site's own hero.formLabel, or the default. */
export function starterFormHeading(content: unknown): string {
  const hero = content && typeof content === 'object' ? (content as { hero?: { formLabel?: unknown } }).hero : undefined;
  const label = typeof hero?.formLabel === 'string' ? hero.formLabel.trim() : '';
  return !label || PRESET_FORM_LABELS.includes(label) || RETIRED_PRESET_FORM_LABELS.includes(label) ? STARTER_FORM_HEADING : label;
}
