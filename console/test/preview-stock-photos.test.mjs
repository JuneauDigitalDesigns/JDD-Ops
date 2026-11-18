// Stock photos for the lead's site preview (Xander, 2026-11-18): a lead with no photos of its own
// gets an Unsplash photo of its trade in the preview's hero, picked at random from the first 12
// results of ONE search, stored on the lead, credited as Unsplash asks, and never anywhere but the
// preview. No key, or any failure, keeps the template's placeholders.
//
// The searches in test/fixtures/unsplash/search-<term>.json are RECORDED (2026-11-18, one per trade
// term, by scripts/record-unsplash-fixture.mjs with Xander's key). search-docs-shape.json is built
// from Unsplash's docs example and adds the cases no recorded search had: a premium result, an
// Unsplash+ host, no photographer link, no download_location.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  STOCK_CREDIT,
  TRADE_QUERY,
  creditLinks,
  downloadLocation,
  heroUrl,
  needsStockPhoto,
  pickResult,
  stockQuery,
  stockSubject,
  stockTrade,
  toStockPhoto,
  usableResults,
  creditIconSpot,
  stockPhotoBase,
} from '../src/lib/stockPhotos.ts';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as PhotoCreditIconModule from '../src/components/leads/preview/PhotoCreditIcon.tsx';
// tsx hands a .tsx default export over wrapped, as test/cold-call-script.test.mjs notes.
const PhotoCreditIcon = PhotoCreditIconModule.default?.default ?? PhotoCreditIconModule.default;
// tsx compiles JSX to React.createElement, as the other render tests note.
globalThis.React = React;
import { buildLeadPreview, previewVertical } from '../src/lib/lead-preview.ts';
import { leadFacts, leadSitePatch } from '../src/lib/leadFacts.ts';
import { parseSalesFields } from '../src/lib/leadSalesInput.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
// Line endings normalised on read: a Windows checkout has CRLF (git autocrlf), and patterns here expect \n.
const read = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
const fixture = (name) => JSON.parse(readFileSync(fileURLToPath(new URL(`./fixtures/unsplash/${name}.json`, import.meta.url)), 'utf8'));
const FIXTURE = fixture('search-docs-shape');
/** The recorded search for each trade's own term. */
const RECORDED = {
  hvac: fixture('search-air-conditioner-repair'),
  roofing: fixture('search-roof-repair'),
  plumbing: fixture('search-plumber'),
  'lawn-care': fixture('search-lawn-mowing'),
  'car-detailing': fixture('search-car-detailing'),
  'pressure-washing': fixture('search-pressure-washing'),
};
/** Every pick rand can make: one per slot of the first 12. */
const everyPick = (results, subject) =>
  new Set(Array.from({ length: 12 }, (_, i) => pickResult(results, () => i / 12, subject)?.id ?? null));

const lead = (extra = {}) => ({
  id: 'l1', receivedAt: 1, source: 'manual', stage: 'new', name: 'Sam', businessName: 'Sample Heating & Air',
  phone: '(407) 555-0100', planInterest: null, activity: [], trades: [{ kind: 'vertical', id: 'hvac' }], ...extra,
});

test('the search term comes from the lead\'s services, tuned per trade', () => {
  assert.equal(stockQuery(lead({ services: ['AC Repair'] })), 'air conditioner repair');
  assert.equal(stockQuery(lead({ services: ['HVAC Maintenance'] })), 'air conditioner maintenance');
  assert.equal(stockQuery(lead({ services: ['Water Heater Install'] })), 'water heater install');
  // No services: the trade's own term.
  assert.equal(stockQuery(lead()), 'air conditioner repair');
  assert.equal(stockQuery(lead({ trades: [{ kind: 'vertical', id: 'lawn-care' }] })), 'lawn mowing');
  assert.deepEqual(Object.keys(TRADE_QUERY).sort(), ['car-detailing', 'hvac', 'lawn-care', 'plumbing', 'pressure-washing', 'roofing']);
  assert.equal(stockQuery(lead({ trades: [{ kind: 'vertical', id: 'pressure-washing' }] })), 'pressure washing'); // W64
});

