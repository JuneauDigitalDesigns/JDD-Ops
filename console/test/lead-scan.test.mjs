// The lead's website scan is permitted, polite and never invents (sales tool, 2026-11-14, the
// operator's brief): it refuses unless the operator's "owner allowed the scan" tick is recorded on
// the lead, it respects robots.txt, every fact keeps the page it came from, it never collects
// reviews, and it makes one model call per scan.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  runLeadScan, scanRefusal, validateExtraction, pageText, isPublicHost, ScanError,
  EXTRACTION_SCHEMA, EXTRACTION_SYSTEM,
} from '../src/lib/leadScan.ts';
import { parseRobots, isAllowed } from '../src/lib/robots.ts';
import { parseSalesFields } from '../src/lib/leadSalesInput.ts';

const read = (rel) => readFileSync(fileURLToPath(new URL(`../src/${rel}`, import.meta.url)), 'utf8');

const BASE = { id: 'l1', receivedAt: 1, source: 'manual', stage: 'new', name: '', businessName: 'Acme', phone: '', planInterest: null, activity: [] };

const HOME = `<html><head><title>Acme Roofing | Kissimmee FL</title>
<script type="application/ld+json">{"@type":"RoofingContractor","telephone":"(407) 555-2368"}</script></head>
<body><h1>Acme Roofing</h1><p>Roof repair and replacement since 1998.</p>
<p>Serving Kissimmee, St. Cloud and Celebration</p>
<a href="tel:+14075552368">Call</a> <a href="/about">About</a> <a href="/services">Services</a> <a href="/private/x">x</a>
<blockquote>Best roofers ever! - Jane D.</blockquote></body></html>`;
const ABOUT = '<html><body><h2>About us</h2><p>Acme Roofing, 12 Main St, Kissimmee, FL 34741</p><p>License CCC1330000</p><p>Mon-Fri 7am-6pm</p></body></html>';
const SERVICES = '<html><body><ul><li>Roof Repair</li><li>Roof Replacement</li><li>Gutters</li></ul></body></html>';

function fakeSite({ robots = 'User-agent: *\nDisallow: /private\n', robotsStatus = 200 } = {}) {
  const calls = [];
  const pages = { '/': HOME, '/about': ABOUT, '/services': SERVICES, '/private/x': '<p>secret</p>' };
  const fetch = async (url) => {
    calls.push(url);
    const u = new URL(url);
    if (u.pathname === '/robots.txt') return new Response(robots, { status: robotsStatus });
    if (pages[u.pathname]) return new Response(pages[u.pathname], { status: 200, headers: { 'content-type': 'text/html' } });
    return new Response('', { status: 404 });
  };
  return { fetch, calls };
}

test('refused without the owner-allowed tick: nothing is fetched and no model is called', async () => {
  const lead = { ...BASE, websiteUrl: 'https://acme.com/' };
  assert.equal(scanRefusal(lead), 'NO_PERMISSION');
  const s = fakeSite();
  let extracted = 0;
  await assert.rejects(
    runLeadScan(lead, { fetch: s.fetch, extract: async () => { extracted++; return {}; } }),
    (e) => e instanceof ScanError && e.code === 'NO_PERMISSION',
  );
  assert.equal(s.calls.length, 0);
  assert.equal(extracted, 0);
  // A tick cleared again refuses too.
  assert.equal(scanRefusal({ ...lead, scanAllowedAt: undefined }), 'NO_PERMISSION');
  assert.equal(scanRefusal({ ...BASE, scanAllowedAt: 5 }), 'NO_WEBSITE');
  assert.equal(scanRefusal({ ...lead, scanAllowedAt: 5 }), null);
});

test('the scan route checks the tick before it reads the API key or fetches anything', () => {
  const src = read('app/api/leads/scan/route.ts');
  const refusal = src.indexOf('scanRefusal(lead)');
  assert.ok(refusal > 0, 'the route does not check scanRefusal');
  assert.ok(refusal < src.indexOf('getAnthropicKey()'), 'the key is read before the tick is checked');
  assert.ok(refusal < src.indexOf('runLeadScan('), 'the scan runs before the tick is checked');
});

