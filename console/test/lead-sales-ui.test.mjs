// The lead card's sales tool: the instant site preview (Xander, 2026-11-14, mockup v3.3 approved).
//
// What it must do, and what each test holds:
//   - preview a lead as the first trade chip with a template, else HVAC (Q3);
//   - show the lead's real facts, photos and reviews, the template's placeholders everywhere else,
//     and never a preset's claims as the lead's own (Q4: "since 2009", "NATE-certified",
//     "4.9★ from 180+ verified reviews", "24/7", "30-year warranty", "$150");
//   - give every service one mock service page and every town one mock town page;
//   - change nothing on the lead: the preview's placeholders and mock town content are never saved,
//     exported or carried over (no save or export path imports it);
//   - show a review only once it is complete and ticked, with no stars when it has no rating;
//   - use the approved words: the review form's are Intake › Reviews' own, never reworded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLeadPreview, previewVertical, stripClaims, townName, inSentence } from '../src/lib/lead-preview.ts';
import { REVIEW_FORM, PREVIEW, TOOL, CARD, PHOTO_REASON, restrictedBanner, photoLeftOutLine } from '../src/lib/lead-sales-ui-copy.ts';
import { areasIndex } from '../src/lib/townLinks.ts';
import { LEAD_TRADE_VERTICALS } from '../src/lib/leadTypes.ts';
import { presetFor } from '../src/lib/verticals.ts';

globalThis.React = React;

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (rel) => readFileSync(join(SRC, rel), 'utf8');

const BARE = { id: 'l1', receivedAt: 1, source: 'form', stage: 'new', name: 'Luis Rivera', businessName: 'Rivera Heating & Air', phone: '(407) 555-0142', planInterest: 'growth', activity: [] };

const FULL = {
  ...BARE,
  websiteUrl: 'https://riveraheatingair.com/',
  mainTown: 'Kissimmee, FL',
  serviceTowns: ['St. Cloud, FL', 'Celebration'],
  trades: [{ kind: 'custom', label: 'Pool service' }, { kind: 'vertical', id: 'hvac' }, { kind: 'vertical', id: 'plumbing' }],
  services: ['Water Heater Repair'],
  scanAllowedAt: 1,
  scan: {
    at: 1, url: 'https://riveraheatingair.com/', pages: ['https://riveraheatingair.com/'], photosChecked: 3,
    facts: {
      tagline: { value: 'Cool homes. Honest prices.', sourceUrl: 'https://riveraheatingair.com/' },
      established: { value: 'Since 2011', sourceUrl: 'https://riveraheatingair.com/about' },
      license: { value: 'CAC1800000', sourceUrl: 'https://riveraheatingair.com/about' },
    },
    services: [
      { value: 'AC Repair', sourceUrl: 'https://riveraheatingair.com/services' },
      { value: 'Duct Cleaning', sourceUrl: 'https://riveraheatingair.com/services' },
    ],
    serviceTowns: [],
  },
  scanDismissed: ['service:Duct Cleaning'],
  photos: [{ url: 'https://riveraheatingair.com/img/van.jpg', sourcePage: 'https://riveraheatingair.com/', width: 1600, height: 1000, contentType: 'image/jpeg', alt: 'Our van' }],
  reviews: [
    { id: 'r1', q: 'Luis had our AC running by dinner.', a: 'Maria G.', stars: 0, source: 'google', sourceUrl: 'https://g.co/kgs/abc', town: 'Kissimmee, FL', verbatim: true },
    { id: 'r2', q: 'Not ticked yet.', a: 'Tom R.', stars: 5, source: 'client', verbatim: false },
  ],
};

test('a lead previews as its first trade chip with a template, else HVAC', () => {
  assert.equal(previewVertical(FULL), 'hvac');
  assert.equal(previewVertical({ trades: [{ kind: 'custom', label: 'Pool service' }, { kind: 'vertical', id: 'roofing' }] }), 'roofing');
  assert.equal(previewVertical({ trades: [{ kind: 'custom', label: 'Pool service' }] }), 'hvac');
  assert.equal(previewVertical({}), 'hvac');
});

