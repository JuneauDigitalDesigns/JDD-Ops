// A real client's site never ships a placeholder phone number (2026-12-22).
//
// The case, _e2e_test_growth, client repo commit b58cb37 (2026-12-10): a Studio export replaced the
// Twilio number (207) 569-3204 with the placeholder (407) 555-5555 in brand.phone, the call link and
// six lines of copy. The export's provisioned overlay carried brand.phone from the repo's own site.ts,
// so a repo whose snapshot was unreadable let the Studio's number through, and a repo holding a
// placeholder kept it on every export after. On a real client every caller dials a number nobody
// answers, and nothing reports an error.
//
// The fix (lib/shippedNumber.ts): a real client's number comes from its source of truth, TWILIO_NUMBER
// for a client with a receptionist and the intake's own number for a web-only client, and a 555 number
// never counts. The e2e test clients keep their placeholders on purpose (Xander, 2026-12-22), so the
// export leaves them on the old overlay.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import {
  applyShippedNumber,
  decideShippedNumber,
  isPlaceholderPhone,
  placeholderPhonesIn,
} from '../src/lib/shippedNumber.ts';
import { withShippedPhone } from '../src/lib/shippedPhone.ts';
import { isE2eTestClient } from '../src/lib/sampleShowcase.ts';
import { overlayProvisionedFields } from '../../lib/provisioned-fields.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');

const PLACEHOLDER = '(407) 555-5555';
const TWILIO_E164 = '+12075693204';
const TWILIO = '(207) 569-3204';
const OWNER = '(207) 318-1838';

/** The content b58cb37 shipped: the placeholder in brand.phone, the call link and the copy. */
const placeholderContent = () => ({
  brand: { name: 'Crestline Heating & Air', phone: PLACEHOLDER, phoneHref: 'tel:+14075555555' },
  hero: { secondaryCta: `Call ${PLACEHOLDER}` },
  finalCta: { secondary: `Or call ${PLACEHOLDER}` },
  subpages: {
    contact: {
      header: {
        sub: `Call ${PLACEHOLDER} or email office@example.com and tell us what the system is doing.`,
        cta: { label: `Call ${PLACEHOLDER}`, href: 'tel:+14075555555' },
      },
      seo: { description: `Call ${PLACEHOLDER} or email us to book AC repair in Orlando.` },
    },
  },
});

/** The export's chain for a real client, in its order: the number, then the copy rewrite. */
function shipRealClient(studio, inputs) {
  const studioPhones = [studio.brand?.phone, studio.brand?.phoneHref];
  const step1 = applyShippedNumber(studio, inputs);
  const { content } = withShippedPhone(step1.content, [...studioPhones, inputs.intakePhone, ...step1.oldPhones]);
  return { content, steps: step1.steps, decision: step1.decision };
}

