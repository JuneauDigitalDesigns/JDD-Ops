// Photos from a lead's own site are kept only when reliably good (sales tool, 2026-11-14, from the
// operator's brief): real photos, not logos, icons or sprites; at least 1000px on the long side and
// a sensible aspect; served cleanly with the right content type; not tiny or blurry. When fetching
// them is messy, the scan keeps none rather than bad ones. URLs only on the lead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { checkPhoto, photoCandidates, scanImages, plausiblePhotoUrl, largestInSrcset } from '../src/lib/photoCheck.ts';
import { runLeadScan } from '../src/lib/leadScan.ts';
import { photoLike, flatGraphic, blurred, cutOut } from './helpers/synthetic-photos.mjs';

const LOGO = readFileSync(fileURLToPath(new URL('../public/JDD_logo.png', import.meta.url)));
const PHOTO = await photoLike();

test('a real photo of the right size and type passes', async () => {
  const r = await checkPhoto(PHOTO, 'image/jpeg');
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(r.width, 1600);
  assert.equal(r.height, 1067);
  assert.equal(r.contentType, 'image/jpeg');
});

test('a logo or flat graphic is refused as not a photo, even at photo size and opaque', async () => {
  // The console's own logo, flattened onto white and scaled to photo size, so only "is it a photo"
  // can refuse it.
  const bigLogo = await sharp(LOGO).flatten({ background: '#ffffff' }).resize(1400).png().toBuffer();
  assert.deepEqual(await checkPhoto(bigLogo, 'image/png'), { ok: false, reason: 'not-a-photo' });
  // A flat graphic saved large enough to pass the file-size floor.
  const flat = await sharp(await flatGraphic()).png({ compressionLevel: 0 }).toBuffer();
  assert.deepEqual(await checkPhoto(flat, 'image/png'), { ok: false, reason: 'not-a-photo' });
});

test('a cut-out with transparency is refused', async () => {
  const cut = await cutOut(await photoLike(1600, 1067, { format: 'png' }));
  assert.deepEqual(await checkPhoto(cut, 'image/png'), { ok: false, reason: 'transparent' });
  // The logo as shipped has transparency too.
  assert.deepEqual(await checkPhoto(await sharp(LOGO).resize(1400).png().toBuffer(), 'image/png'), { ok: false, reason: 'transparent' });
});

test('too small, too wide, or blurry is refused', async () => {
  const small = await photoLike(900, 600);
  assert.deepEqual(await checkPhoto(small, 'image/jpeg'), { ok: false, reason: 'too-small' });
  const banner = await photoLike(2400, 800);
  assert.deepEqual(await checkPhoto(banner, 'image/jpeg'), { ok: false, reason: 'aspect' });
  assert.deepEqual(await checkPhoto(await blurred(PHOTO), 'image/jpeg'), { ok: false, reason: 'blurry' });
});

test('the content type must be an image type, and the bytes must agree with it', async () => {
  assert.equal((await checkPhoto(PHOTO, 'text/html')).ok, false);
  assert.equal((await checkPhoto(PHOTO, '')).ok, false);
  assert.equal((await checkPhoto(PHOTO, 'image/png')).ok, false, 'a JPEG served as PNG passed');
  assert.equal((await checkPhoto(Buffer.alloc(80_000, 1), 'image/jpeg')).ok, false, 'junk bytes passed');
  assert.equal((await checkPhoto(PHOTO.subarray(0, 30_000), 'image/jpeg')).ok, false, 'a tiny file passed');
});

test('candidate URLs: logos, icons, sprites, SVGs, social buttons and thumbnails never get fetched', () => {
  for (const url of [
    'https://acme.com/wp-content/uploads/logo.png',
    'https://acme.com/img/site-logo-2x.jpg',
    'https://acme.com/assets/icons/phone.png',
    'https://acme.com/sprite.webp',
    'https://acme.com/hero.svg',
    'https://acme.com/spinner.gif',
    'https://acme.com/img/facebook.png',
    'https://acme.com/uploads/truck-150x150.jpg',
    'https://acme.com/uploads/bbb-seal.jpg',
  ]) assert.equal(plausiblePhotoUrl(url), false, url);
  for (const url of [
    'https://acme.com/wp-content/uploads/2024/05/crew-on-roof.jpg',
    'https://acme.com/uploads/truck-2048x1365.jpg',
    'https://cdn.acme.com/photos/IMG_4411.JPG',
  ]) assert.equal(plausiblePhotoUrl(url), true, url);
});

