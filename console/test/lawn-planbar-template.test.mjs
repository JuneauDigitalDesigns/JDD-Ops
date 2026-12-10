// The Lawn Plan bar template (Xander approved the canvas "Lawn Plan bar template mockup" on
// 2026-11-28: "Approve it"). Every page opens with the client's photo edge to edge, nothing printed on
// it; under it, on white, the headline and Lawn's plan picker set large as one bar of three square
// segments, and the lead form in a soft square panel. Everything after is columns split by thin lines,
// with no rounded corners anywhere ("un-round everything, and make it more rigid"); the page closes on
// the one solid band of the palette.
//
// Held here: the house rules (no forced graphics, no gradient or overlay on a photo, every colour a
// palette token, no rounded corner, readable on each of Lawn's four palettes), that shape, Lawn's plan
// picker and its prefill working exactly as on Lawn Standard, and the fields every trade's service
// and town pages carry. The real components are rendered.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { paletteVars, contrast } from '@jdd/ui/palette';
import { presetFor } from '../src/lib/verticals.ts';
import { COLOR_PRESETS, TEMPLATE_COLOR_PRESETS, presetsForTemplate } from '../src/data/palette-presets.ts';
import { OFFICIAL_MARK_DATA } from '../src/lib/officialMarkData.ts';
import { templatesFor, templateLook, applyTemplate, templateIdFor } from '../src/app/c/[slug]/build/vertical-templates.tsx';

