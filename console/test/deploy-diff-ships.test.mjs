/**
 * The deploy dialog lists what the export will write, not what the Studio holds.
 *
 * What shipped (_e2e_test_growth, commit 0334328, 2026-11-28): the Studio's phone was edited from
 * the client's Twilio number (207) 569-3204 to (407) 569-3208. The dialog and the commit message
 * listed eight changes: brand.phone, brand.phoneHref and six lines of copy. The commit changed only
 * .studio/composition.json, because the export keeps the repo's provisioned phone fields and then
 * rewrites copy quoting an old number to the shipped one. The dialog diffed the Studio's content
 * against live, before those two steps. lib/shipsAs.ts runs them first.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { shipsAs } from '../src/lib/shipsAs.ts';
import { diffContent, buildCommitMessage } from '../src/lib/deploy-diff.ts';
import { withShippedPhone } from '../src/lib/shippedPhone.ts';
import { overlayProvisionedFields, PROVISIONED_FIELDS } from '../../lib/provisioned-fields.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(path.join(here, '..', rel), 'utf8');

/** The live site.ts, as the repo holds it: the Twilio number everywhere. */
const live = {
  brand: { name: 'Crestline Heating & Air', phone: '(207) 569-3204', phoneHref: 'tel:+12075693204' },
  hero: { headline: 'Heating and cooling, done right.', secondaryCta: 'Call (207) 569-3204' },
  finalCta: { secondary: 'Or call (207) 569-3204' },
  subpages: {
    contact: {
      header: {
        sub: 'Call (207) 569-3204 or email office@crestlineheatingandair.com and tell us what is going on.',
        cta: { label: 'Call (207) 569-3204', href: 'tel:+12075693204' },
      },
      seo: { description: 'Call (207) 569-3204 or email us to book AC repair or heating service.' },
    },
  },
};

/** The Studio after the edit: (407) 569-3208 in every one of the eight fields. */
const studio = structuredClone(live);
studio.brand.phone = '(407) 569-3208';
studio.brand.phoneHref = 'tel:+14075693208';
studio.hero.secondaryCta = 'Call (407) 569-3208';
studio.finalCta.secondary = 'Or call (407) 569-3208';
studio.subpages.contact.header.sub = studio.subpages.contact.header.sub.replace('(207) 569-3204', '(407) 569-3208');
studio.subpages.contact.header.cta = { label: 'Call (407) 569-3208', href: 'tel:+14075693208' };
studio.subpages.contact.seo.description = studio.subpages.contact.seo.description.replace('(207) 569-3204', '(407) 569-3208');

const inputs = {
  provisioned: PROVISIONED_FIELDS.map((p) => ({ path: p, value: p === 'brand.phone' ? live.brand.phone : live.brand.phoneHref })),
  oldPhones: [null, '(207) 318-1838'],
};

/** The export's own two steps, in its order (api/build/export: preserveProvisioned, then withShippedPhoneInCopy). */
function asTheExportWrites(content, repo, extraOld) {
  const { content: overlaid } = overlayProvisionedFields(content, repo);
  return withShippedPhone(overlaid, [content.brand?.phone, content.brand?.phoneHref, ...extraOld]).content;
}

test('a phone edit the export keeps out lists no change and no phone in the commit', () => {
  const diff = diffContent(live, shipsAs(studio, inputs));
  assert.deepEqual(diff, [], 'the export writes site.ts unchanged, so the dialog lists nothing');
  const message = buildCommitMessage({ composition: [], content: diff, clean: false }, 'Crestline Heating & Air');
  assert.ok(!message.includes('569-3208'), message);
});

test('the projection is exactly what the export writes', () => {
  assert.deepEqual(shipsAs(studio, inputs), asTheExportWrites(studio, live, inputs.oldPhones));
});

test('a real copy change beside it is still listed, and only it', () => {
  const edited = structuredClone(studio);
  edited.hero.headline = 'Comfort you can count on.';
  const diff = diffContent(live, shipsAs(edited, inputs));
  assert.deepEqual(diff.map((c) => c.path), ['hero.headline']);
});

test('with no provisioned number a phone edit still ships and is listed', () => {
  const diff = diffContent(live, shipsAs(studio, { provisioned: [], oldPhones: [] }));
  assert.ok(diff.some((c) => c.path === 'brand.phone' && c.after?.includes('569-3208')));
  assert.equal(diff.length, 8);
});

test('the dialog and the diff route both diff the projection', () => {
  const dialog = read('src/app/c/[slug]/build/DeployDialog.tsx');
  assert.match(dialog, /diffContent\(payload\.baselineContent, shipsAs\(effective, /);
  const route = read('src/app/api/build/diff/route.ts');
  assert.match(route, /diffContent\(shippedSite, shipsAs\(body\.content \?\? \{\}, shipsAsInputs\)\)/);
  assert.match(route, /shipsAs: shipsAsInputs/);
});
