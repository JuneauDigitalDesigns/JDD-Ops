// The lead's site preview is wired to the real vertical templates (Xander, 2026-11-18): a template
// edit reaches the preview by itself, because the preview draws the template's own catalog
// components (console/src/components/catalog), the very files the export imports into a client's
// repo, assembled by the same rules. What the preview adds (the X, the spoke note, the photo credit,
// the Colors tab, the Areas menu, link routing) are layers over the frame, never a copy or an
// override of a template component.
//
// It wasn't quite so until today: the preview wrapped every section, nav included, in a <div> of its
// own, so the template's sticky nav scrolled away and nothing revealed on scroll, unlike the live site.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { buildLeadPreview } from '../src/lib/lead-preview.ts';
// tsx compiles JSX to classic React.createElement calls (see brand-chrome.test.mjs).
globalThis.React = React;

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (rel) => readFileSync(join(SRC, rel), 'utf8');
const BUILD = 'app/c/[slug]/build';
const unwrap = (m) => (m.default?.default ? { ...m, ...m.default } : m);
const { verticalTemplateFor, verticalServicePage } = unwrap(await import(`../src/${BUILD}/vertical-templates.tsx`));
const { buildCategories } = unwrap(await import(`../src/${BUILD}/categories.tsx`));
const { pageNodes } = unwrap(await import(`../src/${BUILD}/page-nodes.tsx`));

const VERTICALS = ['hvac', 'roofing', 'plumbing', 'lawn-care', 'car-detailing'];

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
}
const ALL_SOURCE = walk(SRC).filter((f) => /\.tsx?$/.test(f));

/** Every section a vertical's preview can draw: chrome, its pages, and its service, town, spoke and areas pages. */
function refsOf(vertical) {
  const vt = verticalTemplateFor(vertical);
  const comp = vt.build();
  return [
    comp.chrome.nav,
    comp.chrome.footer,
    ...comp.pages.flatMap((p) => p.sections),
    ...(verticalServicePage(vertical, 'sample', 'Sample')?.sections ?? []),
    ...(vt.areaSections?.() ?? []),
    ...(vt.spokeSections?.() ?? []),
    ...(vt.areasIndexSections?.() ?? []),
  ];
}

test('every section the preview draws is the catalog file the export imports, imported from that path', () => {
  const registry = read(`${BUILD}/categories.tsx`) + read(`${BUILD}/compose-page.tsx`);
  // The export writes `import X from '@/components/catalog/<category>/<X>'` for each section.
  assert.ok(read('lib/export.ts').includes("`import ${r.name} from '@/components/catalog/${r.categoryId}/${r.name}';`"));
  for (const vertical of VERTICALS) {
    for (const ref of refsOf(vertical)) {
      const at = `components/catalog/${ref.categoryId}/${ref.name}.tsx`;
      assert.ok(existsSync(join(SRC, at)), `${vertical}: ${at}`);
      assert.match(
        registry,
        new RegExp(`import ${ref.name}\\b[^;]*from '@/components/catalog/${ref.categoryId}/${ref.name}';`),
        `${vertical}: the preview draws ${ref.name} from the catalog`,
      );
      // One file of that name in the whole console: no copy to drift from the template.
      const copies = ALL_SOURCE.filter((f) => f.endsWith(`${sep}${ref.name}.tsx`)).map((f) => relative(SRC, f));
      assert.deepEqual(copies, [at.split('/').join(sep)], `${ref.name}: one file only`);
    }
  }
});

test('the preview assembles pages with the shared builder, and has no component of its own that is a template\'s', () => {
  const preview = read('components/leads/preview/LeadSitePreview.tsx');
  assert.ok(preview.includes("import { pageNodes } from '@/app/c/[slug]/build/page-nodes';"));
  assert.ok(preview.includes("import { verticalServicePage, verticalTemplateFor } from '@/app/c/[slug]/build/vertical-templates';"));
  assert.ok(preview.includes("import { buildCategories } from '@/app/c/[slug]/build/categories';"));
  assert.match(preview, /pageNodes\(page, comp\.chrome, categories, content\)/);
  // No element of its own around a section.
  assert.match(preview, /\{nodes\.map\(\(n\) => <Fragment key=\{`\$\{visit\}-\$\{n\.key\}`\}>\{n\.node\}<\/Fragment>\)\}/);
  // Nothing under the preview imports a catalog component directly or declares one.
  for (const f of walk(join(SRC, 'components/leads/preview'))) {
    const src = readFileSync(f, 'utf8');
    assert.ok(!/from '@\/components\/catalog\//.test(src), `${relative(SRC, f)}: no direct catalog import`);
    assert.ok(!/export const meta = \{\s*id:/.test(src), `${relative(SRC, f)}: not a catalog component`);
  }
  // The Studio draws through the same builder.
  assert.match(read(`${BUILD}/PageStudio.tsx`), /pageNodes\(page, composition\.chrome, categories, previewContent\)/);
});

const lead = {
  id: 'l1', receivedAt: 1, source: 'manual', stage: 'new', name: 'Sam', businessName: 'Sample Roofing Co',
  phone: '(407) 555-0100', planInterest: null, activity: [], mainTown: 'St. Cloud, FL', serviceTowns: ['Kissimmee, FL'],
  services: ['Roof Repair'],
};

test('a rendered preview page is the template\'s own markup: its sticky nav first, unwrapped, and its footer as is', async () => {
  for (const vertical of VERTICALS) {
    const id = vertical;
    const model = buildLeadPreview({ ...lead, trades: [{ kind: 'vertical', id }] });
    const vt = verticalTemplateFor(model.vertical);
    const comp = vt.build();
    const home = comp.pages.find((p) => p.pageType === 'home');
    const categories = buildCategories(model.content);
    const nodes = pageNodes(home, comp.chrome, categories, model.content);
    const html = renderToStaticMarkup(React.createElement(React.Fragment, null, ...nodes.map((n) => React.createElement(React.Fragment, { key: n.key }, n.node))));
    // The nav is the first element and sticks to the page: nothing of the preview's around it.
    assert.match(html, /^<nav class="sticky top-0 /, `${vertical}: ${html.slice(0, 80)}`);
    // The footer is the catalog component's own output, unchanged.
    const footerRef = comp.chrome.footer;
    const mod = await import(`../src/components/catalog/${footerRef.categoryId}/${footerRef.name}.tsx`);
    const Footer = mod.default?.default ?? mod.default;
    const own = renderToStaticMarkup(React.createElement(Footer, { content: model.content }));
    assert.ok(html.endsWith(own), `${vertical}: ${footerRef.name} as the template draws it`);
  }
});
