// A Starter lead says what the visitor needs (Xander, 2026-11-20: "starter leads land in the portal
// with no information at all"). @jdd/ui v1.8.0 gives every email-mode form (Starter's) a required
// message box and a "Send" button. This holds the catalog to it, and to his heading answer: the form's
// heading on a Starter site "can say Tell us what you need by default, but it should still be
// editable in the studio". So on Starter every form heading is hero.formLabel, editable where it
// shows, and reads "Tell us what you need" while that field is empty or still a preset's own text. A
// heading anyone wrote for the site is kept. Growth and Enterprise are exactly as they were.
//
// The line under the heading ("Tell us what's going on. We'll call you right back.") stays: the
// owner calls back, even with no AI call (his answer, same day).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { presetFor, VERTICALS } from '../src/lib/verticals.ts';
import { CONTENT as SEED } from '../src/data/site.ts';
import { PRESET_FORM_LABELS, starterFormHeading } from '../src/lib/starterForm.ts';

globalThis.React = React;
const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const HEADING = 'Tell us what you need';
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

/** Every catalog form, with the trade whose content it renders, and whether it draws a heading. */
const FORMS = [
  ['hero/DetailHero', 'car-detailing', true], ['hero/HvacHero', 'hvac', true], ['hero/LawnHero', 'lawn-care', true],
  ['hero/PlumbingHero', 'plumbing', true], ['hero/RoofingHero', 'roofing', true], ['hero/WashHero', 'pressure-washing', true],
  ['hero/HeroSplit', 'hvac', true], ['hero/HeroOverlap', 'hvac', true], ['hero/HeroFormFocus', 'hvac', true],
  ['finalCta/DetailFinalCta', 'car-detailing', true], ['finalCta/HvacFinalCta', 'hvac', true], ['finalCta/LawnFinalCta', 'lawn-care', true],
  ['finalCta/PlumbingFinalCta', 'plumbing', true], ['finalCta/WashFinalCta', 'pressure-washing', true],
  ['finalCta/RoofingFinalCta', 'roofing', false], ['finalCta/FinalCtaBanner', 'hvac', false], ['finalCta/FinalCtaSplit', 'hvac', false],
  ['contact/DetailContact', 'car-detailing', true], ['contact/HvacContact', 'hvac', true], ['contact/LawnContact', 'lawn-care', true],
  ['contact/PlumbingContact', 'plumbing', true], ['contact/RoofingContact', 'roofing', true], ['contact/WashContact', 'pressure-washing', true],
  ['contact/ContactCardOverlap', 'hvac', true], ['contact/ContactSplit', 'hvac', false], ['contact/ContactInlineStrip', 'hvac', false],
];

function site(vertical, plan, formLabel) {
  const c = structuredClone(presetFor(vertical));
  c._meta = { ...c._meta, selectedPlan: plan };
  if (formLabel !== undefined) c.hero = { ...c.hero, formLabel };
  return c;
}
async function render(rel, content) {
  const mod = await import(`../src/components/catalog/${rel}.tsx`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, { content }));
}

test('the heading on a Starter form: the default while the field is empty or a preset\'s, else the site\'s own', () => {
  assert.equal(starterFormHeading({ hero: { formLabel: '' } }), HEADING);
  assert.equal(starterFormHeading({ hero: {} }), HEADING);
  assert.equal(starterFormHeading({}), HEADING);
  for (const v of VERTICALS) assert.equal(starterFormHeading(presetFor(v.id)), HEADING, `${v.id}'s preset text`);
  assert.equal(starterFormHeading({ hero: { formLabel: '  Tell us about your car  ' } }), 'Tell us about your car', 'a heading written for the site is kept');
});

test('the preset list is every preset\'s own form heading, so a preset change cannot slip past it', () => {
  const presets = new Set([...VERTICALS.map((v) => presetFor(v.id).hero.formLabel), SEED.hero.formLabel]);
  assert.deepEqual([...PRESET_FORM_LABELS].sort(), [...presets].sort());
});

for (const [rel, vertical, heading] of FORMS) {
  test(`${rel} on Starter: the required box, "Send", ${heading ? 'and the editable heading' : 'no heading of its own'}`, async () => {
    const h = await render(rel, site(vertical, 'starter'));
    assert.match(h, /<textarea[^>]*name="message"[^>]*aria-required="true"|<textarea[^>]*aria-required="true"[^>]*name="message"/, 'no required message box');
    const button = h.match(/<button[^>]*type="submit"[^>]*>([\s\S]*?)<\/button>/)[1].replace(/<[^>]+>/g, '').trim();
    assert.equal(button, 'Send');
    if (heading) {
      assert.ok(text(h).includes(HEADING), 'no default heading');
      // Editable in the Studio: drawn through <E p="hero.formLabel">.
      const src = readFileSync(path.join(CONSOLE, `src/components/catalog/${rel}.tsx`), 'utf8');
      assert.match(src, /<E p="hero\.formLabel">\{(starterFormHeading\(content\)|formLabel)\}<\/E>/, 'the heading is not the editable field');
      const own = await render(rel, site(vertical, 'starter', 'Tell us about your car'));
      assert.ok(text(own).includes('Tell us about your car'), 'a heading written for the site is not shown');
      assert.ok(!text(own).includes(HEADING), 'the default replaced a heading written for the site');
    }
  });

  test(`${rel} on Growth: as it was, its own button, no required box, no Starter heading`, async () => {
    const c = site(vertical, 'growth');
    const h = await render(rel, c);
    assert.doesNotMatch(h, /aria-required="true"/);
    assert.ok(!text(h).includes(HEADING));
    const button = h.match(/<button[^>]*type="submit"[^>]*>([\s\S]*?)<\/button>/)[1].replace(/<[^>]+>/g, '').trim();
    assert.notEqual(button, 'Send');
  });
}

test('the heading helper ships to client repos, byte for byte', () => {
  const a = readFileSync(path.join(CONSOLE, 'src/lib/starterForm.ts'));
  assert.ok(a.equals(readFileSync(path.resolve(CONSOLE, '../template/src/lib/starterForm.ts'))));
  for (const [rel] of FORMS) {
    const src = readFileSync(path.join(CONSOLE, `src/components/catalog/${rel}.tsx`), 'utf8');
    if (src.includes('starterFormHeading')) assert.match(src, /sharedDeps: \[[^\]]*'@\/lib\/starterForm'/, `${rel}: the export does not carry starterForm`);
  }
});
