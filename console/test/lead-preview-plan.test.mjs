// The lead's site preview renders each template exactly as an exported site on the lead's plan would
// (Xander, 2026-11-21). With Starter picked for a lead, the preview's forms showed the AI-call consent
// box and no message box: buildLeadPreview never stamped the plan, so every catalog form read the
// preset's `_meta.selectedPlan: "growth"`. An export stamps the client's plan there (withPlan,
// seedClientFolder), and the catalog's forms pick email or phone mode from it.
//
// On Starter every form is email mode (@jdd/ui v1.8.0+, test/starter-form-message.test.mjs): a
// required message box, "Send", the "Tell us what you need" heading default, and no AI-call consent.
//
// The two logos (2026-11-19): the monogram (images.nav.logoImage) in the nav and the wordmark
// (images.footer.logoImage) in the footer. The preview's photo picker had no place for either, so a
// prospect's marks couldn't be shown. They are two more preview photo slots, 'monogram' and 'logo',
// named with the Photos step's approved titles (lib/photo-wording.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildLeadPreview } from '../src/lib/lead-preview.ts';
import { LEAD_TRADE_VERTICALS } from '../src/lib/leadTypes.ts';
import { parsePreviewPhotos, slotLabel, previewPhotosActivity } from '../src/lib/leadPreviewPhotos.ts';
import { PHOTO_WORDS } from '../src/lib/photo-wording.ts';

globalThis.React = React;
const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
const HEADING = 'Tell us what you need';
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&#x27;|&apos;/g, "'").replace(/&amp;/g, '&').replace(/\s+/g, ' ');

const LEAD = {
  id: 'l1', receivedAt: 1, source: 'manual', stage: 'new', name: 'Sam', businessName: 'Sample Heating & Air',
  phone: '(407) 555-0100', planInterest: null, activity: [],
  trades: [{ kind: 'vertical', id: 'hvac' }],
  mainTown: 'Kissimmee, FL', serviceTowns: ['St. Cloud, FL'],
  services: ['AC Repair', 'Furnace Repair'],
};
const lead = (vertical, plan, extra = {}) => ({ ...LEAD, trades: [{ kind: 'vertical', id: vertical }], planInterest: plan, ...extra });

/** The preview's page as LeadSitePreview draws it: the template's composition through pageNodes. */
async function drawPage(model, pageType) {
  const cats = await import('../src/app/c/[slug]/build/categories.tsx');
  const pn = await import('../src/app/c/[slug]/build/page-nodes.tsx');
  const vtm = await import('../src/app/c/[slug]/build/vertical-templates.tsx');
  const buildCategories = cats.buildCategories ?? cats.default?.buildCategories;
  const pageNodes = pn.pageNodes ?? pn.default?.pageNodes;
  const verticalTemplateFor = vtm.verticalTemplateFor ?? vtm.default?.verticalTemplateFor;
  const comp = verticalTemplateFor(model.vertical).build();
  const page = comp.pages.find((p) => p.pageType === pageType);
  return pageNodes(page, comp.chrome, buildCategories(model.content), model.content).map((n) => ({
    key: n.key,
    html: renderToStaticMarkup(React.createElement(React.Fragment, null, n.node)),
  }));
}
const forms = (html) => html.match(/<form[\s\S]*?<\/form>/g) ?? [];

test('the preview carries the lead\'s plan into the site, as an export does', () => {
  for (const plan of ['starter', 'growth', 'enterprise']) {
    assert.equal(buildLeadPreview(lead('hvac', plan)).content._meta.selectedPlan, plan, plan);
  }
  // No plan picked yet: the template's own, Growth.
  assert.equal(buildLeadPreview(lead('hvac', null)).content._meta.selectedPlan, 'growth');
});

