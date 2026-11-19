// Two logos, not one (Xander, 2026-11-19, after #207 shrank the one logo to fit the nav: "the icon
// that goes in the nav bar is different than the one that goes in the footer ... the one in the nav
// bar would be a monogram, and then the one in the footer would be a word mark").
//
//   images.nav.logoImage     the MONOGRAM (@jdd/schema v1.42.0): beside the name in every nav, at the
//                            nav's box height, never shrinking. With none the nav shows the name alone: no mark, not the
//                            trade's own box ("Name only"), and never the wordmark.
//   images.footer.logoImage  the WORDMARK: in every footer it replaces the text name, about 40px
//                            tall and up to about 200px wide, the business name as its alt text.
//                            With none, the monogram beside the name ("Monogram + name"); with
//                            neither, the name as text.
//
// A site made before this has its one logo in images.footer.logoImage, so it stays the wordmark and
// the nav shows the name until a monogram is added ("Yes, that's fine").
//
// Every render here is the REAL catalog component; the pipeline test runs the real encoder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import sharp from 'sharp';
import { CONTENT as HVAC } from '../src/data/verticals/hvac.ts';

globalThis.React = React;
sharp.cache(false);
const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(CONSOLE, p), 'utf8').replace(/\r\n/g, '\n');
const text = (html) => html.replace(/<[^>]+>/g, '');

const NAVS = ['HvacNav', 'LawnNav', 'PlumbingNav', 'RoofingNav', 'DetailNav', 'WashNav', 'NavMinimal', 'NavEmergencyBar'];
const FOOTERS = ['HvacFooter', 'LawnFooter', 'PlumbingFooter', 'RoofingFooter', 'DetailFooter', 'WashFooter', 'FooterColumns'];
const VERTICAL_NAVS = NAVS.slice(0, 6);
const PHONE_NAME_ONLY = ['HvacNav', 'LawnNav', 'PlumbingNav', 'RoofingNav', 'DetailNav'];
const VERTICAL_FOOTERS = FOOTERS.slice(0, 6);

const MONO = '/img/0000000000000a11';
const WORD = '/img/0000000000000b22';
const NAME = 'Autobridge Car Detailing';

function site({ monogram = '', wordmark = '' } = {}) {
  const c = structuredClone(HVAC);
  c.brand = { ...c.brand, name: NAME, short: 'Autobridge', long: NAME, tagline: '' };
  c.images = { ...c.images, footer: wordmark ? { logoImage: wordmark } : {} };
  if (monogram) c.images.nav = { logoImage: monogram };
  else delete c.images.nav;
  return c;
}
async function render(cat, name, content) {
  const mod = await import(`../src/components/catalog/${cat}/${name}.tsx`);
  return renderToStaticMarkup(React.createElement(mod.default, { content }));
}
/** The brand link the vertical navs and footers open with: the mark and the name, nothing else. */
const brandLink = (html) => html.slice(html.indexOf('<a href="/"'), html.indexOf('</a>', html.indexOf('<a href="/"')) + 4);
const imgs = (html) => html.match(/<img [^>]*>/g) ?? [];
const cls = (tag) => (tag.match(/class="([^"]*)"/)?.[1] ?? '').split(/\s+/);
const FALLBACK_BOX = /accent-bar|linear-gradient|data-brand-mark/;

// ── The nav: the monogram, or the name alone ───────────────────────────────────

test('every nav shows the monogram beside the name, at a fixed height, through the pipeline', async () => {
  for (const name of NAVS) {
    const html = await render('nav', name, site({ monogram: MONO, wordmark: WORD }));
    const [img] = imgs(html);
    assert.ok(img?.includes(`src="${MONO}-640.webp"`), `${name}: no monogram`);
    assert.match(img, /alt=""/, `${name}: the name beside it is the text, so the mark is decorative`);
    assert.ok(cls(img).includes('object-contain'), `${name}: the monogram keeps its shape`);
    const tile = html.slice(0, html.indexOf(img)).match(/<span class="[^"]*"[^>]*>$/)[0];
    const t = cls(tile);
    // On a phone the five navs with a booking button show the name alone (measured at 375px).
    assert.equal(t.includes('hidden') && t.includes('sm:flex'), PHONE_NAME_ONLY.includes(name), `${name}: ${t.join(' ')}`);
    assert.ok(t.includes('shrink-0') && !t.includes('shrink'), `${name}: the tile never gives way (#207 shrank it)`);
    assert.ok(t.some((c) => /^h-(8|9)$/.test(c)) && t.some((c) => /^min-w-\[3[26]px\]$/.test(c)), `${name}: the nav's box height, at least square, ${t.join(' ')}`);
    const i = cls(img);
    assert.ok(i.some((c) => /^h-\[(26|30)px\]$/.test(c)) && i.some((c) => /^max-w-\[(78|90)px\]$/.test(c)), `${name}: a fixed height, at most 3 to 1, ${i.join(' ')}`);
    assert.ok(text(html).includes(NAME), `${name}: the name is still the text`);
  }
});