test('the tick is recorded on the lead as the time it was given, and can be withdrawn', () => {
  const on = parseSalesFields({ scanAllowed: true }, BASE, 1234);
  assert.equal(on.ok, true);
  assert.equal(on.patch.scanAllowedAt, 1234);
  assert.equal(on.activity.length, 1);
  const off = parseSalesFields({ scanAllowed: false }, { ...BASE, scanAllowedAt: 1234 });
  assert.equal(off.patch.scanAllowedAt, null);
  assert.equal(parseSalesFields({ scanAllowed: 'yes' }, BASE).ok, false);
});

test('PATCH takes typed services and dismissal keys as whole lists, and refuses anything else', () => {
  const ok = parseSalesFields({ services: [' AC Repair ', 'ac repair', 'Duct Cleaning'], scanDismissed: ['fact:license', 'town:Davenport'] }, BASE);
  assert.deepEqual(ok.patch.services, ['AC Repair', 'Duct Cleaning']);
  assert.deepEqual(ok.patch.scanDismissed, ['fact:license', 'town:Davenport']);
  assert.equal(parseSalesFields({ scanDismissed: ['license'] }, BASE).ok, false);
  assert.equal(parseSalesFields({ services: [''] }, BASE).ok, false);
  // A review with no rating is 0 stars (or absent, stored as 0); 6 is refused.
  const review = { id: 'r', q: 'Q', a: 'A', source: 'client', verbatim: true };
  assert.equal(parseSalesFields({ reviews: [{ ...review, stars: 0 }] }, BASE).patch.reviews[0].stars, 0);
  assert.equal(parseSalesFields({ reviews: [review] }, BASE).patch.reviews[0].stars, 0);
  assert.equal(parseSalesFields({ reviews: [{ ...review, stars: 6 }] }, BASE).ok, false);
  // Photos: removal only, never an addition.
  const lead = { ...BASE, photos: [{ url: 'https://a.com/1.jpg' }, { url: 'https://a.com/2.jpg' }] };
  assert.deepEqual(parseSalesFields({ photos: ['https://a.com/2.jpg', 'https://evil.com/x.jpg'] }, lead).patch.photos, [{ url: 'https://a.com/2.jpg' }]);
});

test('robots.txt: the most specific group, the longest rule, Allow on a tie, * and $', () => {
  const r = parseRobots(`
User-agent: *
Disallow: /private
Allow: /private/ok
Disallow: /*.pdf$

User-agent: site-scan
Disallow: /nope

User-agent: otherbot
Disallow: /`);
  assert.equal(isAllowed(r, 'site-scan', 'https://a.com/nope/x'), false);
  assert.equal(isAllowed(r, 'site-scan', 'https://a.com/private'), true, 'our own group replaces *');
  assert.equal(isAllowed(r, 'somebot', 'https://a.com/private/x'), false);
  assert.equal(isAllowed(r, 'somebot', 'https://a.com/private/ok/1'), true);
  assert.equal(isAllowed(r, 'somebot', 'https://a.com/file.pdf'), false);
  assert.equal(isAllowed(r, 'somebot', 'https://a.com/file.pdf?x=1'), true);
  assert.equal(isAllowed(parseRobots('User-agent: *\nDisallow:\n'), 'x', 'https://a.com/'), true);
});

test('a site whose robots.txt disallows everything is not read', async () => {
  const s = fakeSite({ robots: 'User-agent: *\nDisallow: /\n' });
  await assert.rejects(
    runLeadScan({ ...BASE, websiteUrl: 'acme.com', scanAllowedAt: 1 }, { fetch: s.fetch, extract: async () => ({}) }),
    (e) => e instanceof ScanError && e.code === 'ROBOTS',
  );
  assert.deepEqual(s.calls, ['https://acme.com/robots.txt']);
});

test('robots.txt that cannot be fetched (5xx) means nothing is read; a 404 means all is allowed', async () => {
  const down = fakeSite({ robotsStatus: 503 });
  await assert.rejects(runLeadScan({ ...BASE, websiteUrl: 'acme.com', scanAllowedAt: 1 }, { fetch: down.fetch, extract: async () => ({}) }));
  assert.deepEqual(down.calls, ['https://acme.com/robots.txt']);
  const none = fakeSite({ robotsStatus: 404 });
  const out = await runLeadScan({ ...BASE, websiteUrl: 'acme.com', scanAllowedAt: 1 }, { fetch: none.fetch, extract: async () => ({}) });
  assert.ok(out.scan.pages.includes('https://acme.com/'));
});

