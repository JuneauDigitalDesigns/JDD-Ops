// The Plumbing Front desk template (Xander approved the canvas "Plumbing Front desk template
// mockup" on 2026-11-28: "Approve, build it"). The form is the front desk: on home and Contact the
// client's photo on the left with nothing printed on it and one solid white panel on the right
// holding every word, the form and "Or call"; service and town headers turn it round; About opens
// on its words with the About photo as a band under them; below, one centred column; the closing is
// the one soft band.
//
// Held here: the house rules (no forced graphics, no gradient or overlay on a photo, every colour a
// palette token, readable on each of its palettes), what keeps it apart from Detail Standard and
// HVAC Standard (no tint on a photo, every word in the white panel), Plumbing Standard's own words,
// the form on every page but the one whose content is the form, and the fields every trade's service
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
import { TEMPLATE_COLOR_PRESETS } from '../src/data/palette-presets.ts';
import { templatesFor, templateLook, applyTemplate, templateIdFor } from '../src/app/c/[slug]/build/vertical-templates.tsx';

const DESK_PRESETS = TEMPLATE_COLOR_PRESETS['plumbing-desk'];

globalThis.React = React;
const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = path.join(CONSOLE, 'src/components/catalog');
const decode = (s) => s.replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&').replace(/&quot;/g, '"');
const text = (html) => decode(html.replace(/<style[^>]*>.*?<\/style>/gs, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const SLUG = 'drain-clearing';

function deskFiles() {
  const files = [];
  for (const dir of readdirSync(CATALOG)) for (const f of readdirSync(path.join(CATALOG, dir))) if (/^PlumbingDesk.*\.tsx$/.test(f)) files.push(path.join(CATALOG, dir, f));
  return files;
}

function site(plan = 'growth') {
  const c = structuredClone(presetFor('plumbing'));
  c._meta = { ...(c._meta ?? {}), selectedPlan: plan };
  c.images = { ...c.images, hero: { slides: [{ url: '/img/1111111111111111', alt: 'One' }, { url: '/img/2222222222222222', alt: 'Two' }] }, about: { feature: '/img/4444444444444444' } };
  c.services.items[1] = {
    ...c.services.items[1], slug: SLUG, priceFrom: '$150', image: { url: '/img/5555555555555555', alt: 'Drain clearing' },
    detail: 'We camera the line before we clear it.', priceFactors: ['How far down the clog is'], typicalVisit: ['We run a camera down the drain.'],
    typicalJobs: ['Water backing up in the shower'], areas: ['Winter Park'], included: ['A camera inspection'],
  };
  c.servicePages = [SLUG];
  c.extensions = { ...c.extensions, serviceArea: ['Winter Park', 'Maitland'], reviewBadge: { rating: 4.9, count: 180, url: 'https://g.page/r/abc' }, ownerName: 'Pat Rivera' };
  c.testimonials = { ...c.testimonials, items: [
    { q: 'They came out the same night.', a: 'Dana P.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'google', sourceUrl: 'https://g.page/r/abc/review', date: '2026-03-14' },
    { q: 'The drain runs like new.', a: 'Lee R.', r: '', stars: 5, town: 'Maitland', service: SLUG, source: 'yelp', date: '2026-01' },
    { q: 'Clean and quick.', a: 'Sam T.', r: '', stars: 5, town: 'Maitland', service: SLUG },
  ] };
  c.work = { ...c.work, hidden: false, projects: [{ t: '', caption: 'Main line cleared', image: { url: '/img/6666666666666666', alt: 'After' }, before: { url: '/img/7777777777777777', alt: 'Before' }, town: 'Maitland', service: SLUG }] };
  c.areaPages = [{ town: 'Maitland', slug: 'maitland', spokes: [SLUG] }];
  c.areaCopy = { maitland: { intro: 'We keep Maitland drains running.' } };
  c.extensions.townNotes = [{ town: 'Maitland', text: 'Maitland asks for a permit for a water heater swap.', sourceUrl: 'https://example.org/permits' }];
  return c;
}
async function render(rel, props) {
  const mod = await import(`../src/components/catalog/${rel}.tsx`);
  const C = mod.default?.default ?? mod.default;
  return renderToStaticMarkup(React.createElement(C, props));
}
const HEADER = { eyebrow: 'Who We Are', title: 'Plumbers You Can Count On', sub: 'Our story.', cta: { label: 'Get a plumber', href: '/contact' } };
/** The part of a render inside the white panel (data-desk-panel), up to the section's end. */
const panelOf = (h) => h.slice(h.indexOf('data-desk-panel'));

// ── House rules ────────────────────────────────────────────────────────────────

test('no Front desk part draws a graphic, lays anything over a photo, or names a fixed colour', () => {
  const files = deskFiles();
  assert.equal(files.length, 16, 'every part is checked');
  for (const f of files) {
    const code = readFileSync(f, 'utf8').split('\n').filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l)).join('\n');
    const name = path.relative(CONSOLE, f);
    assert.doesNotMatch(code, /skewX|clipPath|clip-path|radial-gradient\(|linear-gradient\(|<svg|WebkitTextStroke|backdrop-blur|mix-blend|bg-gradient/, `${name}: a drawn graphic, a scrim or a frosted panel`);
    assert.doesNotMatch(code, /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![0-9a-zA-Z-])|rgba?\(/, `${name}: a fixed colour`);
  }
});

test('every Front desk part is a client component, as every Plumbing part is (icons and the form need it)', () => {
  for (const f of deskFiles()) assert.match(readFileSync(f, 'utf8'), /^'use client';/, path.relative(CONSOLE, f));
});

test('every Front desk palette keeps its text readable: buttons, body text, the accent as text, on white and on the soft band', () => {
  assert.deepEqual(DESK_PRESETS.map((p) => p.name), ['Harbor', 'Navy & Gold', 'Aqua', 'Copper Pipe']);
  for (const p of DESK_PRESETS) {
    const v = paletteVars({ palette: p.palette, typography: {} });
    assert.equal(p.palette.bg, '#FFFFFF', `${p.name}: a white ground`);
    assert.ok(contrast(v['--accent-fg'], p.palette.accent) >= 4.5, `${p.name}: button text`);
    assert.ok(contrast(p.palette.inkSoft, p.palette.bg) >= 4.5, `${p.name}: body text on white`);
    assert.ok(contrast(p.palette.inkSoft, p.palette.bgSoft) >= 4.5, `${p.name}: body text on the soft band`);
    assert.ok(contrast(v['--accent-text'], p.palette.bg) >= 4.5, `${p.name}: accent as text`);
    assert.ok(contrast(v['--accent-text'], p.palette.bgSoft) >= 4.5, `${p.name}: accent as text on the soft band`);
  }
});

// ── The shape: the photo on one side, every word in the white panel ─────────────

test('the hero: the photo, then one white panel holding the headline, Standard\'s form and "Or call"', async () => {
  const h = await render('hero/PlumbingDeskHero', { content: site() });
  assert.ok(h.search(/<img/) > -1 && h.search(/<img/) < h.search(/data-desk-panel/), 'the photo comes first (a strip above the panel on a phone)');
  const panel = panelOf(h);
  for (const re of [/<h1/, /<form/, /href="tel:/]) assert.match(panel, re, 'in the panel');
  assert.doesNotMatch(panel, /<img/, 'no photo inside the panel, and no word on the photo');
  assert.equal((h.match(/<form/g) ?? []).length, 1, 'one form');
  assert.match(h, /lg:w-\[66%\]/, 'the photo takes the left two thirds on a desktop');
  assert.match(h, /lg:ml-auto/, 'the panel sits on the right');
  const t = text(h);
  assert.match(t, /What's going on\?/);
  assert.match(t, /Tell us what's going on\. We'll call you right back\./);
  assert.match(t, /Get a callback now/);
  assert.match(t, /Or call \(555\) 555-0100/);
  assert.match(h, /<span class="text-\[color:var\(--accent-text\)\]">Reliable<\/span>/, 'the emphasis in the readable accent');
});

test('on the website plan the form takes an email under the plan\'s own heading', async () => {
  const h = await render('hero/PlumbingDeskHero', { content: site('website') });
  assert.match(h, /type="email"/);
  assert.doesNotMatch(text(h), /What's going on\?/);
});

test('service and town headers turn it round: the panel first and on the left, the photo on the right, no form', async () => {
  const c = site();
  for (const [rel, props] of [
    ['pageHeader/PlumbingDeskServiceHeader', { content: c, serviceSlug: SLUG }],
    ['pageHeader/PlumbingDeskTownHeader', { content: c, townSlug: 'maitland' }],
  ]) {
    const h = await render(rel, props);
    assert.ok(h.search(/<h1/) < h.search(/<img/), `${rel}: the words, then the photo`);
    assert.match(h, /lg:mr-auto/, `${rel}: the panel on the left`);
    assert.match(h, /lg:right-0 lg:h-auto lg:w-\[66%\]/, `${rel}: the photo on the right`);
    assert.match(h, /order-first/, `${rel}: a strip above the panel on a phone`);
    assert.doesNotMatch(h, /<form/, `${rel}: no form in the header`);
  }
});

test('Contact: the panel is the page header, with the photo on the left, the page\'s words and the form with its message box', async () => {
  const c = site();
  c.subpages = { contact: { header: { eyebrow: 'Contact', title: 'Call or send us the details', sub: 'We answer fast.', cta: null }, seo: { title: '', description: '' } } };
  const h = await render('contact/PlumbingDeskContact', { content: c });
  assert.match(h, /data-desk-contact=""/);
  assert.match(h, /<h1[^>]*>.*Call[ \u00A0]or[ \u00A0]send[ \u00A0]us[ \u00A0]the[ \u00A0]details/s);
  assert.match(h, /<textarea[^>]*name="message"/);
  assert.match(h, /lg:ml-auto/, 'the panel on the right');
  assert.ok(h.search(/<img/) < h.search(/<h1/), 'the photo first');
  const bare = await render('contact/PlumbingDeskContact', { content: site() });
  assert.doesNotMatch(bare, /data-desk-contact/, 'no header words: the page header stays');
  assert.doesNotMatch(bare, /<h1/);
  const ph = await render('pageHeader/PlumbingDeskPageHeader', { content: c, data: HEADER });
  assert.match(ph, /html:has\(\[data-desk-contact\]\) \[data-desk-header\]\{display:none!important\}/);
});

test('About: the words fill the top, the About photo is the band under them, cropped to fill at about half the hero\'s height', async () => {
  const c = site();
  const ph = await render('pageHeader/PlumbingDeskPageHeader', { content: c, data: HEADER });
  assert.ok(ph.search(/<h1/) < ph.search(/<img/), 'the words, then the band');
  assert.match(ph, /data-desk-band=""/);
  assert.match(ph, /html:has\(\[data-desk-about-photo\]\) \[data-desk-band\]\{display:none!important\}/);
  const about = await render('about/PlumbingDeskAbout', { content: c });
  assert.match(about, /data-desk-about-photo=""[^]*?lg:h-\[380px\]/);
  assert.match(about, /object-cover/, 'cropped to fill, never stretched');
  assert.match(text(about), /Pat Rivera · Owner/);
  const none = structuredClone(c);
  none.images.about = {};
  assert.doesNotMatch(await render('about/PlumbingDeskAbout', { content: none }), /data-desk-about-photo/, 'no photo, no band: the header keeps its own');
});

test('the closing: the soft band, id="cta", Standard\'s closing form, a service page\'s form opens with the service', async () => {
  const cta = await render('finalCta/PlumbingDeskFinalCta', { content: site(), serviceSlug: SLUG });
  assert.match(cta, /<section id="cta" class="bg-bgSoft/);
  assert.match(decode(cta), /Service: Drain Clearing/);
  const t = text(cta);
  assert.match(t, /Plumbing Problem\? Call Now, Same Day\./);
  assert.match(t, /Book Same-Day Service/);
  assert.match(t, /Or call \(555\) 555-0100/);
});

// ── Home sections ──────────────────────────────────────────────────────────────

test('coverage: Standard\'s words, the 24/7 line only when the client\'s hours say so, towns with pages link to them', async () => {
  const c = site();
  const plain = text(await render('trust/PlumbingDeskCoverage', { content: c }));
  assert.match(plain, /Coverage Areas we serve Not on the list\? Call\. We'll tell you straight whether we can get to you\./);
  assert.doesNotMatch(plain, /24\/7/, 'no hours, no promise');
  c.extensions.hours = { all: 'Open 24/7' };
  const h = await render('trust/PlumbingDeskCoverage', { content: c });
  assert.match(text(h), /Someone answers, every hour of 24\/7/);
  assert.match(h, /<a href="\/areas\/maitland"/);
  assert.doesNotMatch(h, /<a href="\/areas\/winter-park"/, 'a town without a page is text');
});

test('reviews: the rating large and centred with Standard\'s count words, one review per row with town, source and date', async () => {
  const c = site();
  c.testimonials.items.unshift({ q: '', a: 'Blank', stars: 5 });
  const h = await render('testimonials/PlumbingDeskReviews', { content: c });
  const t = text(h);
  assert.match(t, /180\+ verified reviews/);
  assert.match(t, /March 2026/);
  assert.match(h, /See all reviews on Google/);
  assert.doesNotMatch(t, /Blank/);
  assert.equal((h.match(/<figure/g) ?? []).length, 3, 'up to three, as Standard');
  assert.match(readFileSync(path.join(CATALOG, 'testimonials/PlumbingDeskReviews.tsx'), 'utf8'), /shownReviews\(testimonials\.items\)/);
});

test('services link to their pages with "Details"; stats, FAQ and pillars keep their schema index', async () => {
  const c = site();
  const s = await render('services/PlumbingDeskServices', { content: c });
  assert.match(s, new RegExp(`href="/services/${SLUG}"`));
  assert.match(text(s), /Details →/);
  c.about.stats.unshift({ n: '', l: 'Blank' });
  assert.doesNotMatch(text(await render('stats/PlumbingDeskStats', { content: c })), /Blank/);
  const src = (rel) => readFileSync(path.join(CATALOG, rel), 'utf8');
  assert.match(src('faq/PlumbingDeskFaq.tsx'), /faq\.items\.map\(\(f, i\) => \(\{ f, i \}\)\)/);
  assert.match(src('stats/PlumbingDeskStats.tsx'), /about\.stats \?\? \[\]\)\.map\(\(s, i\) => \(\{ s, i \}\)\)/);
  assert.match(src('about/PlumbingDeskAbout.tsx'), /about\.pillars\.map\(\(p, i\) => \(\{ p, i \}\)\)/);
});

test('the nav keeps Standard\'s "Get a plumber" to the contact page and the phone', async () => {
  const h = await render('nav/PlumbingDeskNav', { content: site() });
  assert.match(h, /<a href="\/contact"[^>]*>Get a plumber<\/a>/);
  assert.match(h, /href="tel:/);
});

// ── Service and town pages ─────────────────────────────────────────────────────

test('the service page carries the approved fields: price, jump links, detail, every tagged review with its details, nearby towns, signs with the phone', async () => {
  const c = site();
  const header = await render('pageHeader/PlumbingDeskServiceHeader', { content: c, serviceSlug: SLUG });
  assert.match(header, /<a [^>]*href="#pricing"[^>]*>Pricing<\/a>/);
  assert.match(text(header), /Starting at \$150/);
  assert.match(text(header), /Ask for a quote/);
  assert.match(header, /<a href="#cta"/, '"Ask for a quote" jumps to the closing form');
  const body = await render('services/PlumbingDeskServiceDetail', { content: c, serviceSlug: SLUG });
  const t = text(body);
  for (const w of ['Our work', 'We camera the line before we clear it.', 'Know before you book', "What's included", 'What affects the price', "Signs it's time to call", 'What customers say', 'They came out the same night.', 'The drain runs like new.', 'Clean and quick.', 'March 2026', 'in nearby towns', 'We run a camera down the drain.', 'Coverage']) assert.ok(t.includes(w), w);
  assert.match(body, /<section id="pricing"/);
  assert.match(body, />Before</);
  const signs = body.slice(body.indexOf('Signs it&#x27;s time to call'));
  assert.match(signs, /href="tel:[^"]*" class="[^"]*max-sm:w-full/);
});

test('the town page: "Plumbing in {Town}" with the town in the readable accent, its intro, the notes beside their heading', async () => {
  const head = await render('pageHeader/PlumbingDeskTownHeader', { content: site(), townSlug: 'maitland' });
  assert.match(head, /Plumbing[ \u00A0]in[ \u00A0]<span class="text-\[color:var\(--accent-text\)\]">Maitland<\/span>/);
  assert.match(head, /data-src="intro"/);
  assert.match(head, /<a href="\/areas" /);
  assert.equal(await render('pageHeader/PlumbingDeskTownHeader', { content: site(), townSlug: 'nowhere' }), '', 'no such town, no header');
  const body = await render('trust/PlumbingDeskTownBody', { content: site(), townSlug: 'maitland' });
  assert.match(text(body), /What our Maitland customers say/);
  assert.match(text(body), /Working in Maitland/);
});

test('the footer keeps the privacy link and the credit', async () => {
  const f = await render('footer/PlumbingDeskFooter', { content: site() });
  assert.match(f, /href="\/privacy"/);
  assert.match(text(f), /Juneau Digital Designs/);
});

// ── The registry ───────────────────────────────────────────────────────────────

test('Plumbing lists Standard then Front desk; Front desk brings its own palette and Public Sans, and a saved site is recognised', () => {
  assert.deepEqual(templatesFor('plumbing').map((t) => [t.id, t.name, t.label]), [['plumbing', 'Split panel', 'Plumbing — Standard'], ['plumbing-desk', 'Front desk', 'Plumbing — Front desk']]);
  const look = templateLook('plumbing-desk');
  assert.deepEqual(look.palette, DESK_PRESETS[0].palette, 'Harbor by default');
  assert.match(look.typography.fontHeading, /--font-public-sans/);
  assert.match(look.typography.fontSans, /--font-public-sans/);
  const comp = applyTemplate('plumbing-desk');
  assert.equal(templateIdFor(comp), 'plumbing-desk');
  assert.deepEqual(comp.pages.map((p) => p.templateId), ['plumbing-desk:home', 'plumbing-desk:services', 'plumbing-desk:about', 'plumbing-desk:contact']);
  assert.ok(comp.pages.every((p) => p.sections.every((s) => s.name.startsWith('PlumbingDesk'))), 'only Front desk parts');
  assert.ok(!comp.pages.find((p) => p.route === 'contact').sections.some((s) => s.categoryId === 'finalCta'), 'Contact\'s form is the page\'s form');
  const t = templatesFor('plumbing')[1];
  assert.deepEqual(t.serviceSections().map((s) => s.name), ['PlumbingDeskServiceHeader', 'PlumbingDeskServiceDetail', 'PlumbingDeskFinalCta']);
  assert.deepEqual(t.areaSections().map((s) => s.name), ['PlumbingDeskTownHeader', 'PlumbingDeskTownBody', 'PlumbingDeskFinalCta']);
});
