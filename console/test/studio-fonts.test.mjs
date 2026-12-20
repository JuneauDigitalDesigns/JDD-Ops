// Fonts in the Studio (Xander, 2026-12-20): "any template could technically use any font", so a
// font is the client's choice, picked in a Fonts drawer beside Colors, and a template no longer
// brings its own. And no site's body text is set in Inter, the face the research names first as the
// mark of an AI-made site (the Oswald pairing's body was Inter).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FONT_PAIRINGS, typographyFor, pairingIdOf } from '../src/lib/fonts.ts';
import { TEMPLATES, templateLook, typographyAfterTemplate } from '../src/app/c/[slug]/build/vertical-templates.tsx';
import { FONTS } from '../src/lib/fonts-copy.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');

test('no pairing sets body or headings in Inter', () => {
  for (const p of FONT_PAIRINGS) {
    const t = typographyFor(p.id);
    assert.doesNotMatch(t.fontSans, /--font-inter\b/, `${p.id}: body is Inter`);
    assert.doesNotMatch(t.fontHeading, /--font-inter\b/, `${p.id}: headings are Inter`);
  }
});

test('a site wearing any pairing is read back as that pairing, and nothing else', () => {
  for (const p of FONT_PAIRINGS) assert.equal(pairingIdOf(typographyFor(p.id)), p.id);
  // A saved site on the retired Oswald over Inter is no pairing: the drawer shows it as the site's
  // own font, never silently as Oswald (which would rewrite it the moment someone opened the drawer).
  assert.equal(pairingIdOf({ fontSans: 'var(--font-inter), system-ui, sans-serif', fontHeading: 'var(--font-oswald), system-ui, sans-serif' }), null);
  assert.equal(pairingIdOf(null), null);
});

test('applying a template keeps the font the client has, and only a site with none takes the template\'s', () => {
  const chosen = typographyFor('bricolage');
  for (const t of TEMPLATES) {
    const look = templateLook(t.id);
    assert.deepEqual(typographyAfterTemplate({ 'brand.typography': chosen }, look), chosen, t.id);
    assert.deepEqual(typographyAfterTemplate({}, look), look.typography, t.id);
  }
});

test('BuildWizard applies a template through typographyAfterTemplate and a font pick as one undo step', () => {
  const src = read('src/app/c/[slug]/build/BuildWizard.tsx');
  assert.match(src, /typographyAfterTemplate\(e, look\)/);
  assert.doesNotMatch(src, /'brand\.typography': look\.typography/);
  assert.match(src, /const applyFont = useCallback\(\(id: string\) => \{\s*studioCheckpoint\(\);/);
  assert.match(src, /onApplyFont=\{applyFont\}/);
});

test('a page\'s main headings take their weight and tracking from the font, in the Studio and on the site', () => {
  // Every template tuned its h1/h2 weight and tracking for its own font with utilities
  // (Ledger's hero is font-medium for Oswald), so another font came out light or cramped. The rule
  // must outrank a single utility class: (0,1,1) or more, never inside :where().
  const site = readFileSync(path.join(ROOT, '..', 'template/src/styles/globals.css'), 'utf8');
  const studio = read('src/app/globals.css');
  for (const [name, css, selector] of [
    ['template', site, /h1\.font-heading,\s*h2\.font-heading\s*\{([^}]*)\}/],
    ['console', studio, /\.studio-chrome :is\(h1, h2\)\.font-heading:where\(:not\(\.onboard-chrome \*\)\)\s*\{([^}]*)\}/],
  ]) {
    const m = css.match(selector);
    assert.ok(m, `${name}: no main-heading rule`);
    assert.match(m[1], /font-weight:\s*var\(--heading-weight\)/, name);
    assert.match(m[1], /letter-spacing:\s*var\(--heading-tracking/, name);
  }
});

test('every template\'s own font already sets its main headings the way the template drew them', () => {
  // So the rule above changes nothing for a site on its template's own font, except Ledger, whose
  // Oswald hero was drawn at 500 against the pairing's 600 (Ledger is being redrawn anyway).
  const catalog = path.join(ROOT, 'src/components/catalog/hero');
  const own = { HvacFrameHero: 'outfit', RoofingHorizonHero: 'barlow', PlumbingDeskHero: 'public-sans', DetailLanesHero: 'familjen', LawnPlanBarHero: 'albert-sans', DetailHero: 'bricolage', WashHero: 'instrument', LawnHero: 'figtree', PlumbingHero: 'schibsted', RoofingHero: 'archivo' };
  const W = { 'font-bold': 700, 'font-extrabold': 800 };
  for (const [file, id] of Object.entries(own)) {
    const h1 = readFileSync(path.join(catalog, `${file}.tsx`), 'utf8').match(/<h1[^>]*className="([^"]*)"/)[1];
    const weight = W[h1.match(/font-(bold|extrabold)/)[0]];
    assert.equal(weight, typographyFor(id).headingWeight, `${file} draws its h1 at ${weight}`);
  }
});

test('the Studio mounts the Fonts drawer, which offers every pairing in its own face', () => {
  const studio = read('src/app/c/[slug]/build/PageStudio.tsx');
  assert.match(studio, /<FontsDrawer\b/);
  const drawer = read('src/components/fonts/FontsDrawer.tsx');
  assert.match(drawer, /FONT_PAIRINGS\.map/);
  assert.match(drawer, /typographyFor\(p\.id\)/);
  // Every word on it comes from the copy file.
  for (const k of ['tab', 'heading', 'current', 'close']) assert.equal(typeof FONTS[k], 'string', k);
});