// Found in the click-through (2026-11-14): a lead from before chips with trade "Plumbing" showed the
// Plumbing chip picked on the Business tab and previewed as HVAC.
test('a lead from before chips previews as its old free-text trade, the chip the card shows', () => {
  assert.equal(previewVertical({ trade: 'Plumbing' }), 'plumbing');
  assert.equal(previewVertical({ trade: 'lawn-care' }), 'lawn-care');
  assert.equal(previewVertical({ trade: 'Pool service' }), 'hvac');
  assert.equal(previewVertical({ trade: 'Plumbing', trades: [] }), 'hvac', 'chips, once set, win');
});

test('the preview changes nothing on the lead', () => {
  const before = JSON.stringify(FULL);
  buildLeadPreview(FULL);
  assert.equal(JSON.stringify(FULL), before);
});

test('the lead’s real facts are in, dismissed ones and unticked reviews are not', () => {
  const p = buildLeadPreview(FULL);
  const c = p.content;
  assert.equal(c.brand.name, 'Rivera Heating & Air');
  assert.match(c.brand.phone, /555.0142/);
  assert.equal(c.brand.tagline, 'Cool homes. Honest prices.');
  assert.deepEqual(c.extensions.serviceArea, ['Kissimmee', 'St. Cloud', 'Celebration']);
  assert.deepEqual(p.services.map((s) => s.name), ['Water Heater Repair', 'AC Repair']);
  assert.ok(!JSON.stringify(c.services).includes('Duct Cleaning'), 'a dismissed scanned service is left out');
  const reviews = c.testimonials.items.filter((t) => t.q);
  assert.equal(reviews.length, 1, 'only the complete, ticked review shows');
  assert.equal(reviews[0].stars, 0, 'a review with no rating shows no stars');
  assert.equal(reviews[0].town, 'Kissimmee');
  assert.equal(c.images.hero.portrait, FULL.photos[0].url, 'their photo, hotlinked');
});

test('every service has the one mock service page, every town but the main one the one mock town page', () => {
  const p = buildLeadPreview(FULL);
  assert.deepEqual(p.content.servicePages, p.services.map((s) => s.slug));
  assert.deepEqual(p.content.areaPages.map((a) => a.town), ['St. Cloud', 'Celebration']);
  assert.ok(p.content.nav.some((n) => n.href === '/areas' && n.label === PREVIEW.areas));
  const ac = p.content.services.items.find((s) => s.t === 'AC Repair');
  assert.equal(ac.page.intro, 'Rivera Heating & Air offers AC repair in Kissimmee and nearby towns. Call (407) 555-0142 to book.');
  const water = p.content.services.items.find((s) => s.t === 'Water Heater Repair');
  assert.equal(water.d, PREVIEW.askAbout('Water Heater Repair'), 'a service with no template match');
  assert.equal(p.content.areaCopy[p.towns[0].slug].intro, 'Rivera Heating & Air works in St. Cloud. Call (407) 555-0142 to book a visit.');
});

test('a lead with almost nothing on file gets the template’s services and no sample identity', () => {
  const p = buildLeadPreview(BARE);
  const preset = presetFor('hvac');
  assert.deepEqual(p.services.map((s) => s.name), preset.services.items.map((s) => s.t).filter((t) => !/24\/7/.test(t)));
  assert.ok(p.services.every((s) => !s.real));
  const text = JSON.stringify(p.content);
  assert.ok(!/555-0100|Your HVAC Co|owner@yourhvaccompany/.test(text), 'no sample business identity');
  assert.equal(p.content.testimonials.items.filter((t) => t.q).length, 0, 'never sample reviews');
});

