// The Studio drew the wrong page header on five of the six verticals (found 2026-11-26).
//
// vertical-templates.tsx gives each vertical its own page header for Services, About and Contact
// (RoofingPageHeader, LawnPageHeader, ...), and the export writes that header into the client's
// repo. compose-page.tsx mapped only HvacPageHeader and drew PageHeaderSimple for every other
// name, so roofing, lawn care, plumbing, car detailing and pressure washing previewed a header
// that never ships. A mobile check of those pages in the Studio was checking the wrong component.
//
// HVAC's own header was drawn without the Studio's content as well. Headers that show a photo read
// it from content.images.hero.slides and fall back to the template's sample CONTENT, so the Studio
// showed the sample photo instead of the client's.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

globalThis.React = React;

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(path.join(ROOT, p), 'utf8').replace(/\r\n/g, '\n');

/** The Services/About/Contact header each vertical places (its service and town headers render elsewhere). */
function verticalPageHeaders() {
  const src = read('src/app/c/[slug]/build/vertical-templates.tsx');
  return [...new Set([...src.matchAll(/S\('pageHeader', '(\w+PageHeader)'\)/g)].map((m) => m[1]))];
}

test('every template page header is one of the eleven, so the check below covers them all', () => {
  assert.deepEqual(verticalPageHeaders().sort(), [
    'DetailLanesPageHeader', 'DetailPageHeader', 'HvacFramePageHeader', 'HvacPageHeader', 'LawnPageHeader', 'LawnPlanBarPageHeader', 'PlumbingDeskPageHeader', 'PlumbingPageHeader', 'RoofingHorizonPageHeader', 'RoofingPageHeader', 'WashPageHeader',
  ]);
});

test("the Studio draws each vertical's own page header, with the client's photo", async () => {
  // Loaded here, after globalThis.React is set: the catalog builds JSX when its modules load.
  const { renderSection } = await import('../src/app/c/[slug]/build/compose-page.tsx');
  const { CONTENT } = await import('../src/data/site.ts');
  const header = { eyebrow: 'Who you are calling', title: 'The story behind Autobridge', sub: 'Since 2008.', cta: { label: 'Talk to John', href: '/contact' } };
  const content = {
    ...CONTENT,
    images: { ...CONTENT.images, hero: { ...CONTENT.images.hero, slides: [
      { url: 'https://example.com/client-photo-one.jpg', alt: 'one' },
      { url: 'https://example.com/client-photo-two.jpg', alt: 'two' },
    ] } },
    subpages: { ...(CONTENT.subpages ?? {}), about: { header } },
  };
  const page = { route: 'about', label: 'About', pageType: 'about', sections: [] };
  const draw = (node) => renderToStaticMarkup(React.createElement(React.Fragment, null, node));

  for (const name of verticalPageHeaders()) {
    const mod = await import(`../src/components/catalog/pageHeader/${name}.tsx`);
    const studio = draw(renderSection({ categoryId: 'pageHeader', name }, page, [], content));
    const shipped = draw(React.createElement(mod.default, { data: header, editPrefix: 'subpages.about.header', content }));
    assert.equal(studio, shipped, `${name}: the Studio draws the header the export ships`);
    if (mod.meta?.consumes?.includes('images.hero.slides')) {
      assert.match(studio, /client-photo-two\.jpg/, `${name}: the client's photo, not the template's sample`);
    }
  }
});
