// Google's full-colour G and LinkedIn's "in" bug in the footers (Xander, 2026-11-17).
//
// Neither may come from Simple Icons: Google allows its G only in full colour, and Simple Icons'
// is one colour; LinkedIn had its mark removed from Simple Icons. So Xander downloads each from the
// platform's own brand page, accepting its terms himself, into console/vendor/brand-official/
// with a SOURCE.txt. Nothing here downloads anything.
//
// What this holds:
//   - the files are there, each with its SOURCE.txt (this FAILS, naming each missing file, until
//     they are; the footers keep the map pin and the globe meanwhile);
//   - lib/officialMarkData.ts is generated from exactly those files;
//   - the G appears only beside a Business Profile link, unrecoloured, in a white pill whose
//     clear space is the G's own width (Xander chose the white pill, 2026-11-17);
//   - every footer draws them through lib/officialMarks, with nothing that could re-tint them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import sharp from 'sharp';
import { buildData, readOfficialFiles, linkedinVariant } from '../scripts/vendor-official-marks.mjs';
import { OFFICIAL_MARK_DATA } from '../src/lib/officialMarkData.ts';
import { GOOGLE_G_PX, GOOGLE_PILL_CLASS, LINKEDIN_BUG_PX, OfficialMark, googleClearSpace, markClearSpace, officialMarkFor, onPill } from '../src/lib/officialMarks.tsx';
import { presetFor } from '../src/lib/verticals.ts';
globalThis.React = React;

const at = (rel) => fileURLToPath(new URL(rel, import.meta.url));
const read = (rel) => readFileSync(at(rel), 'utf8');

/** Stand-in marks for the logic that doesn't depend on the real files. */
const png = async (w, h) => `data:image/png;base64,${(await sharp({ create: { width: w, height: h, channels: 4, background: '#4285f4' } }).png().toBuffer()).toString('base64')}`;
const FAKE = {
  google: { file: 'g.png', sha256: '0', src: await png(48, 48), width: 48, height: 48 },
  linkedin: {
    blue: { file: 'blue.svg', sha256: '1', src: 'data:image/svg+xml;base64,PHN2Zy8+', width: 24, height: 24 },
    white: { file: 'white.svg', sha256: '2', src: 'data:image/svg+xml;base64,PHN2ZyAvPg==', width: 24, height: 24 },
  },
};

// ── The files ─────────────────────────────────────────────────────────────────────────────────

test('the official files are vendored, each with its SOURCE.txt', () => {
  const { problems } = readOfficialFiles();
  assert.deepEqual(problems, [], `Not vendored yet:\n  - ${problems.join('\n  - ')}\nThen run: node scripts/vendor-official-marks.mjs`);
});

test('lib/officialMarkData.ts is generated from exactly those files', async () => {
  const { files, problems } = readOfficialFiles();
  if (problems.length) assert.fail('nothing vendored to check it against (see the test above)');
  const fresh = await buildData(files);
  assert.deepEqual(Object.keys(OFFICIAL_MARK_DATA).sort(), Object.keys(fresh).sort());
  const pairs = [['google', OFFICIAL_MARK_DATA.google, fresh.google]];
  for (const v of Object.keys(fresh.linkedin ?? {})) pairs.push([`linkedin ${v}`, OFFICIAL_MARK_DATA.linkedin?.[v], fresh.linkedin[v]]);
  assert.deepEqual(Object.keys(OFFICIAL_MARK_DATA.linkedin ?? {}).sort(), Object.keys(fresh.linkedin ?? {}).sort());
  for (const [name, had, want] of pairs) {
    assert.ok(had, `${name}: not in the module; run node scripts/vendor-official-marks.mjs`);
    assert.equal(had.file, want.file, name);
    assert.equal(had.sha256, want.sha256, `${name}: the vendored file changed since the module was generated`);
    assert.deepEqual([had.width, had.height], [want.width, want.height], name);
    if (want.src.startsWith('data:image/svg+xml')) {
      assert.equal(had.src, want.src, `${name}: the SVG is the vendored file's own bytes`);
    } else {
      // A scaled PNG: the same pixels (to within rounding across machines), never recoloured.
      const raw = async (src) => sharp(Buffer.from(src.split(',')[1], 'base64')).ensureAlpha().raw().toBuffer();
      const [a, b] = [await raw(had.src), await raw(want.src)];
      assert.equal(a.length, b.length, name);
      let worst = 0;
      for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(a[i] - b[i]));
      assert.ok(worst <= 2, `${name}: pixels differ by up to ${worst}`);
    }
  }
});