test('a real client whose repo holds (407) 555-5555 ships its Twilio number (207) 569-3204 everywhere', () => {
  const repo = placeholderContent();
  const { content, steps } = shipRealClient(placeholderContent(), {
    receptionist: true,
    twilioNumber: TWILIO_E164,
    intakePhone: OWNER,
    repoPhone: repo.brand.phone,
    repoPhoneHref: repo.brand.phoneHref,
  });

  assert.equal(content.brand.phone, TWILIO);
  assert.equal(content.brand.phoneHref, `tel:${TWILIO_E164}`);
  assert.equal(content.hero.secondaryCta, `Call ${TWILIO}`);
  assert.equal(content.finalCta.secondary, `Or call ${TWILIO}`);
  assert.equal(content.subpages.contact.header.cta.label, `Call ${TWILIO}`);
  assert.equal(content.subpages.contact.header.cta.href, `tel:${TWILIO_E164}`);
  assert.match(content.subpages.contact.header.sub, /^Call \(207\) 569-3204 or email/);
  assert.match(content.subpages.contact.seo.description, /^Call \(207\) 569-3204 or email/);
  assert.deepEqual(placeholderPhonesIn(content), [], 'no placeholder is left anywhere on the site');
  assert.doesNotMatch(JSON.stringify(content), /555/);

  // The env and the repo disagree: the env wins, and the export says so in one plain line.
  assert.equal(steps.length, 1);
  assert.match(steps[0], /\(407\) 555-5555 \(a placeholder\)/);
  assert.match(steps[0], /\(207\) 569-3204, the client's Twilio number in \.env\.local/);
});

test('the 2026-12-10 path: no readable snapshot of the repo still ships the Twilio number', () => {
  // readRepoSiteContent returned null (missing or unreadable site.ts): the old overlay was a no-op
  // and the Studio's placeholder shipped.
  const legacy = overlayProvisionedFields(placeholderContent(), null);
  assert.equal(legacy.content.brand.phone, PLACEHOLDER, 'the old overlay lets the Studio value through');

  const { content } = shipRealClient(placeholderContent(), {
    receptionist: true,
    twilioNumber: TWILIO_E164,
    intakePhone: OWNER,
    repoPhone: undefined,
  });
  assert.equal(content.brand.phone, TWILIO);
  assert.deepEqual(placeholderPhonesIn(content), []);
});

test('an e2e test client keeps its placeholder: the export leaves it on the overlay', () => {
  // All three ship a placeholder on purpose (2026-12-22): growth and starter (407) 555-5555, website
  // (407) 555-0148. The overlay carries each one's repo number, whatever the Studio holds.
  for (const [slug, shipped, href] of [
    ['_e2e_test_growth', '(407) 555-5555', 'tel:+14075555555'],
    ['_e2e_test_starter', '(407) 555-5555', 'tel:+14075555555'],
    ['_e2e_test_website', '(407) 555-0148', 'tel:+14075550148'],
  ]) {
    assert.equal(isE2eTestClient(slug), true, slug);
    const kept = overlayProvisionedFields({ brand: { phone: OWNER, phoneHref: 'tel:+12073181838' } }, { brand: { phone: shipped, phoneHref: href } });
    assert.equal(kept.content.brand.phone, shipped, slug);
    assert.equal(kept.content.brand.phoneHref, href, slug);
  }
  assert.equal(isE2eTestClient('crestline_heating'), false);
  assert.equal(isE2eTestClient('_mockup_hvac'), false);

  // What the export does for them: the repo's shipped number is carried, unchanged.
  const repo = placeholderContent();
  const { content } = overlayProvisionedFields({ ...placeholderContent(), brand: { ...repo.brand, phone: OWNER, phoneHref: 'tel:+12073181838' } }, repo);
  assert.equal(content.brand.phone, PLACEHOLDER);
  assert.equal(content.brand.phoneHref, 'tel:+14075555555');

  // And the route gates the new rule on exactly that.
  const route = read('src/app/api/build/export/route.ts');
  assert.match(route, /const realClient = mockupSession === undefined && !isE2eTestClient\(slug\);/);
  assert.match(route, /if \(realClient\) \{\s*const shipped = applyShippedNumber\(c,/);
  assert.match(route, /const noPlaceholderNumber = \(c: SiteContent\): void => \{\s*if \(!realClient\) return;/);
  // Every branch runs the placeholder guard on what it built, before writing it.
  const guarded = route.match(/const shipped = withoutSampleReviews\([^\n]*preserveProvisioned\([^\n]*;\n\s*noPlaceholderNumber\(shipped\);/g) ?? [];
  assert.equal(guarded.length, 3, 'every branch ends at the placeholder guard');
});

test('a 555 exchange or 555 area code is a placeholder; a real number is not', () => {
  for (const p of ['(407) 555-5555', 'tel:+14075555555', '(907) 555-0100', '(555) 555-0100', '555-123-4567', '+15551234567']) {
    assert.equal(isPlaceholderPhone(p), true, p);
  }
  for (const p of [TWILIO, TWILIO_E164, 'tel:+12075693204', OWNER, '(689) 314-5306', '', null, 'call us']) {
    assert.equal(isPlaceholderPhone(p), false, String(p));
  }
});

test('a web-only client ships the intake\'s own number, never a placeholder from the repo or the Studio', () => {
  const d = decideShippedNumber({ receptionist: false, twilioNumber: undefined, intakePhone: OWNER, repoPhone: PLACEHOLDER, studioPhone: PLACEHOLDER });
  assert.equal(d.phone, OWNER);
  assert.equal(d.phoneHref, 'tel:+12073181838');
  assert.equal(d.source, 'intake');
});

test('a receptionist client not yet provisioned keeps its real repo number, then the intake\'s', () => {
  assert.equal(decideShippedNumber({ receptionist: true, repoPhone: OWNER, studioPhone: PLACEHOLDER }).source, 'repo');
  const d = decideShippedNumber({ receptionist: true, intakePhone: OWNER, repoPhone: PLACEHOLDER, studioPhone: PLACEHOLDER });
  assert.equal(d.phone, OWNER);
  assert.equal(d.source, 'intake');
  assert.deepEqual(d.placeholders, [PLACEHOLDER]);
});

test('a placeholder TWILIO_NUMBER never counts as provisioned', () => {
  const d = decideShippedNumber({ receptionist: true, twilioNumber: '+14075555555', repoPhone: TWILIO });
  assert.equal(d.phone, TWILIO);
  assert.equal(d.source, 'repo');
});

test('nothing real anywhere: the site ships no number, says why, and the guard sees copy still quoting one', () => {
  const studio = placeholderContent();
  studio.hero.secondaryCta = 'Call (555) 555-0100'; // a placeholder no rule knows as the client's old number
  const out = applyShippedNumber(studio, { receptionist: true, repoPhone: PLACEHOLDER });
  assert.equal(out.content.brand.phone, '');
  assert.equal(out.content.brand.phoneHref, '');
  assert.equal(out.decision.source, null);
  assert.equal(out.steps.length, 1);
  assert.match(out.steps[0], /^Not shipping \(407\) 555-5555: it is a placeholder\./);
  assert.ok(placeholderPhonesIn(out.content).some((l) => l.startsWith('hero.secondaryCta: ')));
});

test('the guard ignores a customer\'s review and bookkeeping', () => {
  const c = { brand: { phone: TWILIO }, testimonials: { items: [{ q: 'Called (407) 555-5555 years ago' }] }, _meta: { note: '555-555-5555' } };
  assert.deepEqual(placeholderPhonesIn(c), []);
});

test('the three agree: no step line', () => {
  const studio = { brand: { phone: TWILIO, phoneHref: `tel:${TWILIO_E164}` } };
  const out = applyShippedNumber(studio, { receptionist: true, twilioNumber: TWILIO_E164, repoPhone: TWILIO });
  assert.deepEqual(out.steps, []);
});
