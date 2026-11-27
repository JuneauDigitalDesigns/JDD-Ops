// The Site preview left the sales tool for the Live Leads board (Xander, 2026-11-18):
//   - a "Site preview" button near the top of the board opens a window listing every lead on it;
//     selecting one highlights and checks it;
//   - for that lead it offers what the sales tool did (scan their site, enter their reviews) and a
//     photo for each preview section that uses one, uploaded or typed in, which replaces the
//     Unsplash pick for that section; uploads are the lead's own files on this machine, raster only;
//   - "Preview site" still opens /leads/live/{slug} in a new tab;
//   - the sales tool's tabs are then Script, Objections, System, Plans.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { PREVIEW_PHOTO_UI, parsePreviewPhotos, previewLink, previewPhotosActivity, slotLabel, withoutFile } from '../src/lib/leadPreviewPhotos.ts';
import { buildLeadPreview } from '../src/lib/lead-preview.ts';
import { needsStockPhoto } from '../src/lib/stockPhotos.ts';
import { BOARD } from '../src/lib/lead-board-copy.ts';
import { ACTIVITY_TEXT } from '../src/lib/leadActivity.ts';
import { TABS } from '../src/lib/sales-tool.ts';
// tsx compiles JSX to classic React.createElement calls (see brand-chrome.test.mjs).
globalThis.React = React;

