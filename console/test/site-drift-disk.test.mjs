/**
 * An exported client opened on its repo ("disk wins") still notices a site.ts changed since.
 *
 * What shipped (_e2e_test_starter, 2026-12-22): site.ts gained a new canonical, the licence, prices
 * and a fixed number on the contact page. The client had been exported and had no saved draft, so
 * the Build page opened on the repo's content and marked it as agreeing with today's site.ts
 * (`setSiteFp(currentSiteFp)`). No banner showed, the Deploy dialog listed none of the changes, and
 * Deploy would have shipped the old content.
 *
 * Now the disk branch compares the repo with site.ts as the export would write it, ignoring what
 * the export adds itself (localized /img/ photos, filled placeholder photos, servicePages,
 * areaPages, stored service slugs, the provisioned phone in brand and copy) and what the Studio
 * owns (palette, typography). The export also records the site.ts it agreed with, so a later
 * open trusts that instead of guessing from content.
 *
 * The fixture is the real difference measured on _e2e_test_starter's repo and site.ts that day.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyEdits } from '@jdd/ui/merge';
import { presetFor } from '../src/lib/verticals.ts';
import { siteFingerprint, reloadedLayers, hidingLayers } from '../src/lib/siteDrift.ts';
import { siteChangesNotInRepo, diskStart } from '../src/lib/repoSiteDrift.ts';
import { readAgreedSite, writeAgreedSite } from '../src/lib/agreedSite.ts';

const CONSOLE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(CONSOLE, p), 'utf8').replace(/\r\n/g, '\n');
const clone = (x) => JSON.parse(JSON.stringify(x));

const OWNER = '(689) 314-5306';
const TWILIO = '(407) 555-5555';
const PICSUM = 'https://picsum.photos/seed/hvac-hero/1600/900';

/** clients/_e2e_test_starter/site.ts, as the export last saw it. */
const SITE = clone(presetFor('hvac'));
SITE._meta = { ...(SITE._meta ?? {}), selectedPlan: 'starter' };
SITE.brand = { ...SITE.brand, name: 'Northgate Heating & Cooling', phone: OWNER, phoneHref: 'tel:+16893145306', license: null };
SITE.hero = { ...SITE.hero, secondaryCta: `Call ${OWNER}` };
SITE.subpages = { ...(SITE.subpages ?? {}), contact: { ...(SITE.subpages?.contact ?? {}), header: { eyebrow: 'Contact', title: 'Talk to us', sub: `Call ${OWNER} or email service@northgateheating.example.`, cta: { label: `Call ${OWNER}`, href: 'tel:+16893145306' } } } };
SITE.images = { ...SITE.images, hero: { ...(SITE.images?.hero ?? {}), portrait: PICSUM }, about: { ...(SITE.images?.about ?? {}), feature: '' } };
SITE.seo = { ...SITE.seo, canonical: '' };

/** The repo's site.ts: what the export wrote from it, plus the Studio's palette and type. */
const REPO = clone(SITE);
REPO.brand.palette = { ...REPO.brand.palette, accent: '#B44A26', bg: '#F7F5F2' };
REPO.brand.typography = { ...REPO.brand.typography, headingWeight: 800 };
REPO.brand.phone = TWILIO;
REPO.brand.phoneHref = 'tel:+14075555555';
REPO.hero.secondaryCta = `Call ${TWILIO}`;
REPO.subpages.contact.header.sub = `Call ${TWILIO} or email service@northgateheating.example.`;
REPO.subpages.contact.header.cta = { label: `Call ${TWILIO}`, href: 'tel:+14075555555' };
REPO.images.hero.portrait = '/img/2139f2eaccda5cf3';
REPO.images.about.feature = '/img/a9de8b24a3c9012d';
REPO.images.nav = { logoImage: '/img/3a153ad670f00ebc' };
// A service with no photo of its own gets stock, url and alt (`_meta.placeholder_images`).
delete SITE.services.items[5].image;
delete REPO.services.items[5].image;
REPO.services.items[5].image = { url: '/img/8ab66aaa69c01934', alt: 'Air conditioning installation (topical stock)' };
REPO._meta = { ...REPO._meta, local_images: { 'https://images.unsplash.com/photo-1615309662243': '/img/2139f2eaccda5cf3' }, placeholder_images: ['images.hero.portrait', 'images.about.feature', 'services.items.5.image'] };
REPO.servicePages = REPO.services.items.map((s) => s.t.toLowerCase().replace(/[^a-z0-9]+/g, '-'));
REPO.services = { ...REPO.services, items: REPO.services.items.map((s, i) => ({ ...s, slug: REPO.servicePages[i] })) };
REPO.areaPages = [{ town: 'Winter Park', slug: 'winter-park', spokes: [] }];

/** Today's site.ts: the four changes made outside the Studio on 2026-12-22. */
const TODAY = clone(SITE);
TODAY.seo.canonical = 'https://northgateheatingandcooling.vercel.app';
TODAY.brand.license = 'CAC-TEST-0102';
TODAY.services.items[0] = { ...TODAY.services.items[0], priceFrom: '$89' };
TODAY.subpages.contact.header.sub = `Call ${OWNER} or email service@northgateheating.example. We answer every day.`;

test('the repo agrees with the site.ts it was exported from, whatever the export added', () => {
  assert.deepEqual(siteChangesNotInRepo(REPO, SITE), []);
});

