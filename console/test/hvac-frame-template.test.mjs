// The HVAC Full frame template (Xander approved the canvas "HVAC Full frame template mockup" on
// 2026-11-28: "Yes, build it"). Photo first: every headline sits on a solid block anchored to a
// photo's corner, and on a desktop 1280 wide or more the hero's form rides a rail down the right of
// the page (lib/FrameRail.tsx) with a panel under it that follows the section in view, until it comes
// to rest in the closing section.
//
// Held here: the house rules (no forced graphics, every colour a palette token, readable on every one
// of its palettes), the rail's contract with the sections, and the fields every trade's service and
// town pages carry. The real components are rendered.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { paletteVars, contrast } from '@jdd/ui/palette';
import { presetFor } from '../src/lib/verticals.ts';
import { TEMPLATE_COLOR_PRESETS } from '../src/data/palette-presets.ts';
import { railPanels, panelFor, RAIL_WORDS } from '../src/lib/FrameRail.tsx';

globalThis.React = React;
const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = path.join(CONSOLE, 'src/components/catalog');
const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const SLUG = 'ac-installation';

function frameFiles() {
  const files = [];
  for (const dir of readdirSync(CATALOG)) for (const f of readdirSync(path.join(CATALOG, dir))) if (/^HvacFrame.*\.tsx$/.test(f)) files.push(path.join(CATALOG, dir, f));
  return [...files, path.join(CONSOLE, 'src/lib/FrameRail.tsx')];
}