test('scaling keeps the whole mark at its own proportions', async () => {
  const { deriveRaster } = await import('../scripts/vendor-official-marks.mjs');
  const src = await sharp({ create: { width: 300, height: 200, channels: 4, background: { r: 52, g: 168, b: 83, alpha: 1 } } }).png().toBuffer();
  const r = await deriveRaster(src);
  assert.deepEqual([r.width, r.height], [72, 48]);
  const { data } = await sharp(r.buf).raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([...data.subarray(0, 4)], [52, 168, 83, 255], 'same colour');
});

test("LinkedIn's files are told apart by name: white, black, or the blue bug", () => {
  assert.equal(linkedinVariant('LI-In-Bug.svg'), 'blue');
  assert.equal(linkedinVariant('InBug-White.png'), 'white');
  assert.equal(linkedinVariant('InBug-Black.svg'), 'black');
});

test('lib/officialMarks.tsx and lib/officialMarkData.ts are byte-identical in the console and the template', () => {
  for (const f of ['officialMarks.tsx', 'officialMarkData.ts']) {
    assert.equal(read(`../src/lib/${f}`), read(`../../template/src/lib/${f}`), f);
  }
});

// ── Where the marks go ───────────────────────────────────────────────────────────────────────

test('the G goes beside a Google Business Profile link only', () => {
  assert.equal(officialMarkFor({ kind: 'google', url: 'https://g.page/sampleroofing' }, FAKE), 'google');
  assert.equal(officialMarkFor({ kind: 'Google', url: 'https://maps.google.com/?cid=1' }, FAKE), 'google');
  // Any other Google address is not a Business Profile link.
  assert.equal(officialMarkFor({ kind: 'other', url: 'https://www.google.com/maps/place/x' }, FAKE), null);
  // A "google" link on someone else's address is not Google.
  assert.equal(officialMarkFor({ kind: 'google', url: 'https://notgoogle.example/x' }, FAKE), null);
  assert.equal(officialMarkFor({ kind: 'linkedin', url: 'https://www.linkedin.com/company/x' }, FAKE), 'linkedin');
  assert.equal(officialMarkFor({ kind: 'LinkedIn', url: 'https://notlinkedin.com/x' }, FAKE), null);
  // Not vendored: no mark, so the footer keeps its plain symbol.
  assert.equal(officialMarkFor({ kind: 'google', url: 'https://g.page/sampleroofing' }, {}), null);
  assert.equal(officialMarkFor({ kind: 'linkedin', url: 'https://www.linkedin.com/company/x' }, {}), null);
});