test('no preset claim reaches any trade’s preview (Q4)', () => {
  // The ownership claims and the "24/7 Emergency Service" card were found in the click-through.
  const CLAIMS = /since 2009|18\+|NATE|4\.9|180\+|340|24\/7|30-year|\$150|100%|price-lock|guarantee|warranty|veteran-owned|family-owned/i;
  // The footer, FAQ, trust strip and service descriptions were found in the second click-through, so
  // this reads every section a visitor sees, not a list of the ones we thought of. Brand and reviews
  // are the lead's own words, and SEO never shows.
  const LICENCE = /\b(licensed|insured|certified)\b/i;
  for (const id of LEAD_TRADE_VERTICALS) {
    const c = buildLeadPreview({ ...BARE, trades: [{ kind: 'vertical', id }] }).content;
    const { brand, testimonials, seo, images, ...shown } = c;
    const prose = JSON.stringify(shown).replace(/https?:[^"]*/g, ''); // photo addresses carry digits
    assert.ok(!CLAIMS.test(prose), `${id}: ${prose.match(new RegExp(`.{30}(${CLAIMS.source}).{20}`, 'i'))?.[0]}`);
    assert.ok(!LICENCE.test(prose), `${id}: ${prose.match(new RegExp(`.{30}(${LICENCE.source}).{20}`, 'i'))?.[0]}`);
  }
  // Nothing visible was emptied out: a service card that was all claim keeps its name and S64.
  const roofing = buildLeadPreview({ ...BARE, trades: [{ kind: 'vertical', id: 'roofing' }] }).content;
  assert.ok(roofing.services.items.every((s) => s.d), 'every service card has words');
  assert.ok(roofing.faq.items.every((f) => f.q && f.a), 'no FAQ entry without its question and answer');
});

test('a claim the lead backs stays, with the lead’s own value', () => {
  // A licence backs "licensed", never "insured" (Xander, 2026-11-14; test/insured-claim.test.mjs).
  const c = { hero: { sub: 'Fast repairs. Keeping your city’s homes comfortable since 2009.' }, about: { body: 'Licensed techs. Licensed and insured techs.' } };
  assert.equal(stripClaims(c, { year: '2011', town: 'Kissimmee', licensed: true }).hero.sub, 'Fast repairs. Keeping Kissimmee’s homes comfortable since 2011.');
  assert.equal(stripClaims(c, { year: '', town: 'Kissimmee', licensed: false }).hero.sub, 'Fast repairs.');
  assert.equal(stripClaims(c, { year: '', town: '', licensed: true }).about.body, 'Licensed techs.');
  assert.equal(stripClaims(c, { year: '', town: '', licensed: false }).about.body, '');
});

test('helpers: a town as a visitor says it, a service inside a sentence', () => {
  assert.equal(townName('Kissimmee, FL'), 'Kissimmee');
  assert.equal(townName('St. Cloud, FL 34769'), 'St. Cloud');
  assert.equal(townName('Celebration'), 'Celebration');
  assert.equal(inSentence('AC Installation & Service'), 'AC installation & service');
});

test('the mock service and town pages render through the template’s own components', async () => {
  const { default: Header } = await import('../src/components/catalog/pageHeader/HvacServiceHeader.tsx');
  const { default: TownHeader } = await import('../src/components/catalog/pageHeader/HvacTownHeader.tsx');
  const p = buildLeadPreview(FULL);
  const ac = p.services.find((s) => s.name === 'AC Repair');
  const svc = renderToStaticMarkup(React.createElement(Header, { content: p.content, serviceSlug: ac.slug }));
  assert.match(svc, /AC Repair/);
  assert.match(svc, /offers AC repair in Kissimmee/);
  const town = renderToStaticMarkup(React.createElement(TownHeader, { content: p.content, townSlug: p.towns[0].slug }));
  assert.match(town, /HVAC/);
  assert.match(town, /St\. Cloud/);
  assert.match(town, /works in St\. Cloud/);
});

test('nothing that saves, exports or carries over imports the preview', () => {
  const offenders = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) { walk(full); continue; }
      if (!/\.(ts|tsx)$/.test(name)) continue;
      const rel = relative(SRC, full).replace(/\\/g, '/');
      if (rel.startsWith('components/leads/') || rel === 'lib/lead-preview.ts') continue;
      if (/lead-preview/.test(readFileSync(full, 'utf8'))) offenders.push(rel);
    }
  };
  walk(SRC);
  assert.deepEqual(offenders, []);
});

