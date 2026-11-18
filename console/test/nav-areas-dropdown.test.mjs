// The five vertical navs open an Areas menu of the site's town pages, the way they open Services
// (Xander, 2026-11-17). Live sites had a Services dropdown and no Areas one; only the sales preview
// showed an Areas menu, faked with injected CSS. Now the nav itself renders it, from the site's own
// town pages (`content.areaPages`, written by the export), so it reaches every site on its next
// export and the preview gets it from the same component.
//
// The menu shows only when the site has town pages: an Areas item with nothing under it would open
// an empty panel. Like Services, "Areas" itself stays a link to the /areas index, the menu's links
// are in the server HTML (hidden until opened), and on a phone they list under Areas in the menu.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import { CONTENT as HVAC } from '../src/data/verticals/hvac.ts';
import { serviceRefs } from '../src/lib/serviceLinks.ts';

globalThis.React = React;

const NAVS = ['HvacNav', 'RoofingNav', 'LawnNav', 'PlumbingNav', 'DetailNav', 'WashNav'];
const TOWNS = [
  { town: 'Clermont', slug: 'clermont' },
  { town: 'Minneola', slug: 'minneola' },
];

function site({ areaPages = TOWNS, withAreasItem = true } = {}) {
  const c = structuredClone(HVAC);
  c.nav = [
    { label: 'Home', href: '/' },
    { label: 'Services', href: '/services' },
    ...(withAreasItem ? [{ label: 'Areas', href: '/areas' }] : []),
    { label: 'Contact', href: '/contact' },
  ];
  c.extensions = { ...c.extensions, serviceArea: ['Winter Garden', 'Clermont', 'Minneola'] };
  c.areaPages = areaPages.map((a) => ({ ...a, spokes: [] }));
  return c;
}
async function render(name, content, currentPath = '/') {
  const mod = await import(`../src/components/catalog/nav/${name}.tsx`);
  return renderToStaticMarkup(React.createElement(mod.default, { content, currentPath }));
}
const hrefCount = (html, href) => (html.match(new RegExp(`href="${href}"`, 'g')) ?? []).length;

test('every vertical nav opens an Areas menu of the town pages, wired like Services', async () => {
  for (const name of NAVS) {
    const html = await render(name, site());
    const button = /<button[^>]*aria-label="Areas menu"[^>]*>/.exec(html)?.[0];
    assert.ok(button, `${name}: no Areas menu button`);
    assert.match(button, /aria-expanded="false"/, `${name}: the button must say it is closed`);
    const controls = /aria-controls="([^"]+)"/.exec(button)?.[1];
    assert.ok(controls, `${name}: the button must name its panel`);
    const panel = new RegExp(`<div[^>]*id="${controls.replace(/[:]/g, '\\$&')}"[^>]*hidden[^>]*>([\\s\\S]*?)</div>`).exec(html);
    assert.ok(panel, `${name}: the panel must be in the server HTML, hidden until opened`);
    for (const t of TOWNS) {
      assert.match(panel[1], new RegExp(`href="/areas/${t.slug}"[^>]*>${t.town}<`), `${name}: ${t.town} missing from the menu`);
      // Once in the computer menu and once under Areas in the phone menu.
      assert.equal(hrefCount(html, `/areas/${t.slug}`), 2, `${name}: ${t.town} should be in both menus`);
    }
    assert.ok(hrefCount(html, '/areas') >= 1, `${name}: "Areas" itself still links to the index`);
    assert.ok(hrefCount(html, '/services') >= 1, `${name}: the Services link is gone`);
  }
});

test('no town pages, no Areas menu: Areas stays a plain link', async () => {
  for (const name of NAVS) {
    const html = await render(name, site({ areaPages: [] }));
    assert.doesNotMatch(html, /Areas menu/, `${name}: an empty Areas menu`);
    assert.doesNotMatch(html, /href="\/areas\//, `${name}: a town link with no town page`);
    assert.ok(hrefCount(html, '/areas') >= 1, `${name}: the Areas link itself must stay`);
  }
});

test('with service pages too, both menus render, each with its own panel', async () => {
  for (const name of NAVS) {
    const c = site();
    // Service pages for the first two services, as the export writes them (their slugs).
    c.servicePages = serviceRefs(c).slice(0, 2).map((s) => s.slug);
    const html = await render(name, c);
    const buttons = [...html.matchAll(/<button[^>]*aria-label="(?:Services|Areas) menu"[^>]*>/g)].map((m) => m[0]);
    assert.equal(buttons.length, 2, `${name}: expected a Services and an Areas menu`);
    const ids = buttons.map((b) => /aria-controls="([^"]+)"/.exec(b)[1]);
    assert.equal(new Set(ids).size, 2, `${name}: the two menus share a panel`);
  }
});

test('a town page the site does not cover, or no Areas item in the nav, links nothing', async () => {
  for (const name of NAVS) {
    const stray = await render(name, site({ areaPages: [{ town: 'Orlando', slug: 'orlando' }] }));
    assert.doesNotMatch(stray, /Areas menu|href="\/areas\/orlando"/, `${name}: a town outside the service area was linked`);
    const noItem = await render(name, site({ withAreasItem: false }));
    assert.doesNotMatch(noItem, /Areas menu/, `${name}: an Areas menu with no Areas item to hang it on`);
  }
});

test("on a town page, that town's link is marked as the current page", async () => {
  for (const name of NAVS) {
    const html = await render(name, site(), '/areas/minneola');
    assert.match(html, /href="\/areas\/minneola"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/areas\/minneola"/, `${name}: the current town is not marked`);
    assert.doesNotMatch(html, /href="\/areas\/clermont"[^>]*aria-current="page"/, `${name}: the wrong town is marked`);
  }
});
