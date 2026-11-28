/**
 * The Studio's content as the export will actually write it, for the deploy dialog's diff.
 *
 * What happened (_e2e_test_growth, 2026-11-28): the Studio's phone was edited to (407) 569-3208.
 * The dialog listed eight changes (brand.phone, brand.phoneHref and six lines of copy quoting the
 * number), and the commit said so. The commit changed only .studio/composition.json: the export
 * kept the repo's provisioned brand.phone and brand.phoneHref (the JDD Twilio number, the line
 * that reaches /api/voice), and its copy rewrite (lib/shippedPhone.ts) then turned every quote of
 * the Studio's number back into the shipped one. site.ts came out byte for byte the same.
 *
 * The export was right, and (407) 569-3208 is not a number JDD owns. The dialog was wrong: it
 * diffed the Studio's content against live, before the two export steps that decide those fields.
 * So the diff now runs on this projection, made with the same two rules in the same order:
 *
 *   1. the provisioned fields take the repo's values (jdd-ops/lib/provisioned-fields.js
 *      overlayProvisionedFields: a value the repo has wins, an empty one is skipped);
 *   2. copy quoting an old client number takes the shipped number (withShippedPhone), where the
 *      old numbers are the Studio's own brand.phone/phoneHref and those the route supplies (the
 *      intake's and CLIENT_FORWARD_PHONE), exactly the export's oldPhones.
 *
 * The provisioned values and the extra old numbers come from /api/build/diff, which reads them
 * the way the export does. The dialog applies this locally so a revert still costs no round trip.
 *
 * CLIENT-SAFE: no Node imports.
 */
import { getPath, setPath } from '@/lib/merge';
import { withShippedPhone } from '@/lib/shippedPhone';

export interface ProvisionedValue {
  /** Dot path, one of PROVISIONED_FIELDS. */
  path: string;
  /** The repo's value; the export keeps it over the Studio's. */
  value: unknown;
}

export interface ShipsAsInputs {
  /** The repo's provisioned values, as the export's overlay reads them. Empty for a site with none. */
  provisioned: readonly ProvisionedValue[];
  /** Old client numbers the Studio doesn't hold: the intake's and CLIENT_FORWARD_PHONE. */
  oldPhones: readonly unknown[];
}

const filled = (v: unknown) => v !== undefined && v !== null && v !== '';

export function shipsAs<T>(content: T, inputs: ShipsAsInputs): T {
  const studioPhones = [
    getPath(content, 'brand.phone'),
    getPath(content, 'brand.phoneHref'),
  ];
  let out = content;
  for (const { path, value } of inputs.provisioned) {
    if (!filled(value) || getPath(out, path) === value) continue;
    out = setPath(out, path, value);
  }
  return withShippedPhone(out, [...studioPhones, ...inputs.oldPhones]).content;
}