globalThis.React = React;
const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = path.join(CONSOLE, 'src/components/catalog');
const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const text = (html) => decode(html.replace(/<style[^>]*>.*?<\/style>/gs, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const SLUG = 'core-aeration';

function planBarFiles() {
  const files = [];
  for (const dir of readdirSync(CATALOG)) for (const f of readdirSync(path.join(CATALOG, dir))) if (/^LawnPlanBar.*\.tsx$/.test(f)) files.push(path.join(CATALOG, dir, f));
  return files;
}

function site(plan = 'growth') {
  const c = structuredClone(presetFor('lawn-care'));
  c._meta = { ...(c._meta ?? {}), selectedPlan: plan };
  c.images = { ...c.images, hero: { slides: [{ url: '/img/1111111111111111', alt: 'One' }, { url: '/img/2222222222222222', alt: 'Two' }] }, about: { feature: '/img/4444444444444444' } };
  c.services.items[0] = { ...c.services.items[0], priceFrom: '$45' };
  c.services.items[2] = {
    ...c.services.items[2], slug: SLUG, priceFrom: '$65', image: { url: '/img/5555555555555555', alt: 'Aeration' },
    detail: 'We pull plugs every few inches across the whole lawn.', priceFactors: ['The size of the lawn'], typicalVisit: ['We flag the sprinkler heads first.'],
    typicalJobs: ['Water pooling after rain'], areas: ['Winter Park'], included: ['Two passes over the lawn'],
  };
  c.servicePages = [SLUG];
  c.extensions = { ...c.extensions, serviceArea: ['Winter Park', 'Maitland'], reviewBadge: { rating: 4.9, count: 180, url: 'https://g.page/r/abc' }, ownerName: 'Pat Rivera', offerBadge: 'First mow free' };
  c.testimonials = { ...c.testimonials, items: [
    { q: 'Same day every week.', a: 'Dana P.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'google', sourceUrl: 'https://g.page/r/abc/review', date: '2026-03-14' },
    { q: 'The edges are perfect.', a: 'Lee R.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'yelp', date: '2026-01' },
    { q: 'Clean and quick.', a: 'Sam T.', r: '', stars: 5, town: 'Maitland', service: SLUG },
  ] };
  c.work = { ...c.work, hidden: false, projects: [{ t: '', caption: 'Spring aeration', image: { url: '/img/6666666666666666', alt: 'After' }, before: { url: '/img/7777777777777777', alt: 'Before' }, town: 'Maitland', service: SLUG }] };
  c.areaPages = [{ town: 'Maitland', slug: 'maitland', spokes: [SLUG] }];
  c.areaCopy = { maitland: { intro: 'We keep Maitland lawns short and green.' } };
  c.extensions.townNotes = [{ town: 'Maitland', text: 'Maitland lawns are mostly St. Augustine.', sourceUrl: 'https://example.org/lawns' }];
  return c;
}
async function render(rel, props) {
  const mod = await import(`../src/components/catalog/${rel}.tsx`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, props));
}
const HEADER = { eyebrow: 'Who We Are', title: 'About', sub: 'Our story.', cta: null };

// ── House rules ────────────────────────────────────────────────────────────────

test('every form in Plan bar is squared: the shared form\'s fields and button lose their round corners there', async () => {
  const c = site();
  for (const rel of ['hero/LawnPlanBarHero', 'finalCta/LawnPlanBarFinalCta', 'contact/LawnPlanBarContact']) {
    const h = await render(rel, { content: c });
    const box = h.slice(0, h.indexOf('<form'));
    assert.match(box, /class="[^"]*\[&amp;_button\]:rounded-none \[&amp;_input\]:rounded-none \[&amp;_textarea\]:rounded-none[^"]*"/, rel);
  }
});

test('no Plan bar part draws a graphic, lays anything over a photo, names a fixed colour or rounds a corner', () => {
  const files = planBarFiles();
  assert.equal(files.length, 16, 'every part is checked');
  for (const f of files) {
    const code = readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    const name = path.relative(CONSOLE, f);
    assert.doesNotMatch(code, /skewX|clipPath|clip-path|radial-gradient\(|linear-gradient\(|<svg|WebkitTextStroke|backdrop-blur/, `${name}: a drawn graphic, a scrim or a frosted panel`);
    assert.doesNotMatch(code, /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-zA-Z-])|rgba?\(/, `${name}: a fixed colour`);
    assert.doesNotMatch(code, /\brounded(?!-none\b)(-[a-z0-9[\]]+)?\b/, `${name}: a rounded corner`);
  }
});

test('every Plan bar part is a client component, as every Lawn part is (the picker, icons and the form need it)', () => {
  for (const f of planBarFiles()) assert.match(readFileSync(f, 'utf8'), /^'use client';/, path.relative(CONSOLE, f));
});

test('Plan bar offers Lawn Care\'s own four palettes, and each keeps its text readable', () => {
  const own = TEMPLATE_COLOR_PRESETS['lawn-planbar'];
  assert.deepEqual(own.map((p) => p.name), ['Meadow', 'Sage', 'Harvest', 'Pine & Sky']);
  assert.deepEqual(own.map((p) => p.palette), COLOR_PRESETS['lawn-care'].map((p) => p.palette), 'the same values as Lawn Care\'s');
  assert.deepEqual(presetsForTemplate('lawn-planbar'), own, 'the Studio\'s Colors drawer finds them');
  for (const p of own) {
    const v = paletteVars({ palette: p.palette, typography: {} });
    assert.ok(contrast(v['--accent-fg'], p.palette.accent) >= 4.5, `${p.name}: button text, the chosen plan, the closing band`);
    assert.ok(contrast(p.palette.inkSoft, p.palette.bg) >= 4.5, `${p.name}: body text on white`);
    assert.ok(contrast(p.palette.inkSoft, p.palette.bgSoft) >= 4.5, `${p.name}: body text on the soft panels`);
    assert.ok(contrast(p.palette.ink, p.palette.bgSoft) >= 4.5, `${p.name}: headings on the soft panels`);
    assert.ok(contrast(v['--accent-text'], p.palette.bg) >= 4.5, `${p.name}: accent as text`);
    assert.ok(contrast(v['--accent-text'], p.palette.bgSoft) >= 4.5, `${p.name}: accent as text on the soft panels`);
  }
});

// ── The hero: photo, then the words and the plan bar, the form beside them ─────

test('the hero: the photo first, then the headline, then the form; the emphasis in the readable accent', async () => {
  const h = await render('hero/LawnPlanBarHero', { content: site() });
  const at = (re) => h.search(re);
  assert.ok(at(/<img/) < at(/<h1/) && at(/<h1/) < at(/<form/), 'photo, then headline, then form');
  assert.equal((h.match(/<form/g) ?? []).length, 1, 'one form');
  assert.match(h, /A[ \u00A0]<span class="text-\[color:var\(--accent-text\)\]">Greener<\/span> Lawn Starts Here/);
  assert.match(text(h), /★ 4\.9 from 180\+ neighbors/);
  assert.match(text(h), /Get a free lawn quote, no obligation\. Tell us what's going on\. We'll call you right back\./);
});

test('the plan bar is Lawn\'s picker: three plans, Weekly chosen, the plan on the form and in its message, See my price carries it', async () => {
  const h = await render('hero/LawnPlanBarHero', { content: site() });
  assert.match(text(h), /How often\?/);
  const buttons = [...h.matchAll(/<button type="button"[^>]*aria-pressed="(true|false)"[^>]*>([^<]+)<\/button>/g)].map((m) => [m[2], m[1]]);
  assert.deepEqual(buttons, [['Weekly', 'true'], ['Bi-weekly', 'false'], ['One-time', 'false']]);
  assert.match(text(h), /Plan: Weekly/);
  assert.match(h, /Mowing frequency: Weekly/);
  assert.match(h, /<a href="\/contact\?frequency=weekly"[^>]*>See my price →<\/a>/);
  assert.match(text(h), /\$45 \/ visit/, 'the first service\'s price');
  const unpriced = site();
  delete unpriced.services.items[0].priceFrom;
  assert.doesNotMatch(text(await render('hero/LawnPlanBarHero', { content: unpriced })), /\/ visit/, 'no price, no price line');
});

test('on the website plan the form takes an email under the plan\'s own heading; an empty form label switches the form off', async () => {
  const w = await render('hero/LawnPlanBarHero', { content: site('website') });
  assert.match(w, /type="email"/);
  assert.doesNotMatch(text(w), /Get a free lawn quote/);
  const off = site();
  off.hero.formLabel = '';
  assert.doesNotMatch(await render('hero/LawnPlanBarHero', { content: off }), /<form/);
});

test('Contact turns See my price\'s plan into the same message as Lawn Standard, from a fixed list', async () => {
  const { FREQUENCY_MESSAGES } = await import('../src/components/catalog/contact/LawnPlanBarContact.tsx');
  const standard = await import('../src/components/catalog/contact/LawnContact.tsx');
  assert.deepEqual(FREQUENCY_MESSAGES, standard.FREQUENCY_MESSAGES);
  const src = readFileSync(path.join(CATALOG, 'contact/LawnPlanBarContact.tsx'), 'utf8');
  assert.match(src, /FREQUENCY_MESSAGES\[params\.get\('frequency'\) \?\? ''\] \?\? ''/, 'never the raw param');
});

// ── The closing band ───────────────────────────────────────────────────────────

test('the closing band: id="cta", the solid accent, Lawn\'s words and offer, the form on white, a service page\'s form opens with the service', async () => {
  const cta = await render('finalCta/LawnPlanBarFinalCta', { content: site(), serviceSlug: SLUG });
  assert.match(cta, /<section id="cta" class="bg-accent[^"]*text-accentFg/);
  assert.match(text(cta), /Ready for a Better Lawn\? Ready for a Greener Lawn\? Let's Talk\./);
  assert.match(text(cta), /First mow free/);
  assert.match(text(cta), /Call \(555\) 555-0100/);
  assert.match(decode(cta), /Service: Core Aeration/);
  assert.match(cta, /<div class="min-w-0 bg-bg [^"]*">\s*<h3[^>]*>(<span>)?Get a Free Quote(<\/span>)?<\/h3>/);
});

// ── Home sections ──────────────────────────────────────────────────────────────

test('reviews: the rating panel runs to the screen edge, then the reviews with town, source and date; edit paths keep the original index', async () => {
  const c = site();
  c.testimonials.items.unshift({ q: '', a: 'Blank', stars: 5 });
  const h = await render('testimonials/LawnPlanBarReviews', { content: c });
  assert.match(h, /data-planbar-panel=""[^>]*before:left-\[-100vw\][^>]*before:bg-bgSoft/);
  assert.match(text(h), /March 2026/);
  assert.match(text(h), /Based on 180\+ verified reviews/);
  assert.match(h, /See all reviews on Google/);
  assert.doesNotMatch(text(h), /Blank/);
  assert.match(readFileSync(path.join(CATALOG, 'testimonials/LawnPlanBarReviews.tsx'), 'utf8'), /shownReviews\(testimonials\.items\)/);
  const noRating = site();
  noRating.extensions.reviewBadge = null;
  assert.doesNotMatch(await render('testimonials/LawnPlanBarReviews', { content: noRating }), /data-planbar-panel/, 'no rating, no panel');
});

test('coverage: Lawn\'s words, the phone, and each town with a page links to it', async () => {
  const h = await render('trust/LawnPlanBarCoverage', { content: site() });
  assert.match(text(h), /Coverage Neighborhoods we mow every week\. \(555\) 555-0100/);
  assert.match(h, /<a href="\/areas\/maitland"/);
  assert.doesNotMatch(h, /<a href="\/areas\/winter-park"/, 'a town without a page is text');
});

test('services link to their pages with "Details"; stats, FAQ and pillars keep their schema index', async () => {
  const c = site();
  const s = await render('services/LawnPlanBarServices', { content: c });
  assert.match(s, new RegExp(`href="/services/${SLUG}"`));
  assert.match(text(s), /Core Aeration Relieve soil compaction[^.]*\. Details/);
  c.about.stats.unshift({ n: '', l: 'Blank' });
  assert.doesNotMatch(text(await render('stats/LawnPlanBarStats', { content: c })), /Blank/);
  const src = (rel) => readFileSync(path.join(CATALOG, rel), 'utf8');
  assert.match(src('faq/LawnPlanBarFaq.tsx'), /faq\.items\.map\(\(f, i\) => \(\{ f, i \}\)\)/);
  assert.match(src('stats/LawnPlanBarStats.tsx'), /about\.stats \?\? \[\]\)\.map\(\(s, i\) => \(\{ s, i \}\)\)/);
  assert.match(src('about/LawnPlanBarAbout.tsx'), /about\.pillars\.map\(\(p, i\) => \(\{ p, i \}\)\)/);
  const a = await render('about/LawnPlanBarAbout', { content: c });
  assert.match(text(a), /Pat Rivera · Owner/);
});

test('inner page headers: the photo, then the title; no form; the phone beside it', async () => {
  const h = await render('pageHeader/LawnPlanBarPageHeader', { content: site(), data: HEADER });
  assert.ok(h.search(/<img/) < h.search(/<h1/), 'photo, then title');
  assert.doesNotMatch(h, /<form/);
  assert.match(h, /href="tel:/);
});

// ── Service and town pages ─────────────────────────────────────────────────────

test('the service page carries the approved fields: price "/ visit", jump links, detail, every tagged review with its details, nearby towns, signs with the phone', async () => {
  const c = site();
  const header = await render('pageHeader/LawnPlanBarServiceHeader', { content: c, serviceSlug: SLUG });
  assert.match(header, /<a [^>]*href="#pricing"[^>]*>Pricing<\/a>/);
  assert.match(text(header), /Starting at \$65 \/ visit/);
  assert.match(text(header), /Ask for a quote/);
  assert.match(header, /<a href="#cta"/, '"Ask for a quote" jumps to the closing form');
  assert.doesNotMatch(header, /<form/, 'a service page has the lead form at the bottom only (Xander, 2026-11-10)');
  assert.ok(header.search(/<img/) < header.search(/<h1/), 'the photo, then the words');
  const body = await render('services/LawnPlanBarServiceDetail', { content: c, serviceSlug: SLUG });
  const t = text(body);
  for (const w of ['Our work', 'We pull plugs every few inches across the whole lawn.', "What's included", 'What affects the price', "Signs it's time to call", 'What customers say', 'Same day every week.', 'The edges are perfect.', 'Clean and quick.', 'March 2026', 'in nearby towns', 'We flag the sprinkler heads first.', 'Coverage', 'Areas we serve']) assert.ok(t.includes(w), w);
  assert.match(body, /<section id="pricing"/);
  assert.match(body, />Before</);
  const signs = body.slice(body.indexOf('Signs it&#x27;s time to call'));
  assert.match(signs, /href="tel:[^"]*" class="[^"]*max-sm:w-full/);
});

test('the town page: "Lawn Care in {Town}" with the town in the readable accent, its intro, the phone, no form; one review featured, the notes beside their heading', async () => {
  const head = await render('pageHeader/LawnPlanBarTownHeader', { content: site(), townSlug: 'maitland' });
  assert.match(head, /Lawn Care[ \u00A0]in[ \u00A0]<span class="text-\[color:var\(--accent-text\)\]">Maitland<\/span>/);
  assert.match(head, /data-src="intro"/);
  assert.match(head, /<a href="\/areas" /);
  assert.doesNotMatch(head, /<form/);
  assert.equal(await render('pageHeader/LawnPlanBarTownHeader', { content: site(), townSlug: 'nowhere' }), '', 'no such town, no header');
  const body = await render('trust/LawnPlanBarTownBody', { content: site(), townSlug: 'maitland' });
  assert.match(text(body), /What our Maitland customers say/);
  assert.match(text(body), /Working in Maitland/);
});

test('the contact form keeps its message box; the light footer keeps the privacy link and the credit, and LinkedIn\'s light-ground mark', async () => {
  assert.match(await render('contact/LawnPlanBarContact', { content: site() }), /<textarea[^>]*name="message"/);
  const c = site();
  c.extensions.profiles = [{ kind: 'google', url: 'https://g.page/samplelawn' }, { kind: 'linkedin', url: 'https://www.linkedin.com/company/samplelawn' }];
  const f = await render('footer/LawnPlanBarFooter', { content: c });
  assert.match(f, /href="\/privacy"/);
  assert.match(text(f), /Juneau Digital Designs/);
  assert.match(f, /<footer class="border-t border-rule bg-bg/);
  if (OFFICIAL_MARK_DATA.linkedin) {
    const li = /<a href="https:\/\/www\.linkedin\.com\/company\/samplelawn"[^>]*>[\s\S]*?<\/a>/.exec(f)?.[0] ?? '';
    assert.ok(li.includes(`src="${OFFICIAL_MARK_DATA.linkedin.blue.src}"`), 'the blue bug on the light footer');
  }
});

// ── The registry ───────────────────────────────────────────────────────────────

test('Lawn Care lists Standard then Plan bar; Plan bar brings Lawn\'s palettes and Albert Sans, and a saved site is recognised', () => {
  assert.deepEqual(templatesFor('lawn-care').map((t) => [t.id, t.name, t.label]), [['lawn-care', 'Standard', 'Lawn Care — Standard'], ['lawn-planbar', 'Plan bar', 'Lawn Care — Plan bar']]);
  const look = templateLook('lawn-planbar');
  assert.deepEqual(look.palette, { ...presetFor('lawn-care').brand.palette, ...TEMPLATE_COLOR_PRESETS['lawn-planbar'][0].palette }, 'Meadow by default');
  assert.match(look.typography.fontHeading, /--font-albert-sans/);
  assert.match(look.typography.fontSans, /--font-albert-sans/);
  const comp = applyTemplate('lawn-planbar');
  assert.equal(templateIdFor(comp), 'lawn-planbar');
  assert.deepEqual(comp.pages.map((p) => p.templateId), ['lawn-planbar:home', 'lawn-planbar:services', 'lawn-planbar:about', 'lawn-planbar:contact']);
  assert.ok(comp.pages.every((p) => p.sections.every((s) => s.name.startsWith('LawnPlanBar'))), 'only Plan bar parts');
  assert.ok(comp.pages.every((p) => p.sections.some((s) => s.categoryId === 'finalCta')), 'one closing call to action on every page');
  const t = templatesFor('lawn-care')[1];
  assert.deepEqual(t.serviceSections().map((s) => s.name), ['LawnPlanBarServiceHeader', 'LawnPlanBarServiceDetail', 'LawnPlanBarFinalCta']);
  assert.deepEqual(t.areaSections().map((s) => s.name), ['LawnPlanBarTownHeader', 'LawnPlanBarTownBody', 'LawnPlanBarFinalCta']);
});