function site(plan = 'growth') {
  const c = structuredClone(presetFor('hvac'));
  c._meta = { ...(c._meta ?? {}), selectedPlan: plan };
  c.images = { ...c.images, hero: { slides: [{ url: '/img/1111111111111111', alt: 'One' }, { url: '/img/2222222222222222', alt: 'Two' }, { url: '/img/3333333333333333', alt: 'Three' }] }, about: { feature: '/img/4444444444444444' } };
  c.services.items[1] = {
    ...c.services.items[1], slug: SLUG, priceFrom: '$149', image: { url: '/img/5555555555555555', alt: 'AC' },
    detail: 'We size the system to your rooms first.', priceFactors: ['The size of the home'], typicalVisit: ['We measure the house.'],
    typicalJobs: ['AC blowing warm air'], areas: ['Winter Park'],
  };
  c.servicePages = [SLUG];
  c.extensions = { ...c.extensions, serviceArea: ['Winter Park', 'Maitland'], reviewBadge: { rating: 4.9, count: 180, url: 'https://g.page/r/abc' } };
  c.testimonials = { ...c.testimonials, items: [
    { q: 'Fixed the same day.', a: 'Dana P.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'google', sourceUrl: 'https://g.page/r/abc/review', date: '2026-03-14' },
    { q: 'On time.', a: 'Lee R.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'yelp', date: '2026-01' },
    { q: 'Friendly.', a: 'Sam T.', r: '', stars: 5, town: 'Maitland', service: SLUG },
  ] };
  c.work = { ...c.work, hidden: false, projects: [{ t: '', caption: 'New condenser', image: { url: '/img/6666666666666666', alt: 'After' }, before: { url: '/img/7777777777777777', alt: 'Before' }, town: 'Maitland', service: SLUG }] };
  c.areaPages = [{ town: 'Maitland', slug: 'maitland', spokes: [SLUG] }];
  c.areaCopy = { maitland: { intro: 'We keep Maitland homes comfortable.' } };
  c.extensions.townNotes = [{ town: 'Maitland', text: 'Maitland asks for a permit for a new condenser.', sourceUrl: 'https://example.org/permits' }];
  return c;
}
async function render(rel, props) {
  const mod = await import(`../src/components/catalog/${rel}.tsx`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, props));
}

// ── House rules ────────────────────────────────────────────────────────────────

test('no Full frame part draws a graphic or names a fixed colour', () => {
  const files = frameFiles();
  assert.ok(files.length >= 18, 'every part is checked');
  for (const f of files) {
    const code = readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    const name = path.relative(CONSOLE, f);
    assert.doesNotMatch(code, /skewX|clipPath|clip-path|radial-gradient\(|linear-gradient\(|sign-ring/, `${name}: a drawn graphic or a gradient over a photo`);
    assert.doesNotMatch(code, /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-zA-Z-])/, `${name}: a fixed colour`);
  }
});

test('every Full frame palette keeps its text readable: buttons, the solid blocks, their emphasis, body text', () => {
  for (const p of TEMPLATE_COLOR_PRESETS['hvac-frame']) {
    const v = paletteVars({ palette: p.palette, typography: {} });
    assert.ok(contrast(v['--accent-fg'], p.palette.accent) >= 4.5, `${p.name}: button text`);
    assert.ok(contrast(v['--on-ink'], v['--ink-panel']) >= 4.5, `${p.name}: text on the block`);
    assert.ok(contrast(p.palette.accent2, v['--ink-panel']) >= 4.5, `${p.name}: emphasis on the block ${contrast(p.palette.accent2, v['--ink-panel']).toFixed(2)}`);
    assert.ok(contrast(p.palette.inkSoft, p.palette.bg) >= 4.5, `${p.name}: body text`);
    assert.ok(contrast(v['--accent-text'], p.palette.bg) >= 4.5, `${p.name}: accent as text`);
  }
});

// ── The rail ───────────────────────────────────────────────────────────────────

test('the rail ships to client repos byte for byte', () => {
  const a = readFileSync(path.join(CONSOLE, 'src/lib/FrameRail.tsx'));
  assert.ok(a.equals(readFileSync(path.resolve(CONSOLE, '../template/src/lib/FrameRail.tsx'))));
});

test("the rail's panels show only the client's own facts, and fall back to the hero panel", () => {
  const c = site();
  const panels = railPanels(c);
  assert.deepEqual(panels.services.map((s) => s.price), ['$149'], 'only priced services');
  assert.equal(panels.reviews.rating, 4.9);
  assert.deepEqual(panels.area, ['Winter Park', 'Maitland']);
  c.services.items.forEach((s) => { delete s.priceFrom; });
  assert.equal(panelFor('services', railPanels(c)), 'hero', 'no prices, no prices panel');
  assert.equal(RAIL_WORDS.notListed, 'Not on the list? Call and ask.');
});

test('the hero mounts the rail with the form and the hero panel in its server HTML, and its own form card below 1280', async () => {
  const h = await render('hero/HvacFrameHero', { content: site() });
  assert.match(h, /data-frame-top=""/);
  assert.match(h, /<aside[^>]*data-frame-rail=""[^>]*class="[^"]*hidden[^"]*xl:block/);
  assert.equal((h.match(/<form/g) ?? []).length, 2, 'the rail form and the card below 1280');
  assert.match(h, /class="[^"]*xl:hidden/, 'the card steps aside where the rail takes over');
  assert.match(text(h), /AC out\? We can be there today\./);
  assert.match(h, /<a href="\/contact" class="[^"]*w-full[^"]*sm:w-auto/, 'the buttons span the width on a phone');
});

test('a page with its own form keeps the rail off; the closing card is where the rail comes to rest', async () => {
  assert.match(await render('contact/HvacFrameContact', { content: site() }), /data-frame-norail=""/);
  const rail = readFileSync(path.join(CONSOLE, 'src/lib/FrameRail.tsx'), 'utf8');
  assert.match(rail, /html:has\(\[data-frame-norail\]\) \[data-frame-rail\]\{display:none!important\}/);
  const cta = await render('finalCta/HvacFrameFinalCta', { content: site(), serviceSlug: SLUG });
  assert.match(cta, /data-frame-rest=""/);
  assert.match(decode(cta), /Service: AC Installation/, "a service page's closing form opens with the service");
});

// Shipped 2026-12-19: Full frame was the one template that showed neither list, so a client's
// "Same-day service" and "Upfront pricing" lines reached no page on it (the HVAC Growth audit across
// every template found it). Each list shows beside its own form, and an empty one draws nothing.
test("the hero's and the closing section's reassurance lines show beside their forms, and only when there are any", async () => {
  const c = site();
  c.hero.frictionReducers = ['Hero line one', 'Hero line two'];
  c.finalCta.frictionReducers = ['Closing line one', 'Closing line two'];
  const h = await render('hero/HvacFrameHero', { content: c });
  const rail = h.slice(h.indexOf('<aside'), h.indexOf('</aside>'));
  for (const where of [rail, h.slice(0, h.indexOf('<aside'))]) {
    assert.match(text(where), /Hero line one.*Hero line two/, 'the rail and the card below 1280 both carry them');
  }
  assert.ok(readFileSync(path.join(CONSOLE, 'src/lib/FormReassurance.tsx'), 'utf8').includes('<E p={`${path}.${i}`}>'), 'each line stays editable at its own index');
  // The rail is fixed: measured at 1280x720, the lines took it 55px past the screen's foot (718px
  // without them). On a screen under 800px high only the rail's copy steps aside.
  assert.match(rail, /<ul data-reassure="" class="[^"]*\[@media\(max-height:799px\)\]:hidden/);
  assert.doesNotMatch(h.slice(0, h.indexOf('<aside')), /max-height:799px/, 'the card below 1280 keeps them');
  const cta = await render('finalCta/HvacFrameFinalCta', { content: c });
  assert.match(text(cta), /Closing line one.*Closing line two/);
  c.hero.frictionReducers = [];
  c.finalCta.frictionReducers = [];
  const empty = (await render('hero/HvacFrameHero', { content: c })) + (await render('finalCta/HvacFrameFinalCta', { content: c }));
  assert.doesNotMatch(empty, /<ul[^>]*data-reassure/, 'no empty list');
});

test('the sections tell the rail which panel to show', async () => {
  for (const [rel, panel] of [['services/HvacFrameServices', 'services'], ['about/HvacFrameAbout', 'about'], ['testimonials/HvacFrameReviews', 'reviews'], ['trust/HvacFrameServiceArea', 'area'], ['faq/HvacFrameFaq', 'faq']]) {
    assert.match(await render(rel, { content: site() }), new RegExp(`data-frame-panel="${panel}"`), rel);
  }
});

test('the nav floats over the opening photo only when the page has one', () => {
  const nav = readFileSync(path.join(CATALOG, 'nav/HvacFrameNav.tsx'), 'utf8');
  assert.match(nav, /\.frame-nav\{position:relative;z-index:50;background:var\(--ink-panel\)\}/);
  assert.match(nav, /html:has\(\[data-frame-top\]\) \.frame-nav\{position:absolute/);
});

// The rail is fixed, but it lives inside its opening section, which is `isolate`: the later sections
// that are positioned (About, the closing section) painted over it, and the About page's header cut the
// form in half. So each section that mounts the rail sits above the sections after it where the rail
// shows, and the floating nav sits above that.
test('the rail paints over the sections after the one it is mounted in', async () => {
  const c = site();
  for (const [rel, props] of [['hero/HvacFrameHero', {}], ['pageHeader/HvacFramePageHeader', { data: { title: 'About' } }], ['pageHeader/HvacFrameServiceHeader', { serviceSlug: SLUG }], ['pageHeader/HvacFrameTownHeader', { townSlug: 'maitland' }]]) {
    const h = await render(rel, { content: c, ...props });
    assert.match(h, /data-frame-rail=""/, rel);
    const cls = h.match(/^<section[^>]*class="([^"]*)"/)?.[1] ?? '';
    assert.ok(/\bisolate\b/.test(cls) && /(^|\s)xl:z-30(\s|$)/.test(cls), `${rel}: the section carrying the rail is lifted (${cls})`);
  }
});

// ── Service and town pages ─────────────────────────────────────────────────────

test('the service page carries the approved fields: pricing link, detail, every tagged review with its details, nearby towns, signs with the phone', async () => {
  const c = site();
  const header = await render('pageHeader/HvacFrameServiceHeader', { content: c, serviceSlug: SLUG });
  assert.match(header, /<a [^>]*href="#pricing"[^>]*>Pricing<\/a>/);
  assert.match(text(header), /Starting at \$149/);
  const body = await render('services/HvacFrameServiceDetail', { content: c, serviceSlug: SLUG });
  const t = text(body);
  for (const w of ['We size the system to your rooms first.', 'What customers say', 'Fixed the same day.', 'On time.', 'Friendly.', 'March 2026', 'in nearby towns', 'We measure the house.']) assert.ok(t.includes(w), w);
  assert.match(body, /<section [^>]*id="pricing"/);
  assert.match(body, />Before</);
  const signs = body.slice(body.indexOf('Signs it&#x27;s time to call'));
  assert.match(signs, /href="tel:[^"]*" class="[^"]*max-sm:w-full/);
});

test('the town page: the town in accent2 on the block, one review featured, the notes beside their heading', async () => {
  const head = await render('pageHeader/HvacFrameTownHeader', { content: site(), townSlug: 'maitland' });
  assert.match(head, /<span class="text-\[color:var\(--accent-2\)\]">Maitland<\/span>/);
  assert.match(head, /data-frame-rail=""/);
  const body = await render('trust/HvacFrameTownBody', { content: site(), townSlug: 'maitland' });
  assert.match(body.slice(body.indexOf('data-src="review"')), /lg:row-span-2/);
  assert.match(body, /lg:grid-cols-\[minmax\(0,380px\)_1fr\]/);
});

test('home reviews: the town, source and date under each name; edit paths keep the original index', async () => {
  const c = site();
  c.testimonials.items.unshift({ q: '', a: 'Blank', stars: 5 });
  const h = await render('testimonials/HvacFrameReviews', { content: c });
  assert.match(text(h), /March 2026/);
  assert.match(text(h), /Based on 180\+ verified reviews/);
  assert.match(h, /See all reviews on Google/);
  assert.doesNotMatch(text(h), /Blank/);
  assert.match(readFileSync(path.join(CATALOG, 'testimonials/HvacFrameReviews.tsx'), 'utf8'), /shownReviews\(testimonials\.items\)/);
});

test('the lead forms keep their fields: the contact form has its message box', async () => {
  assert.match(await render('contact/HvacFrameContact', { content: site() }), /<textarea[^>]*name="message"/);
});