test('the wordmark never goes in a nav, with or without a monogram', async () => {
  for (const name of NAVS) {
    for (const monogram of [MONO, '']) {
      const html = await render('nav', name, site({ monogram, wordmark: WORD }));
      assert.ok(!html.includes(WORD), `${name}: the wordmark is in the nav (monogram: ${!!monogram})`);
    }
    const src = read(`src/components/catalog/nav/${name}.tsx`);
    assert.doesNotMatch(src, /footer\.logoImage|logoUrl|wordmarkUrl|mark="wordmark"/, `${name} reads the wordmark`);
    assert.match(src, /<BrandBox[^>]*mark="monogram"/, `${name}: its BrandBox asks for the monogram`);
    assert.match(src, /consumes: \[[^\]]*'images\.nav\.logoImage'/, `${name}: consumes the monogram`);
  }
});

test('with no monogram the nav shows the name alone: no image, and not the trade\'s own box', async () => {
  for (const name of NAVS) {
    const html = await render('nav', name, site({ wordmark: WORD }));
    assert.deepEqual(imgs(html), [], `${name}: an image with no monogram`);
    assert.ok(text(html).includes(NAME), `${name}: the name`);
  }
  for (const name of VERTICAL_NAVS) {
    const link = brandLink(await render('nav', name, site()));
    assert.doesNotMatch(link, FALLBACK_BOX, `${name}: the trade's box still shows ("Name only")`);
    assert.ok(text(link).includes(NAME), `${name}: the brand link is the name`);
  }
});

// ── The footer: the wordmark, else the monogram and the name, else the name ─────

test('every footer shows the wordmark in place of the text name, the name as its alt text', async () => {
  for (const name of FOOTERS) {
    const withWord = await render('footer', name, site({ monogram: MONO, wordmark: WORD }));
    const withMono = await render('footer', name, site({ monogram: MONO }));
    const img = imgs(withWord).find((i) => i.includes(WORD));
    assert.ok(img?.includes(`src="${WORD}-640.webp"`), `${name}: no wordmark`);
    assert.ok(!withWord.includes(MONO), `${name}: the monogram shows beside the wordmark`);
    assert.match(img, new RegExp(`alt="${NAME}"`), `${name}: the wordmark carries the business name`);
    const count = (h) => text(h).split(NAME).length - 1;
    assert.equal(count(withWord), count(withMono) - 1, `${name}: the text name still shows beside the wordmark`);
    // About 40px tall, up to about 200px wide, its own shape.
    const c = cls(img);
    assert.ok(c.includes('h-10') && c.includes('object-contain'), `${name}: ${c.join(' ')}`);
    assert.ok(c.some((x) => /^max-w-\[(1[89]\d|20\d)px\]$/.test(x)), `${name}: no width cap near 200px, ${c.join(' ')}`);
    const src = read(`src/components/catalog/footer/${name}.tsx`);
    assert.match(src, /<BrandBox[^>]*mark="wordmark"/, `${name}: its BrandBox asks for the wordmark`);
    assert.match(src, /consumes: \[[^\]]*'images\.footer\.logoImage'[^\]]*'images\.nav\.logoImage'|consumes: \[[^\]]*'images\.nav\.logoImage'[^\]]*'images\.footer\.logoImage'/, `${name}: consumes both`);
  }
});

test('a footer with no wordmark shows the monogram beside the name', async () => {
  for (const name of FOOTERS) {
    const html = await render('footer', name, site({ monogram: MONO }));
    const [img] = imgs(html).filter((i) => i.includes(MONO));
    assert.ok(img?.includes(`src="${MONO}-640.webp"`), `${name}: no monogram`);
    assert.match(img, /alt=""/, `${name}: decorative beside the name`);
  }
  for (const name of VERTICAL_FOOTERS) {
    assert.ok(text(brandLink(await render('footer', name, site({ monogram: MONO })))).includes(NAME), `${name}: the name beside it`);
  }
});

