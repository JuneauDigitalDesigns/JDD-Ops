// Copy never ships a stale phone number (2026-11-18).
//
// The case, _e2e_test_starter: the copywriter wrote "Call (207) 318-1838" (hero.secondaryCta) and
// "Or call (207) 318-1838" (finalCta.secondary) from the intake's brand.phone, the owner's own line
// and CLIENT_FORWARD_PHONE. The site ships the receptionist's number, (689) 314-5306: the operator
// edited brand.phone, and the export overlays the provisioned number. The SEO check refused 6
// numbers "not in the client's facts" (207, 318, 1838, twice). Had it passed, every caller who read
// the CTA would have dialed the owner directly, past the receptionist.
//
// lib/shippedPhone.ts rewrites a quote of one of the client's OLD numbers to the shipped one: in
// effectiveContent (what the Studio previews, scores and posts) and again in the export, which
// alone knows the provisioned number and the forward line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { withShippedPhone, shippedPhoneStep } from '../src/lib/shippedPhone.ts';
import { effectiveContent } from '../src/lib/effectiveContent.ts';
import { seoFindings } from '../src/app/c/[slug]/build/seo-findings.ts';
import { overlayProvisionedFields } from '../../lib/provisioned-fields.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');

const OWNER = '(207) 318-1838';
const TWILIO = '(689) 314-5306';

// The starter as its draft held it: site.ts (imported) with the owner's line, the copywriter's two
// CTA lines quoting it, and the operator's edit of brand.phone to the receptionist's number.
const imported = {
  brand: { name: 'Autobridge Car Detailing', phone: OWNER, phoneHref: 'tel:+12073181838', address: '123 Main St, Orlando, FL 32801' },
  extensions: { serviceArea: ['Orlando', 'Winter Park'] },
};
const generated = { hero: { secondaryCta: `Call ${OWNER}` }, finalCta: { secondary: `Or call ${OWNER}` } };
const edits = { 'brand.phone': TWILIO };

