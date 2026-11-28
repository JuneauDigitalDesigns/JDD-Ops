// The Car detailing Lanes template (Xander approved the canvas "Car detailing Lanes template mockup"
// on 2026-11-28, with Familjen Grotesk: "Approve, build it"). A white page in full-width rows split by
// hairlines: the hero puts the words, the call and the form straight on the white and stacks the first
// three services as wide photos beside them; one soft band; one solid accent band to close.
//
// Held here: the house rules (no forced graphics, every colour a palette token, readable on every one
// of its palettes), the registry entry, and the fields every trade's service and town pages carry. The
// real components are rendered.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { paletteVars, contrast } from '@jdd/ui/palette';
import { presetFor } from '../src/lib/verticals.ts';
import { TEMPLATE_COLOR_PRESETS, presetsForTemplate, colorPresetById } from '../src/data/palette-presets.ts';
import { templatesFor, templateLook, templateIdFor, applyTemplate, syncServicePages, syncAreaPages } from '../src/app/c/[slug]/build/vertical-templates.tsx';
import { typographyFor } from '../src/lib/fonts.ts';

globalThis.React = React;
const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = path.join(CONSOLE, 'src/components/catalog');
const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const text = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const SLUG = 'ceramic-coating';

function lanesFiles() {
  const files = [];
  for (const dir of readdirSync(CATALOG)) for (const f of readdirSync(path.join(CATALOG, dir))) if (/^DetailLanes.*\.tsx$/.test(f)) files.push(path.join(CATALOG, dir, f));
  return files;
}