const SRC = fileURLToPath(new URL('../src', import.meta.url));
// Line endings normalised on read: a Windows checkout has CRLF (git autocrlf), and patterns here expect \n.
const read = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
const code = (rel) => read(rel).replace(/\/\/[^\n]*|\/\*[\s\S]*?\*\//g, '');
const mod = await import('../src/components/leads/BoardSitePreview.tsx');
const BoardSitePreview = mod.default?.default ?? mod.default;

const LEAD_ID = '11111111-1111-4111-8111-111111111111';
const FILE_ID = '22222222-2222-4222-8222-222222222222';
const lead = (extra = {}) => ({
  id: LEAD_ID, receivedAt: 1, source: 'manual', stage: 'new', name: 'Sam', businessName: 'Sample Heating & Air',
  phone: '(407) 555-0100', planInterest: null, activity: [], trades: [{ kind: 'vertical', id: 'hvac' }],
  services: ['AC Repair', 'Duct Cleaning'],
  stockPhoto: { url: 'https://images.unsplash.com/photo-1?w=1600', alt: 'An air conditioner', query: 'air conditioner repair', credit: { name: 'A', url: 'https://unsplash.com/@a' } },
  ...extra,
});
const hero = (l) => buildLeadPreview(l).content.images.hero;

// ── The section photos: what may be saved ──────────────────────────────────────────────────────

test('an upload is saved by its file id, its address built here; a link must be https', () => {
  const ok = parsePreviewPhotos({
    hero: { kind: 'upload', fileId: FILE_ID, url: 'https://evil.example/x.png' },
    about: { kind: 'link', url: 'https://cdn.example.com/about.jpg' },
    'service:ac-repair': null,
  }, LEAD_ID);
  assert.ok(ok.ok);
  assert.deepEqual(ok.photos, {
    hero: { kind: 'upload', fileId: FILE_ID, url: `/api/leads/${LEAD_ID}/files/${FILE_ID}` },
    about: { kind: 'link', url: 'https://cdn.example.com/about.jpg' },
  }, 'the request\'s url for an upload is ignored; null is no photo');
  for (const bad of ['http://cdn.example.com/a.jpg', 'javascript:alert(1)', 'data:image/png;base64,AAAA', 'https://user:pw@cdn.example.com/a.jpg', 'https://localhost/a.jpg', `https://a.example/${'x'.repeat(600)}`]) {
    assert.equal(previewLink(bad), null, bad);
    assert.equal(parsePreviewPhotos({ hero: { kind: 'link', url: bad } }, LEAD_ID).ok, false, bad);
  }
  assert.equal(parsePreviewPhotos({ footer: { kind: 'link', url: 'https://a.example/a.jpg' } }, LEAD_ID).ok, false, 'not a section');
  assert.equal(parsePreviewPhotos({ hero: { kind: 'upload', fileId: '../../etc' } }, LEAD_ID).ok, false, 'not a file id');
  assert.equal(parsePreviewPhotos([], LEAD_ID).ok, false);
});

test('each change to a section photo is in the lead\'s activity, by section', () => {
  const link = (u) => ({ kind: 'link', url: u });
  const names = ['AC Repair'];
  assert.deepEqual(previewPhotosActivity(undefined, { hero: link('https://a.example/1.jpg') }, names).map((a) => a.text), ['Preview photo set: Hero']);
  assert.deepEqual(previewPhotosActivity({ hero: link('https://a.example/1.jpg') }, { hero: link('https://a.example/2.jpg') }, names).map((a) => a.text), ['Preview photo changed: Hero']);
  assert.deepEqual(previewPhotosActivity({ about: link('https://a.example/1.jpg') }, {}, names).map((a) => a.text), ['Preview photo removed: About']);
  assert.deepEqual(previewPhotosActivity(undefined, { 'service:ac-repair': link('https://a.example/1.jpg') }, names).map((a) => a.text), ['Preview photo set: Service: AC Repair']);
  assert.deepEqual(previewPhotosActivity({ hero: link('https://a.example/1.jpg') }, { hero: link('https://a.example/1.jpg') }, names), [], 'unchanged: no line');
  assert.equal(slotLabel('service:duct-cleaning', ['Duct Cleaning']), 'Service: Duct Cleaning');
  // The upload's own line names its size, never the file's name.
  assert.equal(ACTIVITY_TEXT.previewImageUploaded('84 KB'), 'Photo uploaded for the preview (84 KB)');
});

test('deleting an uploaded photo from the lead\'s files puts its section back', () => {
  const up = { kind: 'upload', fileId: FILE_ID, url: `/api/leads/${LEAD_ID}/files/${FILE_ID}` };
  const link = { kind: 'link', url: 'https://a.example/1.jpg' };
  assert.deepEqual(withoutFile({ hero: up, about: link }, FILE_ID), { about: link });
  assert.equal(withoutFile({ about: link }, FILE_ID), null, 'no section used it: nothing to change');
  assert.equal(withoutFile(undefined, FILE_ID), null);
  const del = code('app/api/leads/[id]/files/[fileId]/route.ts');
  assert.match(del, /const photos = lead \? withoutFile\(lead\.previewPhotos, params\.fileId\) : null;/);
  assert.match(del, /await patchLead\(params\.id, \{ activity: \[\{ kind: 'file', text: ACTIVITY_TEXT\.fileRemoved \}, \.\.\.cleared\], previewPhotos: photos \?\? undefined \}\)/);
});

test('an upload for the preview is an image or nothing, on this machine, loopback only', () => {
  const route = code('app/api/leads/[id]/files/route.ts');
  assert.match(route, /const imageOnly = purpose === 'note' \|\| purpose === 'preview';/);
  assert.match(route, /purpose === 'preview' \? ACTIVITY_TEXT\.previewImageUploaded\(sizeText\(out\.file\.size\)\)/);
  assert.match(route, /if \(!isLoopback\(req\)\) return NextResponse\.json\(\{ error: 'local-only' \}, \{ status: 403 \}\);/);
  assert.match(code('app/api/leads/[id]/files/[fileId]/route.ts'), /export async function GET\(req: Request[^)]*\) \{\n {2}if \(!isLoopback\(req\)\)/);
  // The window sends it as a preview photo: raster types only, checked again by the server.
  const photos = code('components/leads/PreviewPhotos.tsx');
  assert.match(photos, /fetch\(`\/api\/leads\/\$\{leadId\}\/files\?purpose=preview`/);
  assert.match(photos, /const IMAGE_TYPES = \['image\/png', 'image\/jpeg', 'image\/webp', 'image\/gif'\];/);
});

// ── The preview: a chosen photo wins its section ──────────────────────────────────────────────

test('a hero photo chosen replaces the Unsplash pick, and its credit; nothing is searched for it', () => {
  assert.equal(hero(lead()).portrait, 'https://images.unsplash.com/photo-1?w=1600', 'the stock photo, before');
  assert.ok(buildLeadPreview(lead()).stockPhoto, 'credited, before');
  const chosen = lead({ previewPhotos: { hero: { kind: 'link', url: 'https://cdn.example.com/their-van.jpg' } } });
  assert.equal(hero(chosen).portrait, 'https://cdn.example.com/their-van.jpg');
  // The first slide; the template pads a slideshow to two, as it does for the stock photo.
  assert.equal(hero(chosen).slides[0].url, 'https://cdn.example.com/their-van.jpg');
  assert.equal(buildLeadPreview(chosen).stockPhoto, null, 'no credit for a photo not shown');
  // No Unsplash search for a lead whose hero is chosen; without one, a lead with no pick needs one.
  assert.equal(needsStockPhoto({ ...chosen, stockPhoto: undefined }), false);
  assert.equal(needsStockPhoto({ ...lead(), stockPhoto: undefined }), true);
  // Their own scanned photos lose the hero to a chosen one too, and keep the about picture.
  const own = { url: 'https://example.com/own-1.jpg', sourcePage: 'https://example.com/', width: 1200, height: 800, contentType: 'image/jpeg', alt: '' };
  const theirs = lead({ scanAllowedAt: 1, photos: [own], previewPhotos: { hero: { kind: 'link', url: 'https://cdn.example.com/their-van.jpg' } } });
  assert.equal(hero(theirs).portrait, 'https://cdn.example.com/their-van.jpg');
});

test('the about photo and each service\'s photo, section by section; the rest as before', () => {
  const plain = buildLeadPreview(lead());
  const [first, second] = plain.services;
  assert.ok(first && second, 'two services to choose for');
  const chosen = buildLeadPreview(lead({ previewPhotos: {
    about: { kind: 'link', url: 'https://cdn.example.com/about.jpg' },
    [`service:${first.slug}`]: { kind: 'upload', fileId: FILE_ID, url: `/api/leads/${LEAD_ID}/files/${FILE_ID}` },
  } }));
  assert.equal(chosen.content.images.about.feature, 'https://cdn.example.com/about.jpg');
  const item = (m, slug) => m.content.services.items.find((i) => i.slug === slug);
  assert.equal(item(chosen, first.slug).image.url, `/api/leads/${LEAD_ID}/files/${FILE_ID}`);
  assert.equal(item(chosen, first.slug).image.alt, first.name);
  assert.deepEqual(item(chosen, second.slug).image, item(plain, second.slug).image, 'another service keeps its photo');
  assert.equal(chosen.content.images.hero.portrait, plain.content.images.hero.portrait, 'the hero keeps the stock photo');
  // Preview only: the lead itself is not changed by building it.
  const l = lead({ previewPhotos: { about: { kind: 'link', url: 'https://cdn.example.com/about.jpg' } } });
  const before = JSON.stringify(l);
  buildLeadPreview(l);
  assert.equal(JSON.stringify(l), before);
});

// ── The window ───────────────────────────────────────────────────────────────────────────────

const leads = [
  lead(),
  lead({ id: '33333333-3333-4333-8333-333333333333', businessName: 'Rivera Roofing', name: 'Ana', mainTown: 'Kissimmee, FL', trades: [{ kind: 'vertical', id: 'roofing' }], services: ['Roof Repair'] }),
];
const render = (initialId = null) => renderToStaticMarkup(React.createElement(BoardSitePreview, {
  leads, previewSlugs: new Map(), initialId, onPatch: async () => {}, onReplace: () => {}, onClose: () => {},
}));

test('the window lists every lead on the board; none is picked until you pick one', () => {
  const html = render();
  assert.match(html, /role="dialog" aria-modal="true" aria-label="Site preview"/);
  assert.match(html, /role="radiogroup" aria-label="Pick a lead"/);
  assert.equal((html.match(/role="radio"/g) ?? []).length, 2);
  assert.ok(html.includes('Sample Heating &amp; Air') && html.includes('Rivera Roofing'));
  assert.ok(!/aria-checked="true"/.test(html));
  assert.ok(html.includes(BOARD.sitePreviewEmpty));
  assert.ok(!/data-preview-photos/.test(html), 'nothing to show for no lead');
});

test('the picked lead is highlighted and checked, and its scan, reviews and section photos show', () => {
  const html = render(leads[1].id);
  const row = (id) => new RegExp(`<button type="button" role="radio" aria-checked="(true|false)" data-pick-lead="${id}"[^>]*style="([^"]*)"`).exec(html);
  assert.equal(row(leads[1].id)[1], 'true');
  assert.match(row(leads[1].id)[2], /border-color:var\(--accent\);background:var\(--accent-glow\)/);
  assert.equal(row(leads[0].id)[1], 'false');
  assert.match(row(leads[0].id)[2], /border-color:transparent/);
  // The sales tool's Site preview content, then the photos, then Preview site.
  assert.ok(html.indexOf('data-preview-photos') > 0);
  const slots = [...html.matchAll(/data-preview-slot="([^"]+)"/g)].map((m) => m[1]);
  // The two logos sit after the hero, in the Photos step's order (2026-11-21, lead-preview-plan.test.mjs).
  assert.deepEqual(slots.slice(0, 4), ['hero', 'monogram', 'logo', 'about']);
  assert.ok(slots.slice(4).length >= 1 && slots.slice(4).every((s) => s.startsWith('service:')), slots.join(', '));
  assert.ok(html.indexOf('data-preview-photos') < html.lastIndexOf('Preview site'), 'Preview site stays last');
  // Selecting is a radio group: one lead at a time, each a button.
  assert.match(code('components/leads/BoardSitePreview.tsx'), /onClick=\{\(\) => setSelected\(l\.id\)\}/);
});

test('the board no longer opens it, and the sales tool no longer has the tab', () => {
  // Xander, 2026-11-27 (Leads Board v5): no way into a lead's site stays on the board but the Site
  // builds strip; colour and reviews are made in the mockup's Intake and Studio.
  const view = code('components/leads/LeadsView.tsx');
  assert.ok(!/data-open-site-preview|setPreviewOpen|<BoardSitePreview|BOARD\.sitePreview/.test(view));
  assert.match(view, /<div className="flex shrink-0 items-center gap-2">\{newLeadButton\}<\/div>/);
  assert.match(view, /onAskBuild=\{\(id, vertical\) => setAskBuild\(\{ id, vertical \}\)\}/);
  const tool = code('components/leads/SalesTool.tsx');
  assert.ok(!/SitePreviewTab|'preview'/.test(tool));
  assert.deepEqual(TABS.map((t) => t.label), ['Script', 'Objections', 'System', 'Plans']);
});

test('the new words are as listed, with no dashes', () => {
  assert.equal(BOARD.sitePreview, 'Site preview');
  assert.equal(PREVIEW_PHOTO_UI.heading, 'Photos for the preview');
  const all = [BOARD.sitePreview, BOARD.sitePreviewPick, BOARD.sitePreviewEmpty, BOARD.sitePreviewSearch,
    ...Object.values(PREVIEW_PHOTO_UI).flatMap((v) => (typeof v === 'function' ? [v('X')] : typeof v === 'string' ? [v] : Object.values(v)))];
  assert.deepEqual(all.filter((s) => /[–—]/.test(s)), []);
});