// Both shipped in #118 and were found clicking through (2026-11-14). The app's React root is the
// document, so a box's stopPropagation never kept Esc from the card's own document listener: Esc in
// an empty "+ Add new" box closed the whole card. And the preview's site runs in its own frame, so
// after a click in it Esc reached neither the console window nor the site's wrapper.
test('Esc closes only the box it was pressed in, and closes the preview after a click inside it', () => {
  const modal = read('components/leads/LeadModal.tsx');
  assert.match(modal, /e\.key !== 'Escape' \|\| e\.defaultPrevented\) return;\s*tryClose\(\)/);
  for (const rel of ['components/leads/LeadModal.tsx', 'components/leads/BusinessTab.tsx']) {
    const src = read(rel);
    const handlers = src.match(/if \(e\.key === 'Escape'\) \{[^}]*\}/g) ?? [];
    assert.ok(handlers.length > 0, `${rel} has an Esc handler`);
    for (const h of handlers) assert.match(h, /e\.preventDefault\(\)/, `${rel}: ${h}`);
  }
  const preview = read('components/leads/preview/LeadSitePreview.tsx');
  assert.match(preview, /setSiteWin\(el\.ownerDocument\.defaultView\)/);
  assert.match(preview, /\[window, \.\.\.\(siteWin && siteWin !== window \? \[siteWin\] : \[\]\)\]/);
  assert.match(preview, /w\.addEventListener\('keydown', onKey, true\)/);
});

// Found clicking through (2026-11-14): one saved review read "Using: … 1 reviews".
test('the Using line counts one of a thing in the singular', () => {
  assert.equal(TOOL.count(1, 'review', 'reviews'), '1 review');
  assert.equal(TOOL.count(2, 'review', 'reviews'), '2 reviews');
  const tab = read('components/leads/SitePreviewTab.tsx');
  for (const [one, many] of [['fact', 'facts'], ['photo', 'photos'], ['review', 'reviews'], ['town', 'towns'], ['service', 'services']]) {
    assert.ok(tab.includes(`'${one}', '${many}'`), `${many} passes its singular`);
  }
});

test('the review form uses Intake › Reviews’ own words', () => {
  const intake = read('components/wizard/intake/ReviewsStep.tsx');
  const intakeLib = read('lib/review-draft.ts');
  const words = [
    REVIEW_FORM.source, REVIEW_FORM.link, REVIEW_FORM.name, REVIEW_FORM.text, REVIEW_FORM.tick, REVIEW_FORM.saved,
    REVIEW_FORM.newReview, REVIEW_FORM.edit, REVIEW_FORM.remove, REVIEW_FORM.notRecorded, ...Object.values(REVIEW_FORM.sourceLabel),
  ];
  for (const w of words) assert.ok(intake.includes(w), `"${w}" is not in ReviewsStep.tsx`);
  // Save review and its status line (2026-11-15): the same words in both forms.
  assert.ok(intake.includes(`>${REVIEW_FORM.save}<`), 'the save button');
  assert.ok(intake.includes(REVIEW_FORM.needs(['{missing}']).split('{missing}')[0]), 'the status line');
  assert.ok(intakeLib.includes('the word-for-word tick'));
});

test('the approved words, as approved (spot check of the lines a lead sees)', () => {
  assert.equal(PREVIEW.askAbout('Duct Cleaning'), 'Ask us about Duct Cleaning.');
  assert.equal(TOOL.preview, 'Preview site');
  assert.equal(CARD.addNew, '+ Add new');
  assert.equal(CARD.townPlaceholder, 'Town, ST');
  assert.equal(PHOTO_REASON['too-small'], 'too small');
  assert.equal(restrictedBanner('ME', 'mainTown'), 'Main town is in Maine. No clients in Maine, Utah or California for now.');
  const copy = read('lib/lead-sales-ui-copy.ts').replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');
  assert.ok(!/[–—]/.test(copy), 'no dashes in the copy');
});

// The intake's editor starts a review with no rating (2026-11-14, no-invented-stars.test.mjs). The
// Sales tool's form is that form, miniaturized, and started every new review at five stars: an
// operator who never touched the stars saved a five-star rating nobody gave.
test('a new review in the Sales tool starts with no rating, like the intake’s', () => {
  const tab = read('components/leads/SitePreviewTab.tsx');
  const drafts = tab.match(/\{ id: newId\(\), [^}]*\}/g) ?? [];
  assert.equal(drafts.length, 2, 'the first draft and the one New review starts');
  for (const d of drafts) assert.match(d, /stars: 0,/, d);
});