test('the _e2e_test_starter changes show: canonical, licence, prices and the contact page', () => {
  const paths = siteChangesNotInRepo(REPO, TODAY);
  for (const p of ['seo.canonical', 'brand.license', 'services.items', 'subpages.contact.header.sub']) {
    assert.ok(paths.includes(p), `${p} in ${paths.join(', ')}`);
  }
  for (const p of paths) assert.doesNotMatch(p, /^(brand\.(palette|typography|phone)|servicePages|areaPages|images)/, `${p} is the export's or the Studio's`);
});

test('a photo site.ts changed to one the export never localized is a change', () => {
  const swapped = clone(SITE);
  swapped.images.hero.portrait = 'https://example.com/new-truck.jpg';
  assert.deepEqual(siteChangesNotInRepo(REPO, swapped), ['images.hero.portrait']);
});

test('the disk branch: no record, site.ts moved on, so it lags, with the Studio’s palette and type held as edits', () => {
  const start = diskStart({ exportedContent: REPO, seed: TODAY, agreedFingerprint: null });
  assert.ok(start.lags.length > 0, 'the banner shows');
  assert.deepEqual(Object.keys(start.edits).sort(), ['brand.palette', 'brand.typography']);
  assert.deepEqual(applyEdits(REPO, start.edits), REPO, 'opening shows exactly the repo');

  // "Use the updated site file", keeping everything: site.ts underneath, the Studio's look on top.
  const layers = hidingLayers({ imported: REPO, seed: TODAY, edits: start.edits, generated: null });
  assert.ok(layers.every((l) => l.suggested === 'keep'), 'the palette and type are suggested kept');
  const next = reloadedLayers({ seed: TODAY, edits: start.edits, generated: null, drop: [] });
  const shown = applyEdits(next.imported, next.edits);
  assert.equal(shown.seo.canonical, 'https://northgateheatingandcooling.vercel.app');
  assert.equal(shown.brand.license, 'CAC-TEST-0102');
  assert.equal(shown.brand.palette.accent, '#B44A26', 'disk wins for the palette');
  assert.equal(shown.brand.typography.headingWeight, 800, 'and for the type');
  assert.equal(next.siteFingerprint, siteFingerprint(TODAY));
});

test('the disk branch: unchanged site.ts, or one the export recorded agreeing with, opens without a banner', () => {
  assert.deepEqual(diskStart({ exportedContent: REPO, seed: SITE, agreedFingerprint: null }), { lags: [], edits: {} });
  // Copy the Studio wrote (a generated hero) differs from site.ts, but the export agreed with this site.ts.
  const generated = clone(REPO);
  generated.hero.headline = 'Comfort, back on today.';
  assert.ok(siteChangesNotInRepo(generated, SITE).length > 0, 'content alone cannot tell');
  assert.deepEqual(diskStart({ exportedContent: generated, seed: SITE, agreedFingerprint: siteFingerprint(SITE) }), { lags: [], edits: {} });
  // A record from an older site.ts doesn't excuse today's.
  assert.ok(diskStart({ exportedContent: generated, seed: TODAY, agreedFingerprint: siteFingerprint(SITE) }).lags.length > 0);
  // No repo content to compare (onboard.js wrote the repo's site.ts): the Studio opens on site.ts itself.
  assert.deepEqual(diskStart({ exportedContent: null, seed: TODAY, agreedFingerprint: null }), { lags: [], edits: {} });
});

test('the agreed record: written beside the manifest, read back, and cleared', () => {
  const dir = mkdtempSync(resolve(tmpdir(), 'agreed-site-'));
  try {
    assert.equal(readAgreedSite(dir), null);
    writeAgreedSite(dir, siteFingerprint(SITE));
    assert.equal(readAgreedSite(dir), siteFingerprint(SITE));
    writeAgreedSite(dir, null);
    assert.equal(readAgreedSite(dir), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the wiring: the disk branch asks diskStart, the build page reads the record, the export writes it', () => {
  const w = read('src/app/c/[slug]/build/BuildWizard.tsx');
  const disk = w.slice(w.indexOf("if (start.from === 'disk')"), w.indexOf('} else {', w.indexOf("if (start.from === 'disk')")));
  assert.match(disk, /diskStart\(\{ exportedContent: exportedContent \?\? null, seed, agreedFingerprint: agreedSiteFp \?\? null \}\)/);
  assert.match(disk, /edits: disk\.edits,/);
  assert.match(disk, /setSiteFp\(disk\.lags\.length \? null : currentSiteFp\);/);
  assert.match(disk, /setDriftOnRepo\(disk\.lags\.length > 0\);/);
  assert.doesNotMatch(disk, /^\s*setSiteFp\(currentSiteFp\);/m, 'no longer agrees unconditionally');

  const page = read('src/app/c/[slug]/build/page.tsx');
  assert.match(page, /readAgreedSite\(repoDir\)/);
  assert.match(page, /agreedSiteFp=\{agreedSiteFp\}/);

  const route = read('src/app/api/build/export/route.ts');
  const writes = [...route.matchAll(/writeAgreedSite\(repoDirFor\(repoRoot, slug\), ([^)]*)\)/g)].map((m) => m[1]);
  assert.deepEqual(writes, ['agreedFp', 'null', 'null'], 'the edited content records it; a preset or the seed clears it');
  assert.ok(route.indexOf('agreedFp = ') < route.indexOf('writeAgreedSite('), 'from the site.ts the drift check read');
});