test('the stock search uses the same trade as the preview', () => {
  for (const l of [
    {}, { trade: 'Plumbing' }, { trade: 'lawn-care' }, { trade: 'Pool service' }, { trade: 'Plumbing', trades: [] },
    { trades: [{ kind: 'custom', label: 'Pool' }, { kind: 'vertical', id: 'roofing' }] },
    { trades: [{ kind: 'vertical', id: 'car-detailing' }] },
  ]) {
    assert.equal(stockTrade(l), previewVertical(l), JSON.stringify(l));
  }
});

test('one search per pick: a new one only when the lead has no photos and no pick for today\'s term', () => {
  const pick = toStockPhoto(FIXTURE.results[0], 'air conditioner repair', 'jdd_console', 1);
  assert.equal(needsStockPhoto(lead()), true);
  assert.equal(needsStockPhoto(lead({ stockPhoto: pick })), false);
  // The term changed (a service was added): a new search.
  assert.equal(needsStockPhoto(lead({ stockPhoto: pick, services: ['Furnace Repair'] })), true);
  // Photos of its own: never a stock photo.
  const own = { url: 'https://example.com/van.jpg', sourcePage: 'https://example.com/', width: 1600, height: 1000, contentType: 'image/jpeg', alt: '' };
  assert.equal(needsStockPhoto(lead({ photos: [own] })), false);
});

test('only free photos with a photographer to credit, picked at random from the first 12', () => {
  assert.deepEqual(usableResults(FIXTURE.results).map((r) => r.id), ['eOLpJytrbsQ', 'Dwu85P9SOIk']);
  assert.equal(pickResult(FIXTURE.results, () => 0).id, 'eOLpJytrbsQ');
  assert.equal(pickResult(FIXTURE.results, () => 0.99).id, 'Dwu85P9SOIk');
  assert.equal(pickResult([], () => 0), null);
  // Never past the 12th usable result.
  const many = Array.from({ length: 20 }, (_, i) => ({ ...FIXTURE.results[0], id: `p${i}` }));
  assert.equal(pickResult(many, () => 0.9999).id, 'p11');
  // What real responses carry instead of premium/plus: sponsored, or not a photo, is skipped.
  const real = RECORDED.roofing.results[0];
  assert.equal(real.asset_type, 'photo');
  assert.equal(real.sponsorship, null);
  assert.deepEqual(usableResults([{ ...real, sponsorship: { tagline: 'Ad' } }, { ...real, asset_type: 'illustration' }]), []);
});

test('recorded searches: every result is free, hotlinkable and creditable, as the code assumes', () => {
  for (const [trade, body] of Object.entries(RECORDED)) {
    assert.equal(body.results.length, 12, trade);
    assert.equal(usableResults(body.results).length, 12, `${trade}: all 12 are free photos with a credit`);
    for (const r of body.results) {
      assert.match(r.urls.raw, /^https:\/\/images\.unsplash\.com\/.*[?&]ixid=/, `${trade} ${r.id}`);
      assert.equal(downloadLocation(r), r.links.download_location, `${trade} ${r.id}: its own download link`);
    }
  }
});

