// The pairing registry and the two font loaders must stay in step.
//
// This is the phase's real gate, because the failure mode is SILENT: a `varName` that no loader
// maps means the stack resolves to its system fallback and the site looks like it was never
// styled. There is no error, no warning, and the build passes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readInstalled } from './helpers/read-source.mjs';
import { FONT_PAIRINGS, DEFAULT_PAIRING_ID, pairingFor, typographyFor, pairingIdOf }
  from '../src/lib/fonts.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OPS = path.resolve(ROOT, '..');

test('every pairing varName is defined by BOTH loaders', () => {
  const consoleLoader = readFileSync(path.join(ROOT, 'src/lib/fonts.loader.ts'), 'utf8');
  const tplLoader = readFileSync(path.join(OPS, 'template/src/lib/fonts.loader.ts'), 'utf8');
  for (const p of FONT_PAIRINGS) {
    assert.ok(consoleLoader.includes(`'${p.varName}'`), `console loader is missing ${p.varName}`);
    assert.ok(tplLoader.includes(`'${p.varName}'`), `template loader is missing ${p.varName}`);
    if (p.displayVarName) {
      // Two-family pairings load a SEPARATE display family; both loaders must define it too, or
      // headings silently fall back to the body/system stack.
      assert.ok(consoleLoader.includes(`'${p.displayVarName}'`), `console loader is missing ${p.displayVarName}`);
      assert.ok(tplLoader.includes(`'${p.displayVarName}'`), `template loader is missing ${p.displayVarName}`);
    }
  }
});

test('the template loader keeps preload:false on every family', () => {
  // Measured: blanket preload cost 292KB of woff2 and 84% of a 4.2s LCP in Render Delay.
  // See the header of template/src/lib/fonts.loader.ts and PERF.md.
  const tpl = readFileSync(path.join(OPS, 'template/src/lib/fonts.loader.ts'), 'utf8');
  // One `const x = loader({ … });` per line. The template is on next/font/local, whose nested
  // `src` objects would stop a match at the first `}`, so this matches whole lines.
  const families = tpl.match(/^const\s+\w+\s*=\s*\w+\(\{.*\}\);\s*$/gm) ?? [];
  // >= not ==: a two-family pairing (e.g. 'oswald') loads two families, so the family count can
  // exceed the pairing count. The invariant that matters is that EVERY loaded family is preload:false.
  assert.ok(families.length >= FONT_PAIRINGS.length, `expected at least ${FONT_PAIRINGS.length} families, found ${families.length}`);
  for (const f of families) assert.match(f, /preload:\s*false/, f);
});

test('the console loader deliberately does NOT set preload:false', () => {
  // The inverse assertion, so a future "let us make the two consistent" edit fails loudly.
  // The console is the picker and preview surface: every family must be resolvable at once, and
  // the bytes are an operator-machine cost, not a client-site cost.
  const con = readFileSync(path.join(ROOT, 'src/lib/fonts.loader.ts'), 'utf8');
  assert.ok(!con.includes('preload: false'), 'the console loader must not adopt preload:false');
});

test('the default pairing resolves and every id is unique', () => {
  assert.equal(pairingFor(DEFAULT_PAIRING_ID).id, DEFAULT_PAIRING_ID);
  assert.equal(pairingFor('nope').id, DEFAULT_PAIRING_ID);
  assert.equal(pairingFor(null).id, DEFAULT_PAIRING_ID);
  assert.equal(new Set(FONT_PAIRINGS.map((p) => p.id)).size, FONT_PAIRINGS.length);
  assert.ok(FONT_PAIRINGS.some((p) => p.id === 'instrument'), 'Phase 12 names this id');
});

test('typographyFor round-trips through pairingIdOf', () => {
  for (const p of FONT_PAIRINGS) {
    const t = typographyFor(p.id);
    assert.equal(pairingIdOf(t), p.id);
    assert.equal(t.fontSans, p.stack);
    // Single-family: heading reuses the body stack. Two-family (e.g. 'oswald'): heading is the
    // separate display stack. Both cases: fontHeading === displayStack ?? stack.
    assert.equal(t.fontHeading, p.displayStack ?? p.stack);
  }
  assert.equal(pairingIdOf({ fontSans: '-apple-system, sans-serif', fontHeading: null }), null);
});

