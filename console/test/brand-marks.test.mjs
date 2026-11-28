// Real brand marks for the social links (Xander, 2026-11-18): each platform's own logo mark from
// Simple Icons (CC0) at a pinned version, vendored as committed files, drawn unmodified in one
// colour, in the lead preview's footer and in every client footer (all 7 catalog footers). A
// platform Simple Icons doesn't carry keeps the footer's plain symbol; the list of those is pinned
// here, so a mark added later, or one lost, shows up as a failure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BRAND_MARKS, BrandMark, SIMPLE_ICONS_VERSION, brandMarkFor } from '../src/lib/brandMarks.tsx';
import { SIMPLE_ICONS_VERSION as SCRIPT_VERSION, SLUGS } from '../scripts/vendor-brand-marks.mjs';
import { SOCIAL_PLATFORMS } from '../src/lib/leadSocialPages.ts';
import { presetFor } from '../src/lib/verticals.ts';
import { profileLinks } from '../src/lib/serviceLinks.ts';
import { officialMarkFor } from '../src/lib/officialMarks.tsx';
// tsx compiles JSX to classic React.createElement calls (see brand-chrome.test.mjs).
globalThis.React = React;

const at = (rel) => fileURLToPath(new URL(rel, import.meta.url));
const read = (rel) => readFileSync(at(rel), 'utf8');
const VENDOR = `../vendor/simple-icons-${SIMPLE_ICONS_VERSION}`;

/** A real page address for each platform the lead card offers. */
const SAMPLE_URL = {
  facebook: 'https://www.facebook.com/sampleroofing',
  instagram: 'https://www.instagram.com/sampleroofing',
  linkedin: 'https://www.linkedin.com/company/sampleroofing',
  yelp: 'https://www.yelp.com/biz/sample-roofing-orlando',
  google: 'https://g.page/sampleroofing',
  nextdoor: 'https://nextdoor.com/pages/sample-roofing-orlando-fl',
  youtube: 'https://www.youtube.com/@sampleroofing',
  tiktok: 'https://www.tiktok.com/@sampleroofing',
  x: 'https://x.com/sampleroofing',
  other: 'https://example.com/sample-roofing',
};
/** Platforms with no vetted mark. Simple Icons' Nextdoor is the full "nextdoor" wordmark in a 24 by
 *  24 box, which at footer size draws as an unreadable line (seen in the browser, 2026-11-17), so
 *  Nextdoor keeps the neutral symbol. LinkedIn (removed from Simple Icons at LinkedIn's request)
 *  and Google (its G only in full colour, and Simple Icons' is one colour) come from the
 *  platforms' own files instead: lib/officialMarks.tsx, console/test/official-brand-marks.test.mjs. */
const NO_VETTED_MARK = ['nextdoor'];

