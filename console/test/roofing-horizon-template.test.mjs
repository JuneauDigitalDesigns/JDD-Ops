// The Roofing Horizon template (Xander approved the canvas "Roofing Horizon template mockup" on
// 2026-11-28: "Approve for build"). Roofs need sky: the words come first on plain white, then the
// client's photo edge to edge with nothing printed on it, then the lead form docked on the photo's
// lower edge as one row. The same shape opens every page; the footer is the one dark band.
//
// Held here: the house rules (no forced graphics, no gradient or overlay on a photo, every colour a
// palette token, readable on each of its palettes), that shape, the form on every page but the one
// whose content is the form, and the fields every trade's service and town pages carry. The real
// components are rendered.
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
import { templatesFor, templateLook, applyTemplate, templateIdFor } from '../src/app/c/[slug]/build/vertical-templates.tsx';

const ROOFING_HORIZON_PRESETS = TEMPLATE_COLOR_PRESETS['roofing-horizon'];

globalThis.React = React;
const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = path.join(CONSOLE, 'src/components/catalog');
const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const text = (html) => decode(html.replace(/<style[^>]*>.*?<\/style>/gs, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const SLUG = 'storm-damage-repair';

function horizonFiles() {
  const files = [];
  for (const dir of readdirSync(CATALOG)) for (const f of readdirSync(path.join(CATALOG, dir))) if (/^RoofingHorizon.*\.tsx$/.test(f)) files.push(path.join(CATALOG, dir, f));
  return files;
}

function site(plan = 'growth') {
  const c = structuredClone(presetFor('roofing'));
  c._meta = { ...(c._meta ?? {}), selectedPlan: plan };
  c.images = { ...c.images, hero: { slides: [{ url: '/img/1111111111111111', alt: 'One' }, { url: '/img/2222222222222222', alt: 'Two' }, { url: '/img/3333333333333333', alt: 'Three' }] }, about: { feature: '/img/4444444444444444' } };
  c.services.items[1] = {
    ...c.services.items[1], slug: SLUG, priceFrom: '$450', image: { url: '/img/5555555555555555', alt: 'Storm repair' },
    detail: 'We photograph every hit before the adjuster comes.', priceFactors: ['How much of the roof is damaged'], typicalVisit: ['We walk the roof and photograph the damage.'],
    typicalJobs: ['Shingles missing after a storm'], areas: ['Winter Park'], included: ['A written report'],
  };
  c.servicePages = [SLUG];
  c.extensions = { ...c.extensions, serviceArea: ['Winter Park', 'Maitland'], reviewBadge: { rating: 4.9, count: 180, url: 'https://g.page/r/abc' }, ownerName: 'Pat Rivera' };
  c.testimonials = { ...c.testimonials, items: [
    { q: 'They tarped the roof that night.', a: 'Dana P.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'google', sourceUrl: 'https://g.page/r/abc/review', date: '2026-03-14' },
    { q: 'The claim went through.', a: 'Lee R.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'yelp', date: '2026-01' },
    { q: 'Clean job site.', a: 'Sam T.', r: '', stars: 5, town: 'Maitland', service: SLUG },
  ] };
  c.work = { ...c.work, hidden: false, projects: [{ t: '', caption: 'Hail damage replaced', image: { url: '/img/6666666666666666', alt: 'After' }, before: { url: '/img/7777777777777777', alt: 'Before' }, town: 'Maitland', service: SLUG }] };
  c.areaPages = [{ town: 'Maitland', slug: 'maitland', spokes: [SLUG] }];
  c.areaCopy = { maitland: { intro: 'We keep Maitland roofs dry.' } };
  c.extensions.townNotes = [{ town: 'Maitland', text: 'Maitland asks for a permit for a re-roof.', sourceUrl: 'https://example.org/permits' }];
  return c;
}
async function render(rel, props) {
  const mod = await import(`../src/components/catalog/${rel}.tsx`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, props));
}
const HEADER = { eyebrow: 'Who We Are', title: 'Roofing You Can Rely On', sub: 'Our story.', cta: { label: 'Get a Free Estimate', href: '/contact' } };

// ── House rules ────────────────────────────────────────────────────────────────

test('no Horizon part draws a graphic, lays anything over a photo, or names a fixed colour', () => {
  const files = horizonFiles();
  assert.equal(files.length, 16, 'every part is checked');
  for (const f of files) {
    const code = readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    const name = path.relative(CONSOLE, f);
    assert.doesNotMatch(code, /skewX|clipPath|clip-path|radial-gradient\(|linear-gradient\(|<svg|WebkitTextStroke|backdrop-blur/, `${name}: a drawn graphic, a scrim or a frosted panel`);
    assert.doesNotMatch(code, /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-zA-Z-])|rgba?\(/, `${name}: a fixed colour`);
  }
});

test('every Horizon part is a client component, as every Roofing part is (icons and the form need it)', () => {
  for (const f of horizonFiles()) assert.match(readFileSync(f, 'utf8'), /^'use client';/, path.relative(CONSOLE, f));
});

test('every Horizon palette keeps its text readable: buttons, body text, the accent as text, the footer band', () => {
  assert.deepEqual(ROOFING_HORIZON_PRESETS.map((p) => p.name), ['Brick', 'Storm Blue', 'Slate & Copper', 'Pine']);
  for (const p of ROOFING_HORIZON_PRESETS) {
    const v = paletteVars({ palette: p.palette, typography: {} });
    assert.ok(contrast(v['--accent-fg'], p.palette.accent) >= 4.5, `${p.name}: button text`);
    assert.ok(contrast(p.palette.inkSoft, p.palette.bg) >= 4.5, `${p.name}: body text on white`);
    assert.ok(contrast(p.palette.inkSoft, p.palette.bgSoft) >= 4.5, `${p.name}: body text on the soft band`);
    assert.ok(contrast(v['--accent-text'], p.palette.bg) >= 4.5, `${p.name}: accent as text`);
    assert.ok(contrast(v['--accent-text'], p.palette.bgSoft) >= 4.5, `${p.name}: accent as text on the soft band`);
    assert.ok(contrast(v['--on-ink'], v['--ink-panel']) >= 4.5, `${p.name}: footer text`);
    assert.ok(contrast(p.palette.accent2, v['--ink-panel']) >= 4.5, `${p.name}: footer heads ${contrast(p.palette.accent2, v['--ink-panel']).toFixed(2)}`);
  }
});

// ── The shape: words, then the photo, then the docked form ──────────────────────

test('the hero: the words first on white, then the photo, then the form docked on it as one row', async () => {
  const h = await render('hero/RoofingHorizonHero', { content: site() });
  const at = (re) => h.search(re);
  assert.ok(at(/<h1/) < at(/<img/) && at(/<img/) < at(/<form/), 'headline, then photo, then form');
  assert.equal((h.match(/<form/g) ?? []).length, 1, 'one form');
  assert.match(h, /data-horizon-dock=""/);
  assert.match(text(h), /Expert Roofing, Done Right/);
  assert.match(h, /<span class="text-\[color:var\(--accent-text\)\]">Done Right<\/span>/, 'the emphasis in the readable accent');
  assert.match(text(h), /Storm damage\? Tell us what's going on\. We'll call you right back\./);
  assert.match(h, /<a href="\/contact" class="[^"]*max-sm:w-full/, 'the buttons span the width on a phone');
  assert.match(h, /<a href="tel:[^"]*" class="[^"]*max-sm:w-full/);
});

test('on the website plan the form takes an email under the plan\'s own heading', async () => {
  const h = await render('hero/RoofingHorizonHero', { content: site('website') });
  assert.match(h, /type="email"/);
  assert.doesNotMatch(text(h), /Storm damage\?/);
});

test('the page and town headers dock the form under their photo; Contact\'s own form makes it step aside', async () => {
  const c = site();
  for (const [rel, props] of [
    ['pageHeader/RoofingHorizonPageHeader', { content: c, data: HEADER }],
    ['pageHeader/RoofingHorizonTownHeader', { content: c, townSlug: 'maitland' }],
  ]) {
    const h = await render(rel, props);
    assert.match(h, /data-horizon-dock=""/, rel);
    assert.ok(h.search(/<h1/) < h.search(/<img/) && h.search(/<img/) < h.search(/<form/), `${rel}: words, photo, form`);
  }
  assert.match(await render('contact/RoofingHorizonContact', { content: c }), /data-horizon-noform=""/);
  assert.match(await render('pageHeader/RoofingHorizonPageHeader', { content: c, data: HEADER }), /html:has\(\[data-horizon-noform\]\) \[data-horizon-dock\]\{display:none!important\}/);
});

test('the closing: id="cta", the form docked under its photo, a service page\'s form opens with the service', async () => {
  const cta = await render('finalCta/RoofingHorizonFinalCta', { content: site(), serviceSlug: SLUG });
  assert.match(cta, /<section id="cta"/);
  assert.ok(cta.search(/<h2/) < cta.search(/<img/) && cta.search(/<img/) < cta.search(/<form/));
  assert.match(decode(cta), /Service: Storm Damage Repair/);
  assert.match(text(cta), /Get Your Free Roof Inspection Today\./);
});

// ── Home sections ──────────────────────────────────────────────────────────────

test('home reviews: the rating, the town, source and date under each name; edit paths keep the original index', async () => {
  const c = site();
  c.testimonials.items.unshift({ q: '', a: 'Blank', stars: 5 });
  const h = await render('testimonials/RoofingHorizonReviews', { content: c });
  assert.match(text(h), /March 2026/);
  assert.match(text(h), /Based on 180\+ verified reviews/);
  assert.match(h, /See all reviews on Google/);
  assert.doesNotMatch(text(h), /Blank/);
  assert.match(readFileSync(path.join(CATALOG, 'testimonials/RoofingHorizonReviews.tsx'), 'utf8'), /testimonials\.items\.map\(\(t, i\) => \(\{ t, i \}\)\)/);
});

test('coverage: Roofing\'s words, the phone, and each town with a page links to it', async () => {
  const h = await render('trust/RoofingHorizonCoverage', { content: site() });
  assert.match(text(h), /Coverage Where our crews work\. Outside the list\? Call and ask\./);
  assert.match(h, /<a href="\/areas\/maitland"/);
  assert.doesNotMatch(h, /<a href="\/areas\/winter-park"/, 'a town without a page is text');
});

test('services link to their pages; stats, FAQ and pillars keep their schema index', async () => {
  const c = site();
  assert.match(await render('services/RoofingHorizonServices', { content: c }), new RegExp(`href="/services/${SLUG}"`));
  c.about.stats.unshift({ n: '', l: 'Blank' });
  assert.doesNotMatch(text(await render('stats/RoofingHorizonStats', { content: c })), /Blank/);
  const src = (rel) => readFileSync(path.join(CATALOG, rel), 'utf8');
  assert.match(src('faq/RoofingHorizonFaq.tsx'), /faq\.items\.map\(\(f, i\) => \(\{ f, i \}\)\)/);
  assert.match(src('stats/RoofingHorizonStats.tsx'), /about\.stats \?\? \[\]\)\.map\(\(s, i\) => \(\{ s, i \}\)\)/);
  assert.match(src('about/RoofingHorizonAbout.tsx'), /about\.pillars\.map\(\(p, i\) => \(\{ p, i \}\)\)/);
});

// ── Service and town pages ─────────────────────────────────────────────────────

test('the service page carries the approved fields: price, jump links, detail, every tagged review with its details, nearby towns, signs with the phone', async () => {
  const c = site();
  const header = await render('pageHeader/RoofingHorizonServiceHeader', { content: c, serviceSlug: SLUG });
  assert.match(header, /<a [^>]*href="#pricing"[^>]*>Pricing<\/a>/);
  assert.match(text(header), /Starting at \$450/);
  assert.match(text(header), /Ask for a quote/);
  assert.match(header, /<a href="#cta"/, '"Ask for a quote" jumps to the closing form');
  assert.doesNotMatch(header, /<form/, 'a service page has the lead form at the bottom only (Xander, 2026-11-10)');
  assert.ok(header.search(/<h1/) < header.search(/<img/), 'the words, then the photo');
  const body = await render('services/RoofingHorizonServiceDetail', { content: c, serviceSlug: SLUG });
  const t = text(body);
  for (const w of ['Our work', 'We photograph every hit before the adjuster comes.', 'Know before you book', "What's included", 'What affects the price', "Signs it's time to call", 'What customers say', 'They tarped the roof that night.', 'The claim went through.', 'Clean job site.', 'March 2026', 'in nearby towns', 'We walk the roof and photograph the damage.']) assert.ok(t.includes(w), w);
  assert.match(body, /<section id="pricing"/);
  assert.match(body, />Before</);
  const signs = body.slice(body.indexOf('Signs it&#x27;s time to call'));
  assert.match(signs, /href="tel:[^"]*" class="[^"]*max-sm:w-full/);
});

test('the town page: "Roofing in {Town}" with the town in the readable accent, its intro, one review featured, the notes beside their heading', async () => {
  const head = await render('pageHeader/RoofingHorizonTownHeader', { content: site(), townSlug: 'maitland' });
  assert.match(head, /Roofing in <span class="text-\[color:var\(--accent-text\)\]">Maitland<\/span>/);
  assert.match(head, /data-src="intro"/);
  assert.match(head, /<a href="\/areas" /);
  assert.equal(await render('pageHeader/RoofingHorizonTownHeader', { content: site(), townSlug: 'nowhere' }), '', 'no such town, no header');
  const body = await render('trust/RoofingHorizonTownBody', { content: site(), townSlug: 'maitland' });
  assert.match(text(body), /What our Maitland customers say/);
  assert.match(text(body), /Working in Maitland/);
  assert.match(body.slice(body.indexOf('data-src="review"')), /lg:row-span-2/);
});

test('the contact form keeps its message box, and the footer keeps the privacy link and the credit', async () => {
  assert.match(await render('contact/RoofingHorizonContact', { content: site() }), /<textarea[^>]*name="message"/);
  const f = await render('footer/RoofingHorizonFooter', { content: site() });
  assert.match(f, /href="\/privacy"/);
  assert.match(text(f), /Juneau Digital Designs/);
});

// ── The registry ───────────────────────────────────────────────────────────────

test('Roofing lists Standard then Horizon; Horizon brings its own palette and Barlow, and a saved site is recognised', () => {
  assert.deepEqual(templatesFor('roofing').map((t) => [t.id, t.name, t.label]), [['roofing', 'Standard', 'Roofing — Standard'], ['roofing-horizon', 'Horizon', 'Roofing — Horizon']]);
  const look = templateLook('roofing-horizon');
  assert.deepEqual(look.palette, ROOFING_HORIZON_PRESETS[0].palette, 'Brick by default');
  assert.match(look.typography.fontHeading, /--font-barlow/);
  assert.match(look.typography.fontSans, /--font-barlow/);
  const comp = applyTemplate('roofing-horizon');
  assert.equal(templateIdFor(comp), 'roofing-horizon');
  assert.deepEqual(comp.pages.map((p) => p.templateId), ['roofing-horizon:home', 'roofing-horizon:services', 'roofing-horizon:about', 'roofing-horizon:contact']);
  assert.ok(comp.pages.every((p) => p.sections.every((s) => s.name.startsWith('RoofingHorizon'))), 'only Horizon parts');
  assert.ok(!comp.pages.find((p) => p.route === 'contact').sections.some((s) => s.categoryId === 'finalCta'), 'Contact\'s form is the page\'s form');
  const t = templatesFor('roofing')[1];
  assert.deepEqual(t.serviceSections().map((s) => s.name), ['RoofingHorizonServiceHeader', 'RoofingHorizonServiceDetail', 'RoofingHorizonFinalCta']);
  assert.deepEqual(t.areaSections().map((s) => s.name), ['RoofingHorizonTownHeader', 'RoofingHorizonTownBody', 'RoofingHorizonFinalCta']);
});