for (const vertical of LEAD_TRADE_VERTICALS) {
  test(`${vertical} on Starter: every form on home and contact is email mode, with the hero form headed "${HEADING}"`, async () => {
    const model = buildLeadPreview(lead(vertical, 'starter'));
    for (const pageType of ['home', 'contact']) {
      const sections = await drawPage(model, pageType);
      const all = sections.flatMap((s) => forms(s.html));
      assert.ok(all.length > 0, `${pageType}: no form`);
      for (const f of all) {
        assert.match(f, /<textarea[^>]*name="message"[^>]*aria-required="true"|<textarea[^>]*aria-required="true"[^>]*name="message"/, `${pageType}: a form with no required message box`);
        assert.doesNotMatch(f, /name="callConsent"/, `${pageType}: the AI-call consent box on Starter`);
        const button = f.match(/<button[^>]*type="submit"[^>]*>([\s\S]*?)<\/button>/)[1].replace(/<[^>]+>/g, '').trim();
        assert.equal(button, 'Send', `${pageType}: the button`);
      }
    }
    const hero = (await drawPage(model, 'home')).find((s) => /-hero-/.test(s.key));
    assert.equal(forms(hero.html).length, 1, 'no form in the hero');
    assert.ok(text(hero.html).includes(HEADING), 'the hero form is not headed with the default');
  });

  test(`${vertical} on Growth: the hero has its form, with the AI-call consent box and no required message box`, async () => {
    const model = buildLeadPreview(lead(vertical, 'growth'));
    const hero = (await drawPage(model, 'home')).find((s) => /-hero-/.test(s.key));
    const [f] = forms(hero.html);
    assert.ok(f, 'no form in the hero');
    assert.match(f, /name="callConsent"/);
    // Lawn's hero carries the picked plan as an optional message (LawnHero, withMessage): only
    // Starter's is required.
    assert.doesNotMatch(f, /<textarea[^>]*aria-required="true"/);
  });
}

test('the monogram and the wordmark are preview photo slots, named as the Photos step names them', () => {
  const r = parsePreviewPhotos({ monogram: { kind: 'link', url: 'https://example.com/m.png' }, logo: { kind: 'link', url: 'https://example.com/w.png' } }, 'l1');
  assert.ok(r.ok, r.error);
  assert.equal(r.photos.monogram.url, 'https://example.com/m.png');
  assert.equal(r.photos.logo.url, 'https://example.com/w.png');
  assert.equal(slotLabel('monogram'), PHOTO_WORDS.monogram.title);
  assert.equal(slotLabel('logo'), PHOTO_WORDS.wordmark.title);
  const trail = previewPhotosActivity({}, r.photos, []).map((a) => a.text);
  assert.deepEqual(trail.sort(), ['Preview photo set: Monogram', 'Preview photo set: Wordmark']);
});

test('a chosen monogram shows in the nav and a chosen wordmark in the footer', async () => {
  const M = 'https://example.com/monogram.png';
  const W = 'https://example.com/wordmark.png';
  for (const vertical of LEAD_TRADE_VERTICALS) {
    const model = buildLeadPreview(lead(vertical, 'growth', { previewPhotos: { monogram: { kind: 'link', url: M }, logo: { kind: 'link', url: W } } }));
    assert.equal(model.content.images.nav.logoImage, M, vertical);
    assert.equal(model.content.images.footer.logoImage, W, vertical);
    const sections = await drawPage(model, 'home');
    const nav = sections.find((s) => /-nav-/.test(s.key)).html;
    const footer = sections.find((s) => /-footer-/.test(s.key)).html;
    assert.ok(nav.includes(M), `${vertical}: the nav doesn't show the monogram`);
    assert.ok(footer.includes(W), `${vertical}: the footer doesn't show the wordmark`);
  }
});

test('the preview\'s photo picker offers the monogram and the wordmark, in the Photos step\'s words', () => {
  const src = read('components/leads/PreviewPhotos.tsx');
  assert.match(src, /slot: 'monogram'/);
  assert.match(src, /slot: 'logo'/);
  assert.match(src, /PHOTO_WORDS\.monogram\.title/);
  assert.match(src, /PHOTO_WORDS\.wordmark\.title/);
  assert.match(src, /PHOTO_WORDS\.monogram\.upload/);
  assert.match(src, /PHOTO_WORDS\.wordmark\.upload/);
});
