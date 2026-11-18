// "Insured" is said only of a client marked insured (Xander, 2026-11-14).
//
// What shipped: the Hvac, Roofing, Lawn, Plumbing and Detail footers and the HVAC hero printed
// "Licensed & insured · {license}" whenever a license number was on file. A license number says
// nothing about insurance. Now the line reads "Licensed · {license}", and "Licensed & insured ·
// {license}" only when `extensions.insured` is true (lib/insured.ts). With no license number,
// neither line shows, as before. The same rule reaches the copy checker (copyRisks: the tick
// supports an "insured" claim) and the sales tool's lead preview (a lead has no insurance fact, so
// a preset sentence saying "insured" is cut even when the lead has a license).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { CONTENT as HVAC } from '../src/data/verticals/hvac.ts';
import { isInsured } from '../src/lib/insured.ts';
import { copyRisks } from '../src/lib/copyRisks.ts';
import { stripClaims } from '../src/lib/lead-preview.ts';

globalThis.React = React;

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OPS = path.resolve(CONSOLE, '..');
const read = (p) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');

const LICENSE = 'CAC1817234';
function site({ license = LICENSE, insured } = {}) {
  const c = structuredClone(HVAC);
  c.brand = { ...c.brand, name: 'Tracewell Heating & Air', license, address: '120 Park Ave, Winter Park, FL 32789' };
  // No badges: the preset's sample badge reads "Licensed & insured · CAC1234567", which is content
  // (the copy checker's job), not the template line under test.
  c.extensions = { ...c.extensions, trustBadges: null };
  // The same for the preset's hero eyebrow ("Licensed & insured · 24/7 emergency service"): content,
  // not the template line. WashHero shows the eyebrow; HvacHero doesn't.
  c.hero = { ...c.hero, eyebrow: '' };
  if (insured !== undefined) c.extensions.insured = insured;
  return c;
}
const SPOTS = [
  'footer/HvacFooter.tsx', 'footer/RoofingFooter.tsx', 'footer/LawnFooter.tsx',
  'footer/PlumbingFooter.tsx', 'footer/DetailFooter.tsx', 'hero/HvacHero.tsx',
  'footer/WashFooter.tsx', 'hero/WashHero.tsx',
];
async function text(rel, content) {
  const mod = await import(`../src/components/catalog/${rel}`);
  return renderToStaticMarkup(React.createElement(mod.default, { content }))
    .replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
}

test('isInsured: only extensions.insured === true', () => {
  assert.equal(isInsured(site({ insured: true })), true);
  for (const insured of [undefined, false, 'yes', 1, null]) assert.equal(isInsured(site({ insured })), false, String(insured));
  for (const c of [null, undefined, {}, { extensions: null }, 'x']) assert.equal(isInsured(c), false, JSON.stringify(c));
});

for (const rel of SPOTS) {
  test(`${rel}: "Licensed" alone unless the client is marked insured`, async () => {
    // The license line only: the HVAC preset's sample prose and badges say "Licensed & insured"
    // too, and the copy checker and the lead preview deal with those.
    for (const insured of [undefined, false]) {
      const t = await text(rel, site({ insured }));
      assert.ok(t.includes(`Licensed · ${LICENSE}`), `insured=${insured}: the license line`);
      assert.ok(!t.includes(`insured · ${LICENSE}`), `insured=${insured}: says insured`);
    }
  });

  test(`${rel}: "Licensed & insured" when the client is marked insured`, async () => {
    assert.ok((await text(rel, site({ insured: true }))).includes(`Licensed & insured · ${LICENSE}`));
  });

  test(`${rel}: no license number, no license line, insured or not`, async () => {
    for (const insured of [undefined, true]) {
      const t = await text(rel, site({ license: null, insured }));
      assert.ok(!/Licensed( & insured)? · /.test(t), `insured=${insured}`);
    }
  });
}

test('copyRisks: an "insured" claim is supported by the tick, and only by it', () => {
  const claimed = (c) => {
    c.hero.sub = 'Licensed and insured technicians.';
    return copyRisks(c, HVAC).unsupportedClaims.some((r) => r.claim === 'insured' && r.path === 'hero.sub');
  };
  assert.equal(claimed(site({ insured: undefined })), true, 'flagged without the tick');
  assert.equal(claimed(site({ insured: false })), true, 'flagged with the tick off');
  assert.equal(claimed(site({ insured: true })), false, 'supported by the tick');
});

test('lead preview: a preset "insured" sentence is cut even for a lead with a license', () => {
  const c = site();
  c.footer.blurb = 'Licensed and insured plumbers. Licensed plumbers on every job.';
  const out = stripClaims(c, { year: '', town: 'Winter Park', licensed: true });
  assert.equal(out.footer.blurb, 'Licensed plumbers on every job.');
});

test('every spot declares what it reads', () => {
  for (const rel of SPOTS) {
    const s = read(path.join(CONSOLE, 'src/components/catalog', rel));
    assert.match(s, /'extensions\.insured'/, `${rel} consumes`);
    assert.match(s, /sharedDeps: \[[^\]]*'@\/lib\/insured'/, `${rel} sharedDeps`);
  }
});

test('insured.ts is byte-identical in the console and the template', () => {
  assert.equal(read(path.join(OPS, 'template/src/lib/insured.ts')), read(path.join(CONSOLE, 'src/lib/insured.ts')));
});