test('recorded searches: only photos that show the trade are picked, never the off-topic ones', () => {
  // Off-topic results really returned in the first 12 (2026-11-18), by id and Unsplash's own alt text.
  const OFF = {
    hvac: ['gSvCiyLnCeU' /* a solar panel on a roof */, '32sdOfMXRC8' /* a white phone mounted to the side of a building */, 'oM9Ygakc8tI' /* a view of a building through a window */],
    plumbing: ['DcLs-PGA2XQ' /* a man wearing a hard hat and holding a gun */, '60krlMMeWxU' /* mechanics tool lot */],
    roofing: ['Mu9uo42SXEY' /* black and white glass building */],
    'car-detailing': ['tmAynVA_ihE' /* red sports car */, 'pWGUMQSWBwI' /* black car gps turned on in car */],
    // Recorded 2026-11-18. W64: kept only when the description says pressure, power wash or washing.
    'pressure-washing': ['AIljyZlF5ZE' /* man in yellow jacket standing near gas pump */, 'u7B2HTbzVko' /* white porsche 911 parked near white house */, '79fI9OWwxMA' /* Worker washes a bridge sidewalk with a hose */],
  };
  // Lawn care is all 12: the aerial sports-field shot's description reads "Croke Park grass cutter".
  const ON = { hvac: 6, roofing: 11, plumbing: 6, 'lawn-care': 12, 'car-detailing': 3, 'pressure-washing': 2 };
  for (const [trade, body] of Object.entries(RECORDED)) {
    const subject = stockSubject({ trades: [{ kind: 'vertical', id: trade }] });
    const picks = everyPick(body.results, subject);
    assert.ok(!picks.has(null), `${trade}: always a pick`);
    for (const id of OFF[trade] ?? []) assert.ok(!picks.has(id), `${trade}: never ${id}`);
    assert.equal(picks.size, ON[trade], `${trade}: on-subject results`);
  }
  // A result with no description can't show it's on subject; with nothing on subject, no pick.
  const plumbing = stockSubject({ trades: [{ kind: 'vertical', id: 'plumbing' }] });
  assert.equal(pickResult([{ ...RECORDED.plumbing.results[0], alt_description: null, description: null }], () => 0, plumbing), null);
  assert.equal(pickResult(RECORDED['car-detailing'].results, () => 0, plumbing), null);
});

test('Unsplash\'s rules: hotlinked URL with ixid kept, the download event, the credit with UTM links', () => {
  const r = FIXTURE.results[0];
  assert.equal(heroUrl(r.urls.raw), `${r.urls.raw}&w=1600&q=80&fit=crop&auto=format`);
  assert.match(heroUrl(r.urls.raw), /ixid=/);
  assert.equal(downloadLocation(r), r.links.download_location);
  // The docs' search example has no download_location: the documented /photos/{id}/download.
  assert.equal(downloadLocation(FIXTURE.results[4]), 'https://api.unsplash.com/photos/Dwu85P9SOIk/download');
  const p = toStockPhoto(r, 'air conditioner repair', 'jdd_console', 5);
  assert.deepEqual(
    { id: p.id, photographer: p.photographer, photographerUrl: p.photographerUrl, query: p.query, alt: p.alt },
    { id: 'eOLpJytrbsQ', photographer: 'Jeff Sheldon', photographerUrl: 'https://unsplash.com/@ugmonk', query: 'air conditioner repair', alt: 'technician servicing an outdoor air conditioner' },
  );
  assert.deepEqual(creditLinks(p), {
    photographer: 'https://unsplash.com/@ugmonk?utm_source=jdd_console&utm_medium=referral',
    unsplash: 'https://unsplash.com/?utm_source=jdd_console&utm_medium=referral',
  });
  assert.deepEqual(STOCK_CREDIT, { before: 'Photo by', middle: 'on', site: 'Unsplash', label: 'Photo credit' });
});

test('the preview\'s hero is the pick, credited; photos of their own win', () => {
  const pick = toStockPhoto(FIXTURE.results[0], 'air conditioner repair', 'jdd_console', 5);
  const m = buildLeadPreview(lead({ stockPhoto: pick }));
  assert.equal(m.content.images.hero.portrait, pick.url);
  assert.deepEqual(m.stockPhoto, pick);
  const own = { url: 'https://example.com/van.jpg', sourcePage: 'https://example.com/', width: 1600, height: 1000, contentType: 'image/jpeg', alt: 'Our van' };
  const withOwn = buildLeadPreview(lead({ stockPhoto: pick, photos: [own], scanAllowedAt: 1 }));
  assert.equal(withOwn.stockPhoto, null);
  assert.notEqual(withOwn.content.images.hero.portrait, pick.url);
});

