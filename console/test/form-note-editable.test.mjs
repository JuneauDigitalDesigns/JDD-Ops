// The line under a lead form's heading is editable per site (Xander, 2026-11-20). It was fixed
// template text in each component: "Tell us what's going on. We'll call you right back.", lawn care's
// "We'll call you back with a quote." and roofing's storm line ("We inspect free, document everything,
// and deal with the adjuster for you", claims no intake supplies). Now every one is hero.formNote
// (@jdd/schema v1.44.0), drawn through <E p="hero.formNote"> so the Studio edits it where it shows,
// on every plan. His default, word for word and the same on every trade:
//   "Tell us what's going on. We'll call you right back."
// A site that never edits the line shows the default; a line written for the site is kept.
// Since 2026-11-27 the plans with an email form (website, Starter + AI) default to his second line,
//   "Tell us what's going on and we'll get back to you."
// since nobody calls them back automatically (template-fixes-1127.test.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { presetFor } from '../src/lib/verticals.ts';
import { FORM_NOTE_DEFAULT, formNote } from '../src/lib/formNote.ts';

globalThis.React = React;
const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT = "Tell us what's going on. We'll call you right back.";
const EMAIL_DEFAULT = "Tell us what's going on and we'll get back to you.";
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;|&apos;|&rsquo;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

/** Every catalog form that carried a fixed line under its heading. */
const FORMS = [
  ['hero/HvacHero', 'hvac'], ['hero/PlumbingHero', 'plumbing'], ['hero/LawnHero', 'lawn-care'], ['hero/RoofingHero', 'roofing'],
  ['finalCta/DetailFinalCta', 'car-detailing'], ['finalCta/HvacFinalCta', 'hvac'], ['finalCta/LawnFinalCta', 'lawn-care'],
  ['finalCta/PlumbingFinalCta', 'plumbing'], ['finalCta/WashFinalCta', 'pressure-washing'],
];

function site(vertical, plan, note) {
  const c = structuredClone(presetFor(vertical));
  c._meta = { ...c._meta, selectedPlan: plan };
  if (note !== undefined) c.hero = { ...c.hero, formNote: note };
  return c;
}
async function render(rel, content) {
  const mod = await import(`../src/components/catalog/${rel}.tsx`);
  const C = mod.default?.default ?? mod.default;
  return text(renderToStaticMarkup(React.createElement(C, { content })));
}

test('the default is his line, word for word, and a written line is kept', () => {
  assert.equal(FORM_NOTE_DEFAULT, DEFAULT);
  assert.equal(formNote({}), DEFAULT);
  assert.equal(formNote({ hero: { formNote: '   ' } }), DEFAULT);
  assert.equal(formNote({ hero: { formNote: ' We reply within the hour. ' } }), 'We reply within the hour.');
});

for (const [rel, vertical] of FORMS) {
  test(`${rel}: the line is the editable field, with its plan's default`, async () => {
    const src = readFileSync(path.join(CONSOLE, `src/components/catalog/${rel}.tsx`), 'utf8');
    assert.match(src, /<E p="hero\.formNote">\{formNote\(content\)\}<\/E>/, 'not drawn through the editable field');
    assert.match(src, /consumes: \[[^\]]*'hero\.formNote'/, 'consumes does not name it');
    assert.match(src, /sharedDeps: \[[^\]]*'@\/lib\/formNote'/, 'the export does not carry formNote');
    for (const [plan, line] of [['website', EMAIL_DEFAULT], ['starter', EMAIL_DEFAULT], ['growth', DEFAULT]]) {
      const h = await render(rel, site(vertical, plan));
      assert.ok(h.includes(line), `${plan}: not its default line`);
      assert.doesNotMatch(h, /call you back with a quote|deal with the adjuster|We inspect free/, `${plan}: an old fixed line`);
    }
    const own = await render(rel, site(vertical, 'starter', 'We reply within the hour.'));
    assert.ok(own.includes('We reply within the hour.') && !own.includes(DEFAULT) && !own.includes(EMAIL_DEFAULT), 'a line written for the site is not shown');
  });
}

test('the helper ships to client repos, byte for byte', () => {
  const a = readFileSync(path.join(CONSOLE, 'src/lib/formNote.ts'));
  assert.ok(a.equals(readFileSync(path.resolve(CONSOLE, '../template/src/lib/formNote.ts'))));
});

test("a client repo's own types declare the field, so an edited line still builds (@jdd/schema v1.44.0)", async () => {
  const { SITE_TYPES_SOURCE } = await import('@jdd/schema');
  const hero = SITE_TYPES_SOURCE.match(/export interface HeroContent \{([\s\S]*?)\n\}/)[1];
  assert.match(hero, /^\s+formNote\?: string;/m);
});