const numberFindings = (score) => score.hard.filter((h) => /^Number "/.test(h));

test('the exact case: the Studio shows and scores the shipped number, and the link dials it', () => {
  const c = effectiveContent('car-detailing', imported, generated, edits);
  assert.equal(c.brand.phone, TWILIO);
  assert.equal(c.hero.secondaryCta, `Call ${TWILIO}`);
  assert.equal(c.finalCta.secondary, `Or call ${TWILIO}`);
  assert.equal(c.brand.phoneHref, 'tel:+16893145306', 'every call button dials the shipped number, not the intake\'s');
  assert.deepEqual(numberFindings(seoFindings(c, undefined, 'car-detailing')), []);

  // Without the rewrite: the six refusals the export reported.
  const stale = { ...c, hero: { ...c.hero, secondaryCta: `Call ${OWNER}` }, finalCta: { ...c.finalCta, secondary: `Or call ${OWNER}` } };
  const refused = numberFindings(seoFindings(stale, undefined, 'car-detailing'));
  assert.equal(refused.length, 6, refused.join('\n'));
  assert.ok(refused.every((h) => /in (hero\.secondaryCta|finalCta\.secondary) is not in the client's facts/.test(h)));
});

test('the exact case at the export: the provisioned number, the forward line, one step line', () => {
  // The Studio never edited the phone: its copy and brand.phone are both the owner's line, so the
  // Studio has nothing to rewrite. The repo holds the provisioned number; the export overlays it.
  const studio = effectiveContent('car-detailing', imported, generated, {});
  assert.equal(studio.hero.secondaryCta, `Call ${OWNER}`, 'the Studio cannot know the provisioned number');
  const provisioned = { brand: { phone: TWILIO, phoneHref: 'tel:+16893145306' } };
  const { content: overlaid } = overlayProvisionedFields(studio, provisioned);
  assert.equal(overlaid.brand.phone, TWILIO);
  assert.equal(numberFindings(seoFindings(overlaid, undefined, 'car-detailing')).length, 6, 'the overlay alone leaves the copy stale');

  // The export's old numbers: the Studio's before the overlay, the intake's, and CLIENT_FORWARD_PHONE.
  const old = [studio.brand.phone, studio.brand.phoneHref, imported.brand.phone, OWNER];
  const { content: shipped, replaced } = withShippedPhone(overlaid, old);
  assert.equal(shipped.hero.secondaryCta, `Call ${TWILIO}`);
  assert.equal(shipped.finalCta.secondary, `Or call ${TWILIO}`);
  assert.deepEqual(numberFindings(seoFindings(shipped, undefined, 'car-detailing')), []);
  assert.deepEqual(replaced.map((r) => [r.path, r.from, r.to]), [
    ['hero.secondaryCta', OWNER, TWILIO],
    ['finalCta.secondary', OWNER, TWILIO],
  ]);
  assert.equal(
    shippedPhoneStep(replaced, shipped.brand.phone),
    'The client\'s old number (207) 318-1838 was still in 2 fields (hero.secondaryCta, finalCta.secondary). They now use (689) 314-5306, the number this site ships.',
  );
});

test('the forward line alone is enough: an owner\'s cell quoted in copy is rewritten at the export', () => {
  const content = { brand: { phone: TWILIO, phoneHref: 'tel:+16893145306' }, faq: { items: [{ q: 'After hours?', a: 'Text 407-555-0199 any time.' }] } };
  assert.equal(withShippedPhone(content, [TWILIO]).content, content, 'not one of the old numbers: left alone');
  const { content: out, replaced } = withShippedPhone(content, ['+14075550199']);
  assert.equal(out.faq.items[0].a, `Text ${TWILIO} any time.`);
  assert.deepEqual(replaced.map((r) => r.path), ['faq.items.0.a']);
});

test('any way of writing an old number is the same number; a tel: link stays dialable', () => {
  const content = {
    brand: { phone: TWILIO, phoneHref: 'tel:+16893145306' },
    about: { body: 'Call 207-318-1838, 207.318.1838, +1 207 318 1838 or 2073181838.' },
    work: { sub: 'Book at <a href="tel:+12073181838">our line</a>.' },
  };
  const { content: out } = withShippedPhone(content, [OWNER]);
  assert.equal(out.about.body, `Call ${TWILIO}, ${TWILIO}, ${TWILIO} or ${TWILIO}.`);
  assert.equal(out.work.sub, 'Book at <a href="tel:+16893145306">our line</a>.');
});

test('never rewritten: a review, a town note, another number, a link or file, the number\'s own fields', () => {
  const content = {
    brand: { phone: TWILIO, phoneHref: 'tel:+16893145306', name: 'Autobridge' },
    testimonials: { items: [{ q: `I called ${OWNER} and they came the same day.`, a: 'Dana', r: '', stars: 5 }] },
    extensions: { townNotes: [{ town: 'Oviedo', text: `County line ${OWNER}.`, sourceUrl: 'https://example.com/x' }] },
    hero: { trust: 'Licensed. Call our partner at (321) 555-0100 for towing.' },
    images: { hero: { portrait: 'https://img.example/2073181838.jpg' } },
  };
  const { content: out, replaced } = withShippedPhone(content, [OWNER]);
  assert.equal(out, content, 'nothing to rewrite: the same object');
  assert.deepEqual(replaced, []);
  assert.equal(out.testimonials.items[0].q, `I called ${OWNER} and they came the same day.`, 'a review is the customer\'s words');
  assert.equal(out.extensions.townNotes[0].text, `County line ${OWNER}.`, 'a sourced note is kept word for word');
  assert.match(out.hero.trust, /\(321\) 555-0100/, 'a number that is not an old one is the SEO check\'s to judge');
});

test('no change when the site ships no readable number, or the old number is the shipped one', () => {
  const copy = { hero: { secondaryCta: `Call ${OWNER}` } };
  for (const brand of [{ phone: '' }, { phone: 'Call us' }, {}]) {
    const c = { ...copy, brand };
    assert.equal(withShippedPhone(c, [OWNER]).content, c);
  }
  const same = { ...copy, brand: { phone: OWNER, phoneHref: 'tel:+12073181838' } };
  assert.equal(withShippedPhone(same, [OWNER, '207-318-1838']).content, same, 'a web-only client keeps its own number');
  // The Studio with no phone edit: nothing changes.
  const studio = effectiveContent('car-detailing', imported, generated, {});
  assert.equal(studio.hero.secondaryCta, `Call ${OWNER}`);
  assert.equal(studio.brand.phoneHref, 'tel:+12073181838');
});

test('the export rewrites in every branch, after the overlay and identity strip, before the SEO check', () => {
  const s = read('src/app/api/build/export/route.ts');
  const branches = s.match(/const shipped = [^\n]*;/g) ?? [];
  assert.equal(branches.length, 3);
  for (const b of branches) {
    assert.match(b, /withRealCanonical\(withShippedPhoneInCopy\(withoutPresetIdentity\(preserveProvisioned\(/, b);
  }
  // Each branch scores `shipped`, the rewritten content, before writing it.
  assert.equal((s.match(/if \(!passesSeo\(shipped\)\) return;/g) ?? []).length, 3);
  // The old numbers: the Studio's before the overlay, the intake's, and the forward line.
  assert.match(s, /const forwardPhone = readEnvLocal\(resolve\(repoRoot, 'clients', slug\)\)\.CLIENT_FORWARD_PHONE \?\? '';/);
  assert.match(s, /const oldPhones = \[content\?\.brand\?\.phone, content\?\.brand\?\.phoneHref, intakeBrand\?\.phone, forwardPhone\];/);
  assert.match(s, /const line = shippedPhoneStep\(replaced, out\.brand\?\.phone \?\? ''\);\s*if \(line\) step\(line\);/);
});
