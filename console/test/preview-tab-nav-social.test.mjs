// The lead's site preview, 2026-11-18 (Xander):
//   1. "Preview site" opens the preview in its own tab at /leads/live/{slug}: the business name as
//      a slug, a name two leads share gets the lead's own suffix, and an address never shows the
//      wrong lead (a shared plain slug lists them; an unknown one is not found);
//   3. the preview nav's Areas arrow sits to the right of the word, inline, never under it;
//   5. every footer shows the site's social profiles with an accessible name, and the preview's
//      footer shows the lead card's social pages, none when there are none.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { baseSlug, idSuffix, leadSlugs, previewHref, resolveLeadSlug } from '../src/lib/leadSlug.ts';
import { buildLeadPreview, previewProfiles } from '../src/lib/lead-preview.ts';
import { leadSitePatch } from '../src/lib/leadFacts.ts';
import { presetFor } from '../src/lib/verticals.ts';
import { CONTENT } from '../src/data/site.ts';

globalThis.React = React;
const SRC = fileURLToPath(new URL('../src', import.meta.url));
// Line endings normalised on read: a Windows checkout has CRLF (git autocrlf), and patterns here expect \n.
const read = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');

const lead = (id, businessName, extra = {}) => ({ id, businessName, receivedAt: 1, source: 'manual', stage: 'new', name: '', phone: '', planInterest: null, activity: [], ...extra });

// ── 1. The tab ──────────────────────────────────────────────────────────────────────────────────

test('the slug is the business name: lowercase, hyphens, punctuation stripped, hyphens collapsed', () => {
  assert.equal(baseSlug('Rivera Heating & Air'), 'rivera-heating-air');
  assert.equal(baseSlug("  Joe's   Plumbing, LLC. "), 'joes-plumbing-llc');
  assert.equal(baseSlug('A -- B'), 'a-b');
  assert.equal(baseSlug('Café Détail'), 'cafe-detail');
  assert.equal(baseSlug('&&&'), 'lead');
  assert.equal(previewHref('rivera-heating-air'), '/leads/live/rivera-heating-air');
});

test('two leads with one name each get their own suffixed address, deterministically', () => {
  const a = lead('a1b2c3d4-0000', 'Rivera Heating & Air');
  const b = lead('ff99ee88-1111', 'Rivera Heating & Air');
  const c = lead('cccccccc-2222', 'Peak Air');
  const slugs = leadSlugs([a, b, c]);
  assert.equal(slugs.get('a1b2c3d4-0000'), 'rivera-heating-air-a1b2c3');
  assert.equal(slugs.get('ff99ee88-1111'), 'rivera-heating-air-ff99ee');
  assert.equal(slugs.get('cccccccc-2222'), 'peak-air');
  // Same answer whatever order the board lists them in.
  assert.deepEqual([...leadSlugs([c, b, a]).entries()].sort(), [...slugs.entries()].sort());
  assert.equal(idSuffix('AB-12_cd/xyz'), 'ab12cd');
});

test('an address never shows the wrong lead', () => {
  const a = lead('a1b2c3d4-0000', 'Rivera Heating & Air');
  const b = lead('ff99ee88-1111', 'Rivera Heating & Air');
  const c = lead('cccccccc-2222', 'Peak Air');
  // Each suffixed address is its own lead.
  assert.equal(resolveLeadSlug([a, b, c], 'rivera-heating-air-a1b2c3').lead.id, a.id);
  assert.equal(resolveLeadSlug([a, b, c], 'rivera-heating-air-ff99ee').lead.id, b.id);
  // A shared plain name lists both instead of picking one.
  const shared = resolveLeadSlug([a, b, c], 'rivera-heating-air');
  assert.equal(shared.kind, 'shared');
  assert.deepEqual(shared.leads.map((l) => l.id).sort(), [a.id, b.id].sort());
  // A unique name resolves on its plain slug.
  assert.equal(resolveLeadSlug([a, b, c], 'peak-air').lead.id, c.id);
  // When one of the pair is deleted, the other's suffixed address still shows it, and the deleted
  // one's address is not found: never handed to the survivor.
  assert.equal(resolveLeadSlug([b, c], 'rivera-heating-air-ff99ee').lead.id, b.id);
  assert.equal(resolveLeadSlug([b, c], 'rivera-heating-air-a1b2c3').kind, 'none');
  // A business literally named like another's suffixed address: both listed, neither guessed.
  const lookalike = lead('99999999-3333', 'Rivera Heating Air a1b2c3');
  assert.equal(resolveLeadSlug([a, b, lookalike], 'rivera-heating-air-a1b2c3').kind, 'shared');
  assert.equal(resolveLeadSlug([a, b, c], 'nobody-here').kind, 'none');
  assert.equal(resolveLeadSlug([a, b, c], '').kind, 'none');
});