test('a footer with neither shows the name as text, and nothing points at an image', async () => {
  for (const name of FOOTERS) {
    const html = await render('footer', name, site());
    assert.ok(!html.includes('/img/0000'), `${name}: an image with no logo`);
  }
  for (const name of VERTICAL_FOOTERS) {
    const link = brandLink(await render('footer', name, site()));
    assert.ok(text(link).includes(NAME), `${name}: the name`);
    assert.doesNotMatch(link, FALLBACK_BOX, `${name}: the trade's box beside the name`);
  }
});

// ── Upload and export ───────────────────────────────────────────────────────

test('the upload route takes an SVG for the monogram as well as the wordmark, and nothing else', () => {
  const route = read('src/app/api/build/upload/route.ts');
  assert.match(route, /allowSvg: SVG_LOGO_PATHS\.has\(String\(form\.get\('path'\)\)\)/);
  assert.match(route, /SVG_LOGO_PATHS = new Set\(\['images\.nav\.logoImage', 'images\.footer\.logoImage'\]\)/);
});

test('both logos export through the pipeline: an SVG stays SVG, a PNG gets WebP widths, each in its own field', async () => {
  const root = mkdtempSync(path.join(tmpdir(), 'export-'));
  const stage = path.join(root, '.uploads');
  const SVG = '22222222-2222-2222-2222-222222222222.svg';
  const PNG = '33333333-3333-3333-3333-333333333333.png';
  try {
    mkdirSync(stage, { recursive: true });
    mkdirSync(path.join(root, 'clients', 'demo', 'repo'), { recursive: true });
    writeFileSync(path.join(stage, SVG), '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#c90"/></svg>');
    writeFileSync(path.join(stage, PNG), await sharp({ create: { width: 900, height: 270, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer());
    const run = async (nav, footer) => {
      const content = { _meta: {}, images: { hero: { slides: [] }, about: {}, testimonials: {}, nav: { logoImage: nav }, footer: { logoImage: footer } }, services: { items: [] } };
      const script = path.join(root, `run-${Math.random().toString(36).slice(2)}.mjs`);
      writeFileSync(script, `
        import { materializeImages } from ${JSON.stringify(pathToFileURL(path.join(CONSOLE, 'src/lib/image-pipeline.ts')).href)};
        const r = await materializeImages(process.argv[3], 'demo', JSON.parse(process.argv[2]), () => {}, process.argv[4]);
        process.stdout.write(JSON.stringify(r));
      `);
      return JSON.parse(execFileSync(process.execPath, ['--conditions=react-server', '--import', 'tsx', script, JSON.stringify(content), root, stage], { cwd: CONSOLE, encoding: 'utf8' }));
    };
    const img = path.join(root, 'clients', 'demo', 'repo', 'public', 'img');

    const a = await run(`upload://${SVG}`, `upload://${PNG}`);
    assert.deepEqual(a.failed, []);
    assert.match(a.content.images.nav.logoImage, /^\/img\/[0-9a-f]{16}\.svg$/, 'the SVG monogram ships as the SVG');
    assert.ok(existsSync(path.join(img, a.content.images.nav.logoImage.slice(5))));
    const word = a.content.images.footer.logoImage;
    assert.match(word, /^\/img\/[0-9a-f]{16}$/, 'the PNG wordmark is a pipeline base');
    const meta = await sharp(readFileSync(path.join(img, `${word.slice(5)}-640.webp`))).metadata();
    assert.deepEqual([meta.width, meta.height, meta.hasAlpha], [640, 192, true], 'a logo is never cropped, and keeps its transparency');

    const b = await run(`upload://${PNG}`, `upload://${SVG}`);
    assert.match(b.content.images.footer.logoImage, /\.svg$/, 'the SVG wordmark ships as the SVG');
    assert.match(b.content.images.nav.logoImage, /^\/img\/[0-9a-f]{16}$/, 'the PNG monogram is a pipeline base');
    assert.ok(existsSync(path.join(img, `${b.content.images.nav.logoImage.slice(5)}-640.webp`)));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