test('one permitted scan: robots-disallowed pages skipped, one extraction call, every fact keeps its page', async () => {
  const s = fakeSite();
  const inputs = [];
  const extract = async (input) => {
    inputs.push(input);
    return {
      facts: {
        name: { value: 'Acme Roofing', sourceUrl: 'https://acme.com/' },
        phone: { value: '(407) 555-2368', sourceUrl: 'https://acme.com/' },
        address: { value: '12 Main St, Kissimmee, FL 34741', sourceUrl: 'https://acme.com/about' },
        license: { value: 'CCC1330000', sourceUrl: 'https://acme.com/about' },
        hours: { value: 'Mon-Fri 7am-6pm', sourceUrl: 'https://acme.com/about' },
        established: { value: 'since 1998', sourceUrl: 'https://acme.com/' },
        // Invented: on no page.
        email: { value: 'office@acme.com', sourceUrl: 'https://acme.com/' },
        // Real, but credited to a page it is not on.
        tagline: { value: 'Roof Repair', sourceUrl: 'https://acme.com/about' },
        mainTown: { value: 'Kissimmee', sourceUrl: 'https://acme.com/about' },
      },
      serviceTowns: [
        { value: 'St. Cloud', sourceUrl: 'https://acme.com/' },
        { value: 'Celebration', sourceUrl: 'https://acme.com/' },
        { value: 'Orlando', sourceUrl: 'https://acme.com/' },
      ],
      services: [
        { value: 'Roof Repair', sourceUrl: 'https://acme.com/services' },
        { value: 'Gutters', sourceUrl: 'https://elsewhere.com/' },
      ],
    };
  };
  const { scan } = await runLeadScan({ ...BASE, websiteUrl: 'acme.com', scanAllowedAt: 1 }, { fetch: s.fetch, extract, now: () => 99 });
  assert.equal(inputs.length, 1, 'more than one model call');
  assert.ok(!s.calls.includes('https://acme.com/private/x'), 'a robots-disallowed page was fetched');
  assert.deepEqual(scan.pages, ['https://acme.com/', 'https://acme.com/about', 'https://acme.com/services']);
  assert.deepEqual(Object.keys(scan.facts).sort(), ['address', 'established', 'hours', 'license', 'mainTown', 'name', 'phone']);
  assert.equal(scan.facts.address.sourceUrl, 'https://acme.com/about');
  assert.deepEqual(scan.serviceTowns.map((t) => t.value), ['St. Cloud', 'Celebration']);
  assert.deepEqual(scan.services, [{ value: 'Roof Repair', sourceUrl: 'https://acme.com/services' }]);
  assert.equal(scan.at, 99);
  // The model saw each page under its own URL.
  assert.match(inputs[0], /PAGE: https:\/\/acme\.com\/about\n/);
});

test('reviews are never scanned: not asked for, not in the schema, not stored', () => {
  assert.ok(!/review|testimonial/i.test(JSON.stringify(EXTRACTION_SCHEMA)), 'the schema asks for reviews');
  assert.match(EXTRACTION_SYSTEM, /Never return reviews or testimonials/);
  const out = validateExtraction({ facts: {}, serviceTowns: [], services: [], reviews: [{ q: 'Best roofers ever!' }] }, [{ url: 'https://a.com/', html: '', text: 'Best roofers ever!' }]);
  assert.deepEqual(Object.keys(out).sort(), ['facts', 'serviceTowns', 'services']);
});

test('phone facts match by digits within one line, never across two numbers', () => {
  const pages = [{ url: 'https://a.com/', html: '', text: 'Call 407-555\nFax 2368' }];
  assert.deepEqual(validateExtraction({ facts: { phone: { value: '407-555-2368', sourceUrl: 'https://a.com/' } } }, pages).facts, {});
  assert.ok(pageText(HOME).includes('Phone link: +14075552368'));
});

test('private and local hosts are never scanned', async () => {
  for (const h of ['localhost', '127.0.0.1', '10.0.0.4', '192.168.1.2', '169.254.169.254', 'printer.local', '[::1]']) {
    assert.equal(isPublicHost(h), false, h);
  }
  assert.equal(isPublicHost('acme-roofing.com'), true);
  const s = fakeSite();
  await assert.rejects(
    runLeadScan({ ...BASE, websiteUrl: 'http://127.0.0.1:3040/', scanAllowedAt: 1 }, { fetch: s.fetch, extract: async () => ({}) }),
    (e) => e.code === 'BAD_URL',
  );
  assert.equal(s.calls.length, 0);
});