// Xander, 2026-11-14, after #118: with no photo kept the tool read "0 kept · 5 more left out".
test('with no photo kept, the photo line reads "{n} left out" and there is no "0 kept" tag', () => {
  assert.equal(photoLeftOutLine(0, 5, 'too small, a logo or icon'), '5 left out: too small, a logo or icon.');
  assert.equal(photoLeftOutLine(2, 5, 'too small'), TOOL.leftOut(5, 'too small'), 'S51 unchanged beside kept photos');
  assert.equal(TOOL.leftOut(5, 'too small'), '5 more left out: too small.');
  const tab = read('components/leads/SitePreviewTab.tsx');
  assert.match(tab, /photoLeftOutLine\(photos\.length, rejected\.length, reasonLine\)/);
  assert.ok(!/TOOL\.leftOut\(/.test(tab), 'the tab picks the line through photoLeftOutLine');
  assert.match(tab, /photos\.length > 0 && <span[^>]*>\{TOOL\.kept\(photos\.length\)\}/, 'the kept tag shows only with kept photos');
});

// L4, and Xander 2026-11-14 after #118: the main city links home and never gets a mock town page.
// The phone view's Areas page already did (the template's areasIndex); the computer menu opened one.
// Since 2026-11-18 the computer Areas menu is the template nav's own (#169), which lists the site's
// town pages, as on a live site; the main town has none (L4). The preview's own menu, which listed
// the main town going Home, is gone (test/preview-wiring.test.mjs). The Areas page still does.
test('the main town goes Home from the Areas page, and has no mock town page', () => {
  const p = buildLeadPreview(FULL);
  assert.ok(!p.towns.some((t) => t.town === 'Kissimmee'), 'no mock page for the main town');
  const index = areasIndex(p.content);
  assert.deepEqual(index.map((t) => [t.town, t.href]), [['Kissimmee', '/'], ['St. Cloud', `/areas/${p.towns[0].slug}`], ['Celebration', `/areas/${p.towns[1].slug}`]]);
  const preview = read('components/leads/preview/LeadSitePreview.tsx');
  assert.ok(!/areasIndex\(content\)|model\.towns\.map\(/.test(preview), 'the preview draws no Areas menu of its own');
});

// Found clicking through (2026-11-14): on a phone, tapping Areas on the Areas page left the menu
// open. A live site reloads the page on every link, which closes it; the preview only swapped
// pages when the page changed, so a link to the page already shown kept the open menu.
test('every link in the preview is a fresh page, so the phone menu closes on the page it is on', () => {
  const preview = read('components/leads/preview/LeadSitePreview.tsx');
  assert.match(preview, /setVisit\(\(v\) => v \+ 1\)/);
  // Each section's key carries the visit; pageNodes' own key starts with the page's route.
  assert.match(preview, /key=\{`\$\{visit\}-\$\{n\.key\}`\}/);
  assert.match(read('app/c/[slug]/build/page-nodes.tsx'), /key: `\$\{page\.route\}-\$\{ref\.categoryId\}-\$\{i\}`/);
});

// Xander, 2026-11-15: "This is not really supposed to be a mock-up view, but rather just an example
// of the site. So the site should fill out the entire page." The bar (Preview, the business name,
// Mark what's real, Computer / Phone, Close) and the "Sample site" line are gone, words and all.
test('the preview is the site alone, edge to edge, with no bar, toggles or sample line', () => {
  for (const k of ['chip', 'theirs', 'template', 'markReal', 'computer', 'phone', 'close', 'sample']) {
    assert.ok(!(k in PREVIEW), `PREVIEW.${k} is retired`);
  }
  const preview = read('components/leads/preview/LeadSitePreview.tsx');
  for (const gone of ['setDevice', 'setMark', 'markReal', 'PHONE_WIDTH', 'data-lp-skip', 'PREVIEW.sample']) {
    assert.ok(!preview.includes(gone), `${gone} is gone from the preview`);
  }
  assert.match(preview, /className="fixed inset-0 z-\[120\] bg-white"/, 'the site fills the window');
  assert.ok(!('realText' in buildLeadPreview(FULL)), 'nothing left that only Mark what’s real used');
  const all = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) walk(full);
      else if (/.(ts|tsx)$/.test(name)) all.push(readFileSync(full, 'utf8'));
    }
  };
  walk(SRC);
  assert.ok(!all.some((t) => t.includes('built from what we know')), 'the sample line is nowhere');
});