test('a mark is its own file at its own proportions, decorative, with nothing to re-tint it', () => {
  const html = renderToStaticMarkup(React.createElement(OfficialMark, { id: 'google', data: FAKE }));
  assert.match(html, /^<img src="data:image\/png;base64,[^"]+" width="13" height="13" alt="" aria-hidden="true" loading="lazy" decoding="async" draggable="false" class="block shrink-0 select-none"\/>$/);
  assert.ok(!/style=|filter|opacity|mix-blend/.test(html));
  const src = read('../src/lib/officialMarks.tsx');
  assert.ok(!/filter|opacity|mix-blend|hue-rotate|grayscale|https?:\/\/[^\s'"]*\.(png|svg)/.test(src.replace(/\/\/[^\n]*/g, '')), 'no CSS that changes a mark, nothing fetched');
  assert.equal(renderToStaticMarkup(React.createElement(OfficialMark, { id: 'google', data: {} })), '', 'not vendored: nothing drawn');
});

test('the G sits in a white pill, with clear space its own width on every side', () => {
  assert.equal(GOOGLE_G_PX, 13);
  assert.deepEqual(googleClearSpace(FAKE), { padding: '13px', gap: '13px' });
  // A wide file: the clear space is the G's width, not its height.
  assert.deepEqual(googleClearSpace({ google: { ...FAKE.google, width: 96, height: 48 } }), { padding: '26px', gap: '26px' });
  assert.ok(GOOGLE_PILL_CLASS.split(' ').includes('bg-white'));
  assert.ok(!/hover:(bg|opacity|border|text)|opacity|filter/.test(GOOGLE_PILL_CLASS), 'hover never changes what is behind or on the G');
});

test('on a dark footer: the G always on its white pill; LinkedIn on one too unless there is a white bug', () => {
  // LinkedIn (brand.linkedin.com/in-logo, read 2026-11-18): "blue on a solid white background", or a
  // solid light one. Nothing allows the blue bug on a dark background, and Xander supplied blue only.
  assert.equal(onPill('google', FAKE), true);
  assert.equal(onPill('linkedin', FAKE), false, 'a white bug sits on the dark footer as it is');
  assert.equal(onPill('linkedin', { linkedin: { blue: FAKE.linkedin.blue } }), true, 'blue only: on the white pill');
  // Clear space inside the pill is the mark's own width at the size it is drawn.
  assert.deepEqual(markClearSpace('linkedin', { linkedin: { blue: { ...FAKE.linkedin.blue, width: 635, height: 540 } } }), {
    padding: `${Math.round((635 * LINKEDIN_BUG_PX) / 540)}px`, gap: `${Math.round((635 * LINKEDIN_BUG_PX) / 540)}px`,
  });
  assert.deepEqual(markClearSpace('google', FAKE), googleClearSpace(FAKE));
});

test('LinkedIn: the white bug on a dark footer when there is one, else the blue', () => {
  const src = (surface, data) => /src="([^"]+)"/.exec(renderToStaticMarkup(React.createElement(OfficialMark, { id: 'linkedin', surface, data })))?.[1];
  assert.equal(src('dark', FAKE), FAKE.linkedin.white.src);
  assert.equal(src('light', FAKE), FAKE.linkedin.blue.src);
  assert.equal(src('any', FAKE), FAKE.linkedin.blue.src);
  assert.equal(src('dark', { linkedin: { blue: FAKE.linkedin.blue } }), FAKE.linkedin.blue.src);
});

// ── The footers ──────────────────────────────────────────────────────────────────────────────

const FOOTERS = readdirSync(at('../src/components/catalog/footer')).filter((f) => f.endsWith('.tsx')).map((f) => f.replace(/\.tsx$/, ''));
const VERTICAL_FOOTERS = ['HvacFooter', 'RoofingFooter', 'PlumbingFooter', 'LawnFooter', 'DetailFooter', 'WashFooter', 'HvacFrameFooter', 'DetailLanesFooter', 'RoofingHorizonFooter', 'PlumbingDeskFooter', 'LawnPlanBarFooter'];
const footer = async (name) => {
  const mod = await import(`../src/components/catalog/footer/${name}.tsx`);
  return mod.default?.default ?? mod.default;
};

test('every footer draws them through lib/officialMarks, and the export carries it', () => {
  assert.equal(FOOTERS.length, 13);
  for (const f of FOOTERS) {
    const src = read(`../src/components/catalog/footer/${f}.tsx`);
    assert.match(src, /import \{[^}]*\bOfficialMark\b[^}]*\bofficialMarkFor\b[^}]*\} from '@\/lib\/officialMarks';/, f);
    assert.match(src, /sharedDeps: \[[^\]]*'@\/lib\/officialMarks'/, f);
    assert.ok(!/<OfficialMark[^>]*className/.test(src), `${f}: nothing tints a mark`);
  }
});