function site(plan = 'growth') {
  const c = structuredClone(presetFor('car-detailing'));
  c._meta = { ...(c._meta ?? {}), selectedPlan: plan };
  c.images = { ...c.images, hero: { slides: [{ url: '/img/1111111111111111', alt: 'One' }, { url: '/img/2222222222222222', alt: 'Two' }] }, about: { feature: '/img/4444444444444444' } };
  c.services.items = c.services.items.map((s, i) => ({ ...s, image: { url: `/img/${String(i + 1).repeat(16).slice(0, 16)}`, alt: s.t } }));
  c.services.items[2] = {
    ...c.services.items[2], slug: SLUG, priceFrom: '$899',
    detail: 'We correct the paint first, then coat it.', priceFactors: ['The size of the vehicle'], typicalVisit: ['We wash and decontaminate the paint.'],
    typicalJobs: ['Water no longer beads'], areas: ['Winter Park'],
  };
  c.servicePages = [SLUG];
  c.extensions = { ...c.extensions, serviceArea: ['Winter Park', 'Maitland'], reviewBadge: { rating: 4.9, count: 180, url: 'https://g.page/r/abc' } };
  c.testimonials = { ...c.testimonials, items: [
    { q: 'The paint looks deeper than the day I bought it.', a: 'Dana P.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'google', sourceUrl: 'https://g.page/r/abc/review', date: '2026-03-14' },
    { q: 'On time.', a: 'Lee R.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'yelp', date: '2026-01' },
    { q: 'Friendly.', a: 'Sam T.', r: '', stars: 5, town: 'Maitland', service: SLUG },
  ] };
  c.work = { ...c.work, hidden: false, projects: [{ t: '', caption: 'Two-stage correction', image: { url: '/img/6666666666666666', alt: 'After' }, before: { url: '/img/7777777777777777', alt: 'Before' }, town: 'Maitland', service: SLUG }] };
  c.areaPages = [{ town: 'Maitland', slug: 'maitland', spokes: [SLUG] }];
  c.areaCopy = { maitland: { intro: 'We detail cars across Maitland.' } };
  c.extensions.townNotes = [{ town: 'Maitland', text: 'Maitland asks mobile detailers to bring their own water.', sourceUrl: 'https://example.org/rules' }];
  return c;
}
async function render(rel, props) {
  const mod = await import(`../src/components/catalog/${rel}.tsx`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, props));
}

// ── House rules ────────────────────────────────────────────────────────────────

test('no Lanes part draws a graphic or names a fixed colour', () => {
  const files = lanesFiles();
  assert.equal(files.length, 16, 'every part is checked');
  for (const f of files) {
    const code = readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    const name = path.relative(CONSOLE, f);
    assert.doesNotMatch(code, /skewX|clipPath|clip-path|radial-gradient\(|linear-gradient\(|<svg|sign-ring/, `${name}: a drawn graphic or a gradient`);
    assert.doesNotMatch(code, /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-zA-Z-])|rgba?\(/, `${name}: a fixed colour`);
  }
});

test('every Lanes palette keeps its text readable: buttons and the closing band, accent text, body text', () => {
  for (const p of TEMPLATE_COLOR_PRESETS['car-detailing-lanes']) {
    const v = paletteVars({ palette: p.palette, typography: {} });
    assert.ok(contrast(p.palette.accentFg, p.palette.accent) >= 4.5, `${p.name}: text on the accent`);
    for (const [ground, g] of [['white', p.palette.bg], ['soft band', p.palette.bgSoft]]) {
      assert.ok(contrast(p.palette.inkSoft, g) >= 4.5, `${p.name}: body text on the ${ground}`);
      assert.ok(contrast(v['--accent-text'], g) >= 4.5, `${p.name}: accent as text on the ${ground}`);
      assert.ok(contrast(p.palette.ink, g) >= 7, `${p.name}: headings on the ${ground}`);
    }
  }
});

// ── The registry ───────────────────────────────────────────────────────────────

test('Car detailing has Standard and Lanes; Lanes brings its own palette and Familjen Grotesk', () => {
  assert.deepEqual(templatesFor('car-detailing').map((t) => [t.id, t.name]), [['car-detailing', 'Standard'], ['car-detailing-lanes', 'Lanes']]);
  const look = templateLook('car-detailing-lanes');
  assert.deepEqual(look.palette, presetsForTemplate('car-detailing-lanes')[0].palette);
  assert.deepEqual(look.typography, typographyFor('familjen'));
  assert.equal(templateIdFor(applyTemplate('car-detailing-lanes')), 'car-detailing-lanes');
  assert.equal(templateIdFor(applyTemplate('car-detailing')), 'car-detailing', 'Standard is unchanged');
  assert.deepEqual(presetsForTemplate('car-detailing-lanes').map((p) => p.name), ['Champagne', 'Ice', 'Bronze', 'Rosso']);
  for (const p of presetsForTemplate('car-detailing-lanes')) assert.equal(colorPresetById(p.id), null, `${p.id}: not a lead preset`);
});

test("Lanes' service and town pages are its own, and their page ids name it", () => {
  const svc = syncServicePages(applyTemplate('car-detailing-lanes'), [{ slug: SLUG, label: 'Ceramic Coating' }]).pages.find((p) => p.pageType === 'service');
  assert.equal(svc.templateId, 'car-detailing-lanes:service');
  assert.deepEqual(svc.sections.map((s) => s.name), ['DetailLanesServiceHeader', 'DetailLanesServiceDetail', 'DetailLanesFinalCta']);
  const town = syncAreaPages(applyTemplate('car-detailing-lanes'), [{ town: 'Maitland', slug: 'maitland' }], []).pages.find((p) => p.pageType === 'area');
  assert.equal(town.templateId, 'car-detailing-lanes:area');
  assert.deepEqual(town.sections.map((s) => s.name), ['DetailLanesTownHeader', 'DetailLanesTownBody', 'DetailLanesFinalCta']);
  const contact = applyTemplate('car-detailing-lanes').pages.find((p) => p.pageType === 'contact');
  assert.ok(!contact.sections.some((s) => s.categoryId === 'finalCta'), 'the contact page has one form');
});

// ── Home ───────────────────────────────────────────────────────────────────────

test('the hero: the form straight on the white, the call and "See packages", three service photos that link to their pages', async () => {
  const h = await render('hero/DetailLanesHero', { content: site() });
  assert.equal((h.match(/<form/g) ?? []).length, 1);
  assert.match(text(h), /Book your detail\./);
  assert.match(h, /<a href="\/services" class="[^"]*w-full[^"]*sm:w-auto/, 'the buttons span the width on a phone');
  assert.match(h, /<a href="tel:[^"]*" class="[^"]*w-full[^"]*sm:w-auto/);
  assert.equal((h.match(/<picture/g) ?? []).length, 3, 'three service photos');
  assert.match(h, new RegExp(`<a href="/services/${SLUG}"`), 'a service with its own page is a link');
  assert.match(text(h), /Ceramic Coating starting at \$899 Details/);
  assert.doesNotMatch(text(h), /starting at\s+Details/, 'no price, no "starting at"');
});

test('a hero form label left empty switches the hero form off', async () => {
  const c = site();
  c.hero.formLabel = '';
  assert.equal(((await render('hero/DetailLanesHero', { content: c })).match(/<form/g) ?? []).length, 0);
});

test('the package rows: one per service, the price only when given, the link only with a page', async () => {
  const h = await render('services/DetailLanesServices', { content: site() });
  assert.equal((h.match(/class="group grid scroll-mt-24/g) ?? []).length, 6);
  assert.match(h, new RegExp(`<a id="${SLUG}" href="/services/${SLUG}"`));
  assert.equal((text(h).match(/starting at/g) ?? []).length, 1);
  assert.doesNotMatch(text(h), /\$0|Call for/);
});

test('the service area: the radius words when given, the generic words when not, the towns linked to their pages', async () => {
  const c = site();
  let h = text(await render('trust/DetailLanesServiceArea', { content: c }));
  assert.match(h, /Serving the whole area, studio or mobile\./);
  assert.match(h, /Not on the list\? Call and ask\. We'll tell you straight whether we can get to you\./);
  c.extensions.serviceRadiusMiles = '25';
  const raw = await render('trust/DetailLanesServiceArea', { content: c });
  h = text(raw);
  assert.match(h, /Mobile radius We come to you, 25 miles out from the studio\./);
  assert.match(h, /Outside the ring\? Call and ask\./);
  assert.match(raw, /<a href="\/areas\/maitland"/);
});

test('home reviews: the rating, the town, source and date under each name, the links; edit paths keep the original index', async () => {
  const c = site();
  c.testimonials.items.unshift({ q: '', a: 'Blank', stars: 5 });
  const h = await render('testimonials/DetailLanesReviews', { content: c });
  assert.match(text(h), /180\+ verified reviews/);
  assert.match(text(h), /Dana P\. Maitland Google · March 2026/);
  assert.match(h, /See all reviews on Google/);
  assert.match(h, /Read on Google/);
  assert.doesNotMatch(text(h), /Blank/);
  assert.match(readFileSync(path.join(CATALOG, 'testimonials/DetailLanesReviews.tsx'), 'utf8'), /testimonials\.items\.map\(\(t, i\) => \(\{ t, i \}\)\)/);
});

test('the closing band is the page\'s one accent band, #cta, and a service page\'s form opens with the service', async () => {
  const h = await render('finalCta/DetailLanesFinalCta', { content: site(), serviceSlug: SLUG });
  assert.match(h, /^<section id="cta" class="bg-accent/);
  assert.match(decode(h), /Service: Ceramic Coating/);
  assert.match(text(h), /Call \(555\) 555-0100/);
});

test('the contact form has its message box, and a service-area business shows no street', async () => {
  const c = site();
  assert.match(await render('contact/DetailLanesContact', { content: c }), /<textarea[^>]*name="message"/);
  c.extensions.serviceAreaBusiness = true;
  assert.doesNotMatch(text(await render('contact/DetailLanesContact', { content: c })), /123 Main St/);
});

// ── Service and town pages ─────────────────────────────────────────────────────

test('the service page carries the approved fields: price and quote, jump links, detail, every tagged review, nearby towns, signs with the phone', async () => {
  const c = site();
  const header = await render('pageHeader/DetailLanesServiceHeader', { content: c, serviceSlug: SLUG });
  assert.match(header, /<a [^>]*href="#pricing"[^>]*>Pricing<\/a>/);
  assert.match(text(header), /Starting at \$899/);
  assert.match(header, /<a href="#cta"[^>]*>Ask for a quote<\/a>/);
  const body = await render('services/DetailLanesServiceDetail', { content: c, serviceSlug: SLUG });
  const t = text(body);
  for (const w of ['We correct the paint first, then coat it.', 'What customers say', 'The paint looks deeper', 'On time.', 'Friendly.', 'March 2026', 'in nearby towns', 'We wash and decontaminate the paint.', "Signs it's time to call", 'What affects the price']) assert.ok(t.includes(w), w);
  assert.match(body, /<section id="pricing"/);
  assert.match(body, />Before</);
  const signs = body.slice(body.indexOf('Signs it&#x27;s time to call'));
  assert.match(signs, /href="tel:[^"]*" class="[^"]*max-sm:w-full/);
});

test('the town page: the town in the accent, the photo as the header\'s second column; the body\'s notes beside their heading', async () => {
  const head = await render('pageHeader/DetailLanesTownHeader', { content: site(), townSlug: 'maitland' });
  assert.match(head, /<span class="text-\[color:var\(--accent-text\)\]">Maitland<\/span>/);
  assert.match(head, /lg:\[&amp;&gt;div\.absolute\]:col-start-2/);
  assert.match(text(head), /Car Detailing in Maitland/);
  const body = await render('trust/DetailLanesTownBody', { content: site(), townSlug: 'maitland' });
  assert.match(body, /lg:grid-cols-\[minmax\(0,380px\)_1fr\]/);
  assert.match(text(body), /Maitland asks mobile detailers to bring their own water\./);
});