test('candidates come from img, srcset (largest), lazy attributes, og:image and backgrounds', () => {
  const html = `
    <meta property="og:image" content="https://acme.com/og/roof-job.jpg">
    <img src="/img/logo.png" alt="Acme">
    <img src="/img/small.jpg" srcset="/img/job-640.jpg 640w, /img/job-1600.jpg 1600w" alt="New roof in Kissimmee">
    <img data-src="/img/lazy-crew.jpg" src="data:image/gif;base64,R0lGOD" alt="">
    <img src="/img/tiny-badge-photo.jpg" width="80" height="80">
    <div style="background-image: url('/img/hero-house.jpg')"></div>`;
  const urls = photoCandidates(html, 'https://acme.com/').map((c) => c.url);
  assert.deepEqual(urls, [
    'https://acme.com/og/roof-job.jpg',
    'https://acme.com/img/job-1600.jpg',
    'https://acme.com/img/small.jpg',
    'https://acme.com/img/lazy-crew.jpg',
    'https://acme.com/img/hero-house.jpg',
  ]);
  assert.equal(photoCandidates(html, 'https://acme.com/')[1].alt, 'New roof in Kissimmee');
  assert.equal(largestInSrcset('a.jpg 1x, b.jpg 2x'), 'b.jpg');
});

// A fake site: one page naming three good photos, a logo and an icon, served by `fetch`.
function site({ photoStatus = 200, failPhotos = 0 } = {}) {
  const calls = [];
  let failed = 0;
  const files = new Map();
  const fetch = async (url) => {
    calls.push(url);
    const u = new URL(url);
    if (u.pathname === '/robots.txt') return new Response('User-agent: *\nAllow: /\n', { status: 200 });
    if (u.pathname === '/') {
      return new Response(
        `<html><body><h1>Acme Roofing</h1><p>Call (407) 555-2368</p>
         <img src="/p/one.jpg"><img src="/p/two.jpg"><img src="/p/three.jpg">
         <img src="/p/logo.png"><img src="/p/icons/star.png"></body></html>`,
        { status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } },
      );
    }
    if (u.pathname.startsWith('/p/')) {
      if (failed < failPhotos) { failed++; return new Response('nope', { status: 500 }); }
      return new Response(files.get(u.pathname), { status: photoStatus, headers: { 'content-type': 'image/jpeg' } });
    }
    return new Response('not found', { status: 404 });
  };
  return { fetch, calls, files };
}

const LEAD = { id: 'l1', receivedAt: 1, source: 'manual', stage: 'new', name: '', businessName: 'Acme', phone: '', planInterest: null, activity: [], websiteUrl: 'https://acme.com/', scanAllowedAt: 1 };
const noFacts = async () => ({ facts: {}, serviceTowns: [], services: [] });

test('the scan keeps the good photos as URLs, in page order, and never fetches the logo or icon', async () => {
  const s = site();
  s.files.set('/p/one.jpg', await photoLike(1600, 1067, { seed: 1 }));
  s.files.set('/p/two.jpg', await blurred(await photoLike(1600, 1067, { seed: 2 })));
  s.files.set('/p/three.jpg', await photoLike(1200, 1600, { seed: 3 }));
  const { photos, scan, photosRejected } = await runLeadScan(LEAD, { fetch: s.fetch, extract: noFacts, now: () => 5 });
  assert.deepEqual(photos.map((p) => p.url), ['https://acme.com/p/one.jpg', 'https://acme.com/p/three.jpg']);
  // Why fewer came back, by code: the blurry one was downloaded and refused; logo and icon on sight.
  assert.deepEqual(photosRejected.map((r) => [r.url.replace('https://acme.com', ''), r.reason]), [
    ['/p/two.jpg', 'blurry'],
    ['/p/logo.png', 'logo-or-icon'],
    ['/p/icons/star.png', 'logo-or-icon'],
  ]);
  assert.equal(photos[0].sourcePage, 'https://acme.com/');
  assert.equal(scan.photosChecked, 3);
  assert.ok(!s.calls.some((u) => /logo|icons/.test(u)), 'a logo or icon was fetched');
  // URLs only: nothing about the bytes is stored.
  assert.deepEqual(Object.keys(photos[0]).sort(), ['alt', 'contentType', 'height', 'sourcePage', 'url', 'width']);
});