test('the marks are Simple Icons\' own files, vendored at one pinned version, unmodified', () => {
  assert.match(SIMPLE_ICONS_VERSION, /^\d+\.\d+\.\d+$/, 'an exact version, never a range');
  assert.equal(SCRIPT_VERSION, SIMPLE_ICONS_VERSION, 'the vendoring script and the module pin the same version');
  const manifest = JSON.parse(read(`${VENDOR}/manifest.json`));
  assert.equal(manifest.version, SIMPLE_ICONS_VERSION);
  assert.equal(manifest.license, 'CC0-1.0');
  assert.match(read(`${VENDOR}/LICENSE.md`), /CC0/);
  assert.deepEqual(Object.keys(BRAND_MARKS).sort(), Object.keys(SLUGS).sort());
  for (const [id, mark] of Object.entries(BRAND_MARKS)) {
    const svg = read(`${VENDOR}/${id}.svg`);
    assert.match(svg, /viewBox="0 0 24 24"/, id);
    const paths = [...svg.matchAll(/<path d="([^"]+)"/g)].map((m) => m[1]);
    assert.deepEqual(paths, [mark.path], `${id}: the module's path is the vendored file's, byte for byte`);
    assert.equal(mark.title, manifest.marks[id].title);
  }
  // Committed files only: nothing fetched at build or run time.
  const src = read('../src/lib/brandMarks.tsx');
  assert.ok(!/https?:\/\/(cdn|unpkg|jsdelivr)|fetch\(|<img/i.test(src));
});

test('lib/brandMarks.tsx is byte-identical in the console and the template', () => {
  assert.equal(read('../src/lib/brandMarks.tsx'), read('../../template/src/lib/brandMarks.tsx'));
});

test('every platform the lead card offers has its mark, except the pinned few with none vetted', () => {
  const missing = [];
  for (const platform of SOCIAL_PLATFORMS) {
    if (platform === 'other') continue;
    // As the site's own profile, then through the footer's own list.
    const profile = profileOf({ platform, url: SAMPLE_URL[platform] });
    const [link] = profileLinks({ extensions: { profiles: [profile] } });
    assert.ok(link, `${platform}: the footer lists it`);
    const mark = brandMarkFor(link) ?? officialMarkFor(link);
    if (!mark) missing.push(platform);
    else assert.equal(mark, platform, `${platform}: its own brand's mark`);
  }
  assert.deepEqual(missing, NO_VETTED_MARK);
  // "Other" is never given a brand's mark.
  assert.equal(brandMarkFor({ kind: 'other', url: SAMPLE_URL.other }), null);
  // A look-alike host is not the brand.
  assert.equal(brandMarkFor({ kind: 'other', url: 'https://notyoutube.com/@x' }), null);
  assert.equal(brandMarkFor({ kind: 'other', url: 'https://youtubeXcom.example/@x' }), null);
});

test("Google's G is never drawn in one colour: not by kind, not by address", () => {
  // Google: "Always use the full-color Google G" and never change its colour (2026-11-17).
  assert.ok(!('google' in BRAND_MARKS), 'a single-colour G is in the marks');
  for (const url of ['https://g.page/sampleroofing', 'https://maps.google.com/?cid=1', 'https://www.google.com/maps/place/x', 'https://goo.gl/maps/x']) {
    assert.equal(brandMarkFor({ kind: 'google', url }), null, url);
    assert.equal(brandMarkFor({ kind: 'other', url }), null, url);
  }
  assert.ok(!/google/i.test(read('../scripts/vendor-brand-marks.mjs').match(/export const SLUGS = \{[\s\S]*?\};/)[0]), 'the vendoring script still takes the G');
});

test('a mark is drawn as published: square, unstretched, one colour, decorative', () => {
  const svg = renderToStaticMarkup(React.createElement(BrandMark, { id: 'facebook', size: 15 }));
  assert.match(svg, /^<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true" focusable="false">/);
  assert.ok(svg.includes(`<path d="${BRAND_MARKS.facebook.path}"></path>`));
  assert.ok(!/preserveAspectRatio="none"|transform=/.test(svg));
});

const FOOTERS = readdirSync(at('../src/components/catalog/footer')).filter((f) => f.endsWith('.tsx')).map((f) => f.replace(/\.tsx$/, ''));
const VERTICAL_FOOTERS = ['HvacFooter', 'RoofingFooter', 'PlumbingFooter', 'LawnFooter', 'DetailFooter', 'WashFooter', 'HvacFrameFooter', 'DetailLanesFooter', 'RoofingHorizonFooter', 'PlumbingDeskFooter', 'LawnPlanBarFooter'];
const BRAND_ICON_NAMES = /\b(FacebookLogo|InstagramLogo|GoogleLogo|LinkedinLogo|YoutubeLogo|TiktokLogo|XLogo|TwitterLogo|Star|Storefront)\b/;

test('all 13 footers draw the marks from lib/brandMarks, never an icon set\'s look-alike, never re-tinted', () => {
  assert.equal(FOOTERS.length, 13, FOOTERS.join(', '));
  for (const f of FOOTERS) {
    const src = read(`../src/components/catalog/footer/${f}.tsx`);
    assert.ok(src.includes("import { BrandMark, brandMarkFor } from '@/lib/brandMarks';"), f);
    assert.match(src, /sharedDeps: \['@\/lib\/brandMarks'/, `${f}: the export carries it`);
    const phosphor = src.match(/import \{([^}]*)\} from '@phosphor-icons\/react';/)?.[1] ?? '';
    assert.ok(!BRAND_ICON_NAMES.test(phosphor), `${f}: no Phosphor brand look-alikes (${phosphor.trim()})`);
    assert.ok(!/<BrandMark[^>]*className/.test(src), `${f}: a mark takes the link's own colour`);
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
const pages = Object.entries(SAMPLE_URL).map(([platform, url]) => ({ platform, url }));
const footer = async (name) => {
  const mod = await import(`../src/components/catalog/footer/${name}.tsx`);
  return mod.default?.default ?? mod.default;
};

test('the trade footers show each brand\'s mark beside its name', async () => {
  const { content } = siteWith(pages);
  for (const name of VERTICAL_FOOTERS) {
    const html = renderToStaticMarkup(React.createElement(await footer(name), { content }));
    for (const id of Object.keys(BRAND_MARKS)) {
      assert.ok(html.includes(BRAND_MARKS[id].path), `${name}: ${id}'s mark`);
    }
    // The links keep their names (Nextdoor and Other keep the plain symbol).
    for (const label of ['Facebook', 'Instagram', 'LinkedIn', 'Yelp', 'Google', 'Nextdoor', 'YouTube', 'TikTok']) {
      assert.ok(html.includes(`${label}</a>`), `${name}: ${label}`);
    }
  }
});

test('the two generic footers show the marks with their aria-labels; an unknown one keeps its name', async () => {
  const { content } = siteWith([]);
  const social = [
    { label: 'Facebook', href: SAMPLE_URL.facebook },
    { label: 'YouTube', href: SAMPLE_URL.youtube },
    { label: 'Houzz', href: 'https://www.houzz.com/pro/sample' },
  ];
  for (const name of ['FooterMinimal', 'FooterColumns']) {
    const html = renderToStaticMarkup(React.createElement(await footer(name), { content: { ...content, footer: { ...content.footer, social } } }));
    assert.match(html, new RegExp(`aria-label="Facebook"[^>]*><svg[^>]*><path d="${BRAND_MARKS.facebook.path.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`), name);
    assert.ok(html.includes(BRAND_MARKS.youtube.path), `${name}: YouTube by its name`);
    assert.match(html, /aria-label="Houzz"[^>]*><span class="text-xs"><span>Houzz<\/span><\/span>/, `${name}: no mark, its name`);
    // A mark's link dims on hover rather than taking the accent colour.
    assert.match(html, /aria-label="Facebook" class="[^"]*hover:opacity-70"/, name);
  }
});