/** A site with these social pages as its own profiles (extensions.profiles), which is what every
 *  footer reads. Built from the roofing preset; the instant preview that used to build it is gone. */
const PROFILE_KINDS = new Set(['facebook', 'instagram', 'yelp', 'google', 'nextdoor', 'linkedin', 'youtube', 'tiktok', 'x']);
const profileOf = ({ platform, url }) => (PROFILE_KINDS.has(platform) ? { kind: platform, url } : { kind: 'other', url, label: 'Other' });
const siteWith = (socialPages) => {
  const preset = presetFor('roofing');
  return { content: { ...preset, extensions: { ...(preset.extensions ?? {}), profiles: socialPages.map(profileOf) } } };
};

test('the trade footers show the G in its white pill, and the LinkedIn bug, beside their names', async () => {
  assert.ok(OFFICIAL_MARK_DATA.google && OFFICIAL_MARK_DATA.linkedin, 'not vendored yet (see the first test)');
  const { content } = siteWith([
    { platform: 'google', url: 'https://g.page/sampleroofing' },
    { platform: 'linkedin', url: 'https://www.linkedin.com/company/sampleroofing' },
  ]);
  const g = OFFICIAL_MARK_DATA.google.src;
  const li = (OFFICIAL_MARK_DATA.linkedin.white ?? OFFICIAL_MARK_DATA.linkedin.blue).src;
  const pad = googleClearSpace().padding;
  for (const name of VERTICAL_FOOTERS) {
    const html = renderToStaticMarkup(React.createElement(await footer(name), { content }));
    const google = /<a href="https:\/\/g\.page\/sampleroofing"[^>]*>[\s\S]*?<\/a>/.exec(html)?.[0] ?? '';
    assert.match(google, /class="[^"]*\bbg-white\b/, `${name}: the white pill`);
    assert.ok(google.includes(`style="padding:${pad};gap:${pad}"`), `${name}: clear space`);
    assert.ok(google.includes(`src="${g}"`) && google.endsWith('Google</a>'), `${name}: the G beside "Google"`);
    const linkedin = /<a href="https:\/\/www\.linkedin\.com\/company\/sampleroofing"[^>]*>[\s\S]*?<\/a>/.exec(html)?.[0] ?? '';
    assert.ok(linkedin.includes(`src="${li}"`) && linkedin.endsWith('LinkedIn</a>'), `${name}: the "in" bug beside "LinkedIn"`);
    if (onPill('linkedin')) {
      const lp = markClearSpace('linkedin').padding;
      assert.match(linkedin, /class="[^"]*\bbg-white\b/, `${name}: the blue bug on the white pill, never on the dark footer`);
      assert.ok(linkedin.includes(`style="padding:${lp};gap:${lp}"`), `${name}: LinkedIn clear space`);
    }
  }
});

test('the generic footers show them too, named by aria-label', async () => {
  assert.ok(OFFICIAL_MARK_DATA.google && OFFICIAL_MARK_DATA.linkedin, 'not vendored yet (see the first test)');
  const { content } = siteWith([]);
  const social = [
    { label: 'Google', href: 'https://g.page/sampleroofing' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/company/sampleroofing' },
  ];
  for (const name of ['FooterMinimal', 'FooterColumns']) {
    const html = renderToStaticMarkup(React.createElement(await footer(name), { content: { ...content, footer: { ...content.footer, social } } }));
    assert.match(html, new RegExp(`aria-label="Google" class="[^"]*\\bbg-white\\b[^"]*" style="padding:${googleClearSpace().padding}"><img src="${OFFICIAL_MARK_DATA.google.src.slice(0, 40).replace(/[+/]/g, '\\$&')}`), name);
    assert.match(html, new RegExp(`aria-label="LinkedIn"[^>]*><img src="${OFFICIAL_MARK_DATA.linkedin.blue.src.slice(0, 40).replace(/[+/]/g, '\\$&')}`), name);
  }
});