test('"Preview site" opens the tab, and the route resolves the address and is not-found otherwise', () => {
  // The Site preview left the sales tool for the board on 2026-11-18 (BoardSitePreview).
  const modal = read('components/leads/BoardSitePreview.tsx');
  assert.match(modal, /window\.open\(previewHref\(slug\), '_blank', 'noopener'\)/);
  assert.match(modal, /onOpenPreview=\{openPreview\}/);
  assert.ok(!/LeadSitePreview/.test(modal.replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '')), 'no overlay in the window');
  // The board passes each lead's address, computed over every lead so shared names get suffixes.
  assert.match(modal, /previewSlugs\.get\(lead\.id\)/);
  // The board stopped mounting the window on 2026-11-27 (Leads Board v5: the Site builds strip
  // replaced it). The window and the route are what's left; removing them is a separate cleanup.
  assert.ok(!/<BoardSitePreview/.test(read('components/leads/LeadsView.tsx')));
  const route = read('app/leads/live/[slug]/page.tsx');
  assert.match(route, /resolveLeadSlug\(leads, slug\)/);
  assert.match(route, /if \(match\.kind === 'none'\) notFound\(\);/);
  assert.match(route, /<LeadPreviewPage lead=\{withSanitizedNotes\(match\.lead\)\} \/>/);
  assert.ok(existsSync(join(SRC, 'app/leads/live/[slug]/not-found.tsx')), 'a clear not-found page');
});

// ── 3. The Areas arrow ──────────────────────────────────────────────────────────────────────────

// Retired 2026-11-18: the arrow is the template nav's own CaretDown now (#169), inline beside
// "Areas" as beside "Services"; the preview's injected arrow is gone (test/preview-wiring.test.mjs).
test('the Areas arrow is the template nav\'s own, not one the preview draws', () => {
  const preview = read('components/leads/preview/LeadSitePreview.tsx');
  assert.ok(!/AREAS_CARET_CSS|lp-areas-caret|::after/.test(preview));
});

// ── 5. Social icons ─────────────────────────────────────────────────────────────────────────────

const PROFILES = [
  { kind: 'facebook', url: 'https://www.facebook.com/peakair' },
  { kind: 'instagram', url: 'https://www.instagram.com/peakair' },
];

async function footerHtml(file, content) {
  const mod = await import(`../src/components/catalog/footer/${file}.tsx`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, { content }));
}

test('every footer shows the site\'s social profiles, each link with an accessible name', async () => {
  const vertical = { HvacFooter: 'hvac', RoofingFooter: 'roofing', LawnFooter: 'lawn-care', PlumbingFooter: 'plumbing', DetailFooter: 'car-detailing', WashFooter: 'pressure-washing' };
  for (const [file, v] of Object.entries(vertical)) {
    const base = presetFor(v);
    const html = await footerHtml(file, { ...base, extensions: { ...base.extensions, profiles: PROFILES } });
    for (const [href, name] of [['https://www.facebook.com/peakair', 'Facebook'], ['https://www.instagram.com/peakair', 'Instagram']]) {
      assert.match(html, new RegExp(`href="${href.replace(/[./]/g, '\\$&')}"[^>]*>[\\s\\S]{0,2500}?${name}`), `${file}: ${name}`);
    }
    // Only the profiles the site has: none, no block.
    const none = await footerHtml(file, { ...base, extensions: { ...base.extensions, profiles: [] } });
    assert.ok(!/facebook\.com|instagram\.com/.test(none), `${file} invents no profile`);
  }
  // The two generic footers: icon links named by aria-label, from footer.social.
  for (const file of ['FooterColumns', 'FooterMinimal']) {
    const html = await footerHtml(file, { ...CONTENT, footer: { ...CONTENT.footer, social: [{ label: 'Facebook', href: 'https://www.facebook.com/peakair' }] } });
    assert.match(html, /href="https:\/\/www\.facebook\.com\/peakair"[^>]*aria-label="Facebook"/, file);
    const none = await footerHtml(file, { ...CONTENT, footer: { ...CONTENT.footer, social: [] }, extensions: { ...(CONTENT.extensions ?? {}), profiles: [] } });
    assert.ok(!/facebook\.com/.test(none), `${file} invents no profile`);
  }
});

test('the preview footer shows the lead card\'s social pages, and none when there are none', async () => {
  const withPages = lead('l1', 'Peak Air', {
    trades: [{ kind: 'vertical', id: 'hvac' }],
    socialPages: [
      { platform: 'facebook', url: 'https://www.facebook.com/peakair' },
      { platform: 'linkedin', url: 'https://www.linkedin.com/company/peakair' },
    ],
  });
  assert.deepEqual(previewProfiles(withPages), [
    { kind: 'facebook', url: 'https://www.facebook.com/peakair' },
    // A kind of its own since @jdd/schema v1.39.0 (2026-11-17); it was "other" with a label before.
    { kind: 'linkedin', url: 'https://www.linkedin.com/company/peakair' },
  ]);
  const content = buildLeadPreview(withPages).content;
  assert.deepEqual(content.extensions.profiles, previewProfiles(withPages));
  const html = await footerHtml('HvacFooter', content);
  // The name inside the same link. Not a character window: LinkedIn's own bug (PR #174) is an
  // inline image of the vendored file, longer than any fixed window.
  assert.match(html, /href="https:\/\/www\.facebook\.com\/peakair"[^>]*>(?:(?!<\/a>)[\s\S])*Facebook<\/a>/);
  assert.match(html, /href="https:\/\/www\.linkedin\.com\/company\/peakair"[^>]*>(?:(?!<\/a>)[\s\S])*LinkedIn<\/a>/);
  // No pages on the card: no profiles, so no block.
  const bare = buildLeadPreview(lead('l2', 'Peak Air', { trades: [{ kind: 'vertical', id: 'hvac' }] })).content;
  assert.deepEqual(bare.extensions.profiles, []);
  assert.ok(!/facebook\.com|linkedin\.com/.test(await footerHtml('HvacFooter', bare)));
  // Preview only: the card's social pages don't carry into the client's site.
  assert.ok(!Object.keys(leadSitePatch(withPages)).some((k) => k.includes('profiles')));
});