test('both loaders declare a face at every weight each pairing uses', () => {
  // Both loaders self-host (next/font/local), so nothing validates weights at build time any
  // more: a pairing weight with no declared face is not an error, it silently renders as the
  // nearest face. Weights come from each family's literal `src` entries, one line per family.
  for (const rel of ['template/src/lib/fonts.loader.ts', 'console/src/lib/fonts.loader.ts']) {
    const src = readFileSync(path.join(OPS, rel), 'utf8');
    const weightsFor = (varName) => {
      const line = new RegExp(`^const \\w+\\s*=.*variable:\\s*'${varName}'.*$`, 'm').exec(src)?.[0];
      assert.ok(line, `${rel} has no family with variable ${varName}`);
      return [...line.matchAll(/weight:\s*'(\d+)'/g)].map((m) => m[1]);
    };
    for (const p of FONT_PAIRINGS) {
      const display = weightsFor(p.displayVarName ?? p.varName);
      const body = weightsFor(p.varName);
      assert.ok(
        display.includes(String(p.display.weight)),
        `${rel}: ${p.id} has no ${p.display.weight} face for ${p.displayVarName ?? p.varName} (has ${display.join(', ')})`,
      );
      assert.ok(
        body.includes(String(p.body.weight)),
        `${rel}: ${p.id} has no ${p.body.weight} face for ${p.varName} (has ${body.join(', ')})`,
      );
    }
  }
});

test('every pairing requests only weights its family actually ships', () => {
  // Against Google's data: every file was vendored from Google (scripts/vendor-fonts.js), so a
  // weight Google does not ship has no file to vendor either.
  // Asking next/font for a weight a family does not have is a BUILD error, and the build is slow
  // to run, so catch it here. Weights are read from the installed Next font-data.json, which is
  // the same source next/font validates against.
  const data = JSON.parse(readInstalled(
    path.join(ROOT, 'node_modules/next/dist/compiled/@next/font/dist/google/font-data.json'),
    'next',
  ));
  // varName -> the Google family display name, matching the loaders' imports.
  const FAMILY = {
    '--font-instrument': 'Instrument Sans',
    '--font-schibsted': 'Schibsted Grotesk',
    '--font-bricolage': 'Bricolage Grotesque',
    '--font-figtree': 'Figtree',
    '--font-archivo': 'Archivo',
    '--font-oswald': 'Oswald',
    '--font-inter': 'Inter',
    '--font-outfit': 'Outfit',
    '--font-barlow': 'Barlow',
    '--font-public-sans': 'Public Sans',
    '--font-familjen': 'Familjen Grotesk',
    '--font-albert-sans': 'Albert Sans',
  };
  for (const p of FONT_PAIRINGS) {
    // The display weight is checked against the DISPLAY family (which differs from the body on a
    // two-family pairing), the body weight against the body family. Asking next/font for a weight
    // the family does not ship is a build error.
    const bodyFamily = FAMILY[p.varName];
    const displayFamily = FAMILY[p.displayVarName ?? p.varName];
    assert.ok(bodyFamily, `no family name mapped for ${p.varName}`);
    assert.ok(displayFamily, `no family name mapped for ${p.displayVarName ?? p.varName}`);
    const bodyEntry = data[bodyFamily];
    const displayEntry = data[displayFamily];
    assert.ok(bodyEntry, `${bodyFamily} is not in the installed Next font data`);
    assert.ok(displayEntry, `${displayFamily} is not in the installed Next font data`);
    assert.ok(
      displayEntry.weights.includes(String(p.display.weight)),
      `${p.id}: ${displayFamily} does not ship display weight ${p.display.weight} (has ${displayEntry.weights.join(', ')})`,
    );
    assert.ok(
      bodyEntry.weights.includes(String(p.body.weight)),
      `${p.id}: ${bodyFamily} does not ship body weight ${p.body.weight} (has ${bodyEntry.weights.join(', ')})`,
    );
  }
});

test('the authored presets all sit on a real pairing', () => {
  // Parsed from disk rather than imported: these .ts modules carry a type-only @jdd/schema
  // import, and the schema's exports map has no `require` condition, so tsx's CJS-side
  // resolution throws ERR_PACKAGE_PATH_NOT_EXPORTED. Same approach as palette-contrast.test.mjs.
  const files = [
    'src/data/site.ts',
    'src/data/verticals/hvac.ts',
    'src/data/verticals/roofing.ts',
    'src/data/verticals/plumbing.ts',
    'src/data/verticals/lawn-care.ts',
    'src/data/verticals/car-detailing.ts',
    'src/data/verticals/pressure-washing.ts',
    'src/data/verticals/health.ts',
  ];
  for (const rel of files) {
    const src = readFileSync(path.join(ROOT, rel), 'utf8');
    const m = src.match(/fontSans:\s*"([^"]*)"/);
    const h = src.match(/fontHeading:\s*"([^"]*)"/);
    assert.ok(m && h, `${rel}: fontSans or fontHeading did not parse`);
    assert.ok(
      pairingIdOf({ fontSans: m[1], fontHeading: h[1] }),
      `${rel}: fontSans "${m[1]}" matches no pairing; it would silently fall back to a system stack`,
    );
  }
});