// Found in the UI click-through (2026-11-14): an inline image from the site's CSS was listed as a
// candidate, fetched, and shown as left out because it "wouldn't load". CSS in a style attribute
// quotes its url() with &quot; or &#39;, which decode to a leading quote, so the source no longer
// started with "data:" and resolved as a relative path on the site.
const INLINE_PAGE = `<html><head>
  <style>.a{background:url("data:image/png;base64,iVBORw0KGgo=")}</style>
  </head><body><h1>Acme Roofing</h1>
  <div style="background-image:url(&quot;data:image/svg+xml;charset=utf8,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27%3E%3C/svg%3E&quot;)"></div>
  <div style="background: url(&#39;data:image/png;base64,AAAA&#39;) no-repeat"></div>
  <div style="background-image:url(&quot;/p/hero.jpg&quot;)"></div>
  <img src="DATA:image/gif;base64,R0lGODlhAQABAAAAACw=">
  <img data-src="blob:https://acme.com/1b2c" src="javascript:void(0)">
  <img src="about:blank"><img src="cid:part1"><img srcset="data:image/gif;base64,R0lGOD 1x">
  </body></html>`;

test('inline, data: and non-http(s) image sources are skipped entirely, never listed as left out', () => {
  const { candidates, refused } = scanImages(INLINE_PAGE, 'https://acme.com/');
  // The &quot;-quoted real photo still comes through, at its own path.
  assert.deepEqual(candidates.map((c) => c.url), ['https://acme.com/p/hero.jpg']);
  assert.deepEqual(refused, []);
});

test('the scan never fetches or reports an inline image', async () => {
  const calls = [];
  const hero = await photoLike(1600, 1067, { seed: 7 });
  const fetch = async (url) => {
    calls.push(url);
    const u = new URL(url);
    if (u.pathname === '/robots.txt') return new Response('User-agent: *\nAllow: /\n', { status: 200 });
    if (u.pathname === '/') return new Response(INLINE_PAGE, { status: 200, headers: { 'content-type': 'text/html' } });
    if (u.pathname === '/p/hero.jpg') return new Response(hero, { status: 200, headers: { 'content-type': 'image/jpeg' } });
    return new Response('not found', { status: 404 });
  };
  const { photos, photosRejected, scan } = await runLeadScan(LEAD, { fetch, extract: noFacts });
  assert.deepEqual(photos.map((p) => p.url), ['https://acme.com/p/hero.jpg']);
  assert.deepEqual(photosRejected, []);
  assert.equal(scan.photosChecked, 1);
  assert.ok(!calls.some((u) => /data:|%22|%27|blob|javascript|about|cid/i.test(u)), `fetched: ${calls.join(', ')}`);
});

test('messy retrieval returns no photos rather than the few that came through', async () => {
  const s = site({ failPhotos: 2 });
  for (const n of ['one', 'two', 'three']) s.files.set(`/p/${n}.jpg`, await photoLike(1600, 1067, { seed: n.length }));
  const { photos, photosRejected } = await runLeadScan(LEAD, { fetch: s.fetch, extract: noFacts });
  assert.deepEqual(photos, []);
  assert.deepEqual(photosRejected.filter((r) => r.url.endsWith('.jpg')).map((r) => r.reason).sort(), ['fetch-failed', 'fetch-failed', 'site-unreliable']);
});