test('the credit is a tiny "i" on the photo: hover or focus shows Unsplash\'s wording with both UTM links', () => {
  const pick = toStockPhoto(RECORDED.roofing.results[0], 'roof repair', 'jdd_console', 5);
  const render = (open) =>
    renderToStaticMarkup(React.createElement(PhotoCreditIcon, { photo: pick, left: 100, top: 50, open, onOpenChange: () => {} }));
  const closed = render(false);
  const open = render(true);
  // Closed: one small labelled button; the credit is in the page but hidden.
  assert.match(closed, /<button type="button" aria-label="Photo credit" aria-expanded="false" aria-controls="[^"]+"/);
  assert.match(closed, />i<\/button>/);
  assert.match(closed, /width:22px;height:22px/);
  assert.match(closed, /<div id="[^"]+" hidden=""/);
  // Open: "Photo by {name} on Unsplash", both linked with Unsplash's UTM parameters, in a new tab.
  assert.match(open, /aria-expanded="true"/);
  assert.ok(!/hidden=""/.test(open));
  const links = creditLinks(pick);
  const text = open.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
  assert.ok(text.includes(`Photo by ${pick.photographer} on Unsplash`), text);
  for (const href of [links.photographer, links.unsplash]) {
    assert.ok(open.includes(`href="${href.replace(/&/g, '&amp;')}" target="_blank" rel="noopener noreferrer"`), href);
    assert.match(href, /\?utm_source=jdd_console&utm_medium=referral$/);
  }
  // Hover, keyboard focus and a tap open it; leaving closes it (read from source: events don't render).
  const icon = read('components/leads/preview/PhotoCreditIcon.tsx');
  for (const h of ['onMouseEnter={() => onOpenChange(true)}', 'onMouseLeave={() => onOpenChange(false)}', 'onFocus={() => onOpenChange(true)}', 'onClick={() => onOpenChange(true)}']) {
    assert.ok(icon.includes(h), h);
  }
  assert.match(icon, /onBlur=\{\(e\) => \{\s*if \(!e\.currentTarget\.contains\(e\.relatedTarget as Node \| null\)\) onOpenChange\(false\);/);
  // In the photo's bottom-left corner, inset by 10px: the right edge has the console's Colors tab.
  assert.deepEqual(creditIconSpot({ left: 0, top: 80, width: 1200, height: 600 }), { left: 10, top: 648 });
  assert.match(icon, /position: 'absolute', left: 0, bottom: '100%'/);
  assert.equal(stockPhotoBase(pick.url), RECORDED.roofing.results[0].urls.raw.split('?')[0]);
});

test('the preview shows the "i" only over an Unsplash hero, outside the wrapper that cancels links; no pill', () => {
  const preview = read('components/leads/preview/LeadSitePreview.tsx');
  // Only with a stock photo, found on the page by its address.
  assert.match(preview, /\{model\.stockPhoto && creditSpot && \(/);
  assert.match(preview, /const stockBase = model\.stockPhoto \? stockPhotoBase\(model\.stockPhoto\.url\) : '';/);
  assert.match(preview, /\(i\.currentSrc \|\| i\.src \|\| ''\)\.includes\(stockBase\)/);
  // Its layer comes before the site's wrapper, whose click capture would cancel the credit's links.
  const layer = preview.indexOf('<PhotoCreditIcon');
  const wrapper = preview.indexOf('ref={attachSite}');
  assert.ok(layer > 0 && wrapper > layer, 'the icon sits outside [data-lp-site]');
  assert.match(preview, /<div style=\{\{ position: 'relative', height: 0, zIndex: 40 \}\}>/);
  // Esc closes an open credit before the preview.
  assert.match(preview, /if \(colorsOpenRef\.current\) setColorsOpen\(false\);\s*else if \(creditOpen\) setCreditOpen\(false\);\s*else closeRef\.current\(\);/);
  // The visible pill is gone.
  assert.ok(!/fixed bottom-3 left-3/.test(preview));
  assert.ok(!/STOCK_CREDIT/.test(preview), 'the words live in PhotoCreditIcon only');
});

test('preview only: a stock photo never reaches the lead\'s photos, the carryover, the Studio or an export', () => {
  const pick = toStockPhoto(FIXTURE.results[0], 'air conditioner repair', 'jdd_console', 5);
  const l = lead({ stockPhoto: pick });
  // Not one of the lead's photos, so nothing that reads them (carryover, close, Studio) sees it.
  assert.deepEqual(leadFacts(l).photos, []);
  assert.ok(!JSON.stringify(leadSitePatch(l)).includes('unsplash'), 'conversion carries no stock photo');
  assert.match(read('lib/leadCarryoverIo.ts'), /const photos = leadFacts\(lead\)\.photos;/);
  // The card can't write it: PATCH /api/leads ignores it.
  const out = parseSalesFields({ stockPhoto: pick }, l);
  assert.equal(out.ok, true);
  assert.ok(!('stockPhoto' in out.patch));
  // Only the stock-photo route writes it.
  assert.match(read('app/api/leads/stock-photo/route.ts'), /patchLead\(lead\.id, \{\s*stockPhoto: toStockPhoto\(/);
});

test('no key or any failure keeps the placeholders, and the key never leaves the server', () => {
  const route = read('app/api/leads/stock-photo/route.ts');
  assert.match(route, /if \(!key\) return answer\(lead, 'no-key'\);/);
  // One search at a time per lead: a second call meanwhile doesn't search again.
  assert.match(route, /if \(inFlight\.has\(lead\.id\)\) return answer\(lead, 'in-progress'\);/);
  assert.match(route, /inFlight\.add\(lead\.id\);\s*try \{/);
  assert.match(route, /\} finally \{\s*inFlight\.delete\(lead\.id\);/);
  // Picks are on subject; a services term with nothing on subject retries once with the trade's term.
  assert.match(route, /pickResult\(await searchUnsplash\(query, key\), Math\.random, subject\)/);
  assert.match(route, /if \(!picked && tradeTerm && tradeTerm !== query\) picked = pickResult\(await searchUnsplash\(tradeTerm, key\), Math\.random, subject\);/);
  // A miss is remembered for an hour, checked before any search, so reopening spends no request.
  assert.match(route, /const MISS_MS = 60 \* 60 \* 1000;/);
  assert.match(route, /if \(Date\.now\(\) - \(missed\.get\(missKey\) \?\? 0\) < MISS_MS\) return answer\(lead, 'no-results'\);\s*inFlight\.add/);
  assert.match(route, /missed\.set\(missKey, Date\.now\(\)\);\s*return answer\(lead, 'no-results'\);/);
  assert.match(route, /return answer\(lead, 'failed'\);/);
  // The answer carries the lead and a reason, never the key; the log carries only the error code.
  assert.match(route, /NextResponse\.json\(\{ lead: withSanitizedNotes\(l\), \.\.\.\(skipped \? \{ skipped \} : \{\}\) \}\)/);
  assert.match(route, /console\.error\('\[\/api\/leads\/stock-photo\] unsplash failed:', e instanceof Error \? e\.message : 'unknown'\);/);
  const client = read('lib/unsplash.ts');
  assert.match(client, /^import 'server-only';/);
  assert.match(client, /Authorization: `Client-ID \$\{key\}`, 'Accept-Version': 'v1'/);
  assert.match(client, /super\(`unsplash \$\{code\}`\)/, 'an error names its code, not the request');
  // The preview asks once, and leaves the placeholders on any failure.
  assert.match(read('components/leads/preview/LeadPreviewPage.tsx'), /if \(!needsStockPhoto\(initial\)\) return;/);
});

test('one search of 12 landscape results, safe-search on', () => {
  // lib/unsplash.ts is server-only, so node can't import it here: its request is read from source.
  const client = read('lib/unsplash.ts');
  for (const [k, v] of [['query', 'query'], ['per_page', "'12'"], ['orientation', "'landscape'"], ['content_filter', "'high'"]]) {
    assert.ok(client.includes(`u.searchParams.set('${k}', ${v});`), k);
  }
  assert.match(client, /new URL\(`\$\{API\}\/search\/photos`\)/);
  assert.match(client, /const API = 'https:\/\/api\.unsplash\.com';/);
});