// With no bar there is no Close button: Esc (above) and the browser's Back close it. Opening pushes
// one history entry and Back pops it; closing with Esc takes that entry back off, so Back afterwards
// leaves the console page as it would have before the preview opened.
test('the browser Back button closes the preview', () => {
  const preview = read('components/leads/preview/LeadSitePreview.tsx');
  for (const needle of ["window.history.pushState({ jddLeadPreview: true }, '')", "window.addEventListener('popstate', onPop)", 'window.history.back()']) {
    assert.ok(preview.includes(needle), needle);
  }
});

// Xander, 2026-11-15: "The preview pages need more placeholder content to showcase the page if there
// is no data to fill the spaces." Option A, no new words: each mock service page gets the preset's
// own FAQs (claim-filtered), the trade's placeholder photos, the lead's towns and the card line as
// About; each mock town page gets the photos. Preview-only, like the rest of the preview.
test('a mock service page and town page are filled from the template, with no claims', async () => {
  const { serviceBySlug, serviceQuestions } = await import('../src/lib/serviceLinks.ts');
  const { aboutParagraphs, ourWorkPhotos } = await import('../src/lib/servicePage.tsx');
  const { townJobs } = await import('../src/lib/townLinks.ts');
  const CLAIM_WORDS = /since 2009|18\+|NATE|4\.9|180\+|340|24\/7|30-year|\$150|100%|price-lock|guarantee|warranty|veteran-owned|family-owned|\b(licensed|insured|certified)\b/i;
  for (const id of LEAD_TRADE_VERTICALS) {
    const lead = { ...BARE, trades: [{ kind: 'vertical', id }], services: ['Water Heater Repair'], mainTown: 'Orlando, FL', serviceTowns: ['Winter Park, FL'] };
    const p = buildLeadPreview(lead);
    const s = serviceBySlug(p.content, p.services[0].slug);
    assert.ok(s, `${id}: the service resolves`);
    assert.ok(serviceQuestions(p.content, s).length >= 3, `${id}: common questions from the preset`);
    assert.ok(ourWorkPhotos(p.content, s).length >= 2, `${id}: placeholder photos`);
    // A typed service with no card line of its own: the trade's About paragraph (option B).
    const { PREVIEW_PLACEHOLDER_COPY } = await import('../src/lib/preview-placeholder-copy.ts');
    assert.deepEqual(aboutParagraphs(s).map((x) => x.text), [PREVIEW_PLACEHOLDER_COPY[id].about], `${id}: About`);
    assert.deepEqual(s.item.areas, ['Orlando', 'Winter Park'], `${id}: the lead's towns`);
    for (const t of p.towns) assert.ok(townJobs(p.content, t.town).length >= 1, `${id}: photos on ${t.town}'s page`);
    // Nothing added makes a claim: the questions are the claim-filtered preset's, the photos are stock.
    const added = JSON.stringify([serviceQuestions(p.content, s), ourWorkPhotos(p.content, s)]);
    // About from a preset card line (no typed service): never one that promises speed or availability.
    const bare = buildLeadPreview({ ...lead, services: [] });
    for (const ps of bare.services) {
      const about = aboutParagraphs(serviceBySlug(bare.content, ps.slug)).map((x) => x.text).join(' ');
      assert.ok(about, `${id}: ${ps.name} has an About`);
      assert.ok(!/\bsame[- ]day\b|\bemergency\b|\btoday\b|\bfree\b|\bfast\b|\bquick|\baround the clock\b|\banytime\b/i.test(about.replace(ps.name, '')), `${id}: ${ps.name}: ${about}`);
    }
    assert.ok(!CLAIM_WORDS.test(added), `${id}: no claim in ${added.slice(0, 200)}`);
  }
});
