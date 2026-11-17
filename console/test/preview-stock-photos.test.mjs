// Stock photos for the lead's site preview (Xander, 2026-11-18): a lead with no photos of its own
// gets an Unsplash photo of its trade in the preview's hero, picked at random from the first 12
// results of ONE search, stored on the lead, credited as Unsplash asks, and never anywhere but the
// preview. No key, or any failure, keeps the template's placeholders.
//
// The search response here is test/fixtures/unsplash/search-docs-shape.json, built from Unsplash's
// published docs example because no key exists yet to record one. scripts/record-unsplash-fixture.mjs
// records real ones once UNSPLASH_ACCESS_KEY is in jdd-ops/.env.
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
  stockTrade,
  toStockPhoto,
  usableResults,
} from '../src/lib/stockPhotos.ts';
import { buildLeadPreview, previewVertical } from '../src/lib/lead-preview.ts';
import { leadFacts, leadSitePatch } from '../src/lib/leadFacts.ts';
import { parseSalesFields } from '../src/lib/leadSalesInput.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (rel) => readFileSync(join(SRC, rel), 'utf8');
const FIXTURE = JSON.parse(readFileSync(fileURLToPath(new URL('./fixtures/unsplash/search-docs-shape.json', import.meta.url)), 'utf8'));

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
  assert.deepEqual(Object.keys(TRADE_QUERY).sort(), ['car-detailing', 'hvac', 'lawn-care', 'plumbing', 'roofing']);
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
  assert.deepEqual(STOCK_CREDIT, { before: 'Photo by', middle: 'on', site: 'Unsplash' });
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
  // The credit renders in the preview, both links from creditLinks.
  const preview = read('components/leads/preview/LeadSitePreview.tsx');
  assert.match(preview, /\{model\.stockPhoto && \(/);
  assert.match(preview, /creditLinks\(model\.stockPhoto\)\.photographer/);
  assert.match(preview, /creditLinks\(model\.stockPhoto\)\.unsplash/);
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
  assert.match(read('app/api/leads/stock-photo/route.ts'), /patchLead\(lead\.id, \{ stockPhoto: toStockPhoto\(/);
});

test('no key or any failure keeps the placeholders, and the key never leaves the server', () => {
  const route = read('app/api/leads/stock-photo/route.ts');
  assert.match(route, /if \(!key\) return answer\(lead, 'no-key'\);/);
  // One search at a time per lead: a second call meanwhile doesn't search again.
  assert.match(route, /if \(inFlight\.has\(lead\.id\)\) return answer\(lead, 'in-progress'\);\s*inFlight\.add\(lead\.id\);/);
  assert.match(route, /\} finally \{\s*inFlight\.delete\(lead\.id\);/);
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
