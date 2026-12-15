// Site builds and Promote (Xander, 2026-11-26/27; mockups "Leads Board v5" and "Site Build and
// Promote", both approved). A trade mockup is a reusable client folder: filled from a lead card,
// built and deployed for a live link, closed, then promoted to a real client and put back to its
// saved default for the next lead.
//
// The danger is one lead's details showing up on another lead's site, or a promoted client opening
// on a drift banner that wipes its draft. These run the real store on a temp ops root, with fetch
// replaced by a thrower: nothing here may touch a vendor.
import { test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { presetFor } from '../src/lib/verticals.ts';
import {
  startSiteBuild, saveMockupDefault, restoreDefaultFiles, promoteFiles, readSiteFile, mockupPaths, MockupError,
} from '../src/lib/mockupStore.ts';
import { previewOf } from '../src/lib/mockups.ts';
import { draftLagsSite, siteFingerprint } from '../src/lib/siteDrift.ts';
import { sourceOf } from '../src/lib/intake-sources.ts';
import { appendBatch, savePick, readStore } from '../src/lib/palette-gen/store.ts';

const realFetch = globalThis.fetch;
let root;

const MOCKUP = '_mockup_roofing';

function mockupSite() {
  const p = presetFor('roofing');
  return {
    ...p,
    brand: { ...p.brand, name: 'Your Roofing Co.', short: 'Your Roofing Co.', phone: '(555) 010-0000', email: 'hello@example.com', address: '1 Sample St' },
    images: { ...p.images, hero: { ...(p.images?.hero ?? {}), portrait: '/img/aaaa1111bbbb2222', slides: [{ url: '/img/aaaa1111bbbb2222', alt: 'Sample roof' }] } },
    _meta: { ...p._meta, selectedPlan: 'website', mockup: { vertical: 'roofing' } },
  };
}

function writeMockup() {
  const dir = join(root, 'clients', MOCKUP);
  mkdirSync(join(dir, 'repo', 'public', 'img'), { recursive: true });
  writeFileSync(join(dir, 'site.ts'), `// TEMPORARY MOCKUP FIXTURE\nexport const CONTENT = ${JSON.stringify(mockupSite(), null, 2)};\n`);
  writeFileSync(join(dir, '.env.local'), 'VERCEL_PROJECT_NAME=_mockup_roofing\nLEAD_INGEST_TOKEN=secret-token\n');
  for (const w of [1024, 2048]) writeFileSync(join(dir, 'repo', 'public', 'img', `aaaa1111bbbb2222-${w}.webp`), `webp-${w}`);
}

const lead = (id, businessName, phone) => ({
  id, receivedAt: 1, source: 'manual', stage: 'contacted', name: 'Owner', businessName, phone,
  email: `${id}@example.org`, planInterest: 'starter', activity: [], mainTown: 'Clearwater',
  trades: [{ kind: 'vertical', id: 'roofing' }], colorPreset: 'evergreen',
  reviews: [{ id: 'r1', q: `${businessName} fixed our roof.`, a: 'Pat', stars: 5, source: 'google', verbatim: true }],
});
const A = lead('lead_a', 'Bayside Roofing Co', '(727) 555-0142');
const B = lead('lead_b', 'Oakline Roofing', '(352) 555-0199');

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'jdd-site-builds-'));
  writeMockup();
  globalThis.fetch = () => { throw new Error('No network in a site build'); };
});
afterEach(() => {
  globalThis.fetch = realFetch;
  rmSync(root, { recursive: true, force: true });
});

const folderText = (slug) => {
  const dir = join(root, 'clients', slug);
  return readdirSync(dir).filter((f) => f.endsWith('.ts') || f.endsWith('.json')).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n');
};

test('a lead fills the mockup: its facts replace the samples and Intake tags them as the lead\'s', async () => {
  const r = await startSiteBuild({ repoRoot: root, slug: MOCKUP, lead: A, session: 's-a' });
  assert.equal(r.kind, 'started');
  const { site } = await readSiteFile(mockupPaths(root, MOCKUP).siteFile);
  assert.equal(site.brand.name, 'Bayside Roofing Co');
  assert.equal(site.brand.phone.replace(/\D/g, ''), '7275550142');
  assert.equal(sourceOf({ effective: site, imported: site, edits: {}, preset: presetFor('roofing') }, 'brand.name'), 'lead');
  assert.deepEqual(previewOf(site), { leadId: 'lead_a', business: 'Bayside Roofing Co', session: 's-a', startedAt: previewOf(site).startedAt });
  // Colour and reviews are made in Intake and the Studio, never carried (2026-11-27).
  assert.deepEqual(site.brand.palette, mockupSite().brand.palette);
  assert.ok(!JSON.stringify(site.testimonials ?? {}).includes('fixed our roof'));
  // The mockup's own plan stays: its live link runs on the mockup's website env.
  assert.equal(site._meta.selectedPlan, 'website');
});

test('a mockup holding one lead refuses another; the same lead reopens as it is', async () => {
  await startSiteBuild({ repoRoot: root, slug: MOCKUP, lead: A, session: 's-a' });
  const held = await startSiteBuild({ repoRoot: root, slug: MOCKUP, lead: B, session: 's-b' });
  assert.equal(held.kind, 'held');
  assert.equal(held.holder.business, 'Bayside Roofing Co');
  const again = await startSiteBuild({ repoRoot: root, slug: MOCKUP, lead: A, session: 's-other' });
  assert.equal(again.kind, 'reopened');
  assert.equal(again.preview.session, 's-a', 'reopening keeps the session, so the open tab stays valid');
});

test('after a clear, nothing of the first lead is left in the folder the second lead fills', async () => {
  await startSiteBuild({ repoRoot: root, slug: MOCKUP, lead: A, session: 's-a' });
  writeFileSync(mockupPaths(root, MOCKUP).draftFile, JSON.stringify({ previewSession: 's-a', edits: { 'brand.tagline': 'Bayside tagline' }, generated: { hero: { h1: 'Bayside roofs' } } }));
  restoreDefaultFiles(root, MOCKUP);
  await startSiteBuild({ repoRoot: root, slug: MOCKUP, lead: B, session: 's-b' });
  const text = folderText(MOCKUP);
  for (const leftover of ['Bayside', '7275550142', '(727) 555-0142', 'lead_a', 's-a']) {
    assert.ok(!text.includes(leftover), `"${leftover}" survived into Oakline's build`);
  }
  assert.ok(!existsSync(mockupPaths(root, MOCKUP).draftFile), 'the first lead\'s draft is gone');
});

test('the default is saved at rest and put back byte for byte; never saved while a lead is held', async () => {
  const before = readFileSync(mockupPaths(root, MOCKUP).siteFile, 'utf8');
  await startSiteBuild({ repoRoot: root, slug: MOCKUP, lead: A, session: 's-a' });
  await assert.rejects(() => saveMockupDefault(root, MOCKUP, null), (e) => e instanceof MockupError && e.code === 'held');
  restoreDefaultFiles(root, MOCKUP);
  assert.equal(readFileSync(mockupPaths(root, MOCKUP).siteFile, 'utf8'), before);
});

const promoteInput = (over = {}) => ({
  leadId: 'lead_a', mockup: MOCKUP, orderId: 'ord_1', plan: 'starter', receptionistMode: 'forwarded',
  details: { name: 'Bayside Roofing Co LLC', address: '412 Gulf Blvd, Clearwater, FL 33767', phone: '(727) 555-9999', email: 'dana@personal.example' },
  unpaid: false, now: new Date('2026-11-27T12:00:00Z'), ...over,
});

test('Promote creates the client from the mockup, with the order\'s plan and details and nothing of the mockup\'s', async () => {
  await startSiteBuild({ repoRoot: root, slug: MOCKUP, lead: A, session: 's-a' });
  writeFileSync(mockupPaths(root, MOCKUP).draftFile, JSON.stringify({ previewSession: 's-a', savedAt: 5, edits: { 'brand.name': 'Bayside Roofing' }, siteComposition: { pages: [] } }));
  const stageDir = join(root, 'uploads');
  const out = await promoteFiles({ repoRoot: root, mockupSlug: MOCKUP, newSlug: 'bayside-roofing-co', promote: promoteInput(), session: 's-a', stageDir });

  const to = mockupPaths(root, 'bayside-roofing-co');
  assert.ok(!existsSync(join(to.dir, '.env.local')), 'the mockup\'s secrets never travel');
  assert.ok(!existsSync(to.repoDir), 'nor its repo');
  const read = await readSiteFile(to.siteFile);
  assert.ok(read.isIntake);
  assert.equal(read.parsed.plan, 'starter');
  assert.equal(read.parsed.receptionistMode, 'forwarded');
  const site = read.site;
  assert.equal(site._meta.mockup, undefined);
  assert.equal(site._meta.preview, undefined);
  assert.deepEqual(site._meta.promotedFrom, { leadId: 'lead_a', mockup: MOCKUP, orderId: 'ord_1', at: '2026-11-27T12:00:00.000Z' });
  assert.equal(site._meta.awaitingPayment, undefined);
  assert.equal(site._meta.selectedPlan, 'starter');
  // The order's business name and address win; its contact mobile doesn't replace the business line.
  assert.equal(site.brand.name, 'Bayside Roofing Co LLC');
  assert.equal(site.brand.address, '412 Gulf Blvd, Clearwater, FL 33767');
  assert.equal(site.brand.phone.replace(/\D/g, ''), '7275550142');
  assert.ok(out.changed.includes('brand.name') && !out.changed.includes('brand.phone'));

  // The draft opens with no drift banner (the bug class of #195/#196): its fingerprint is the new site.ts's.
  const draft = JSON.parse(readFileSync(to.draftFile, 'utf8'));
  assert.equal(draftLagsSite(draft, site), false);
  assert.equal(draft.siteFingerprint, siteFingerprint(site));
  assert.equal(draft.previewSession, undefined);
  assert.equal(draft.edits['brand.name'], 'Bayside Roofing Co LLC', 'an edit of a path the order replaced takes the order\'s value');

  // The mockup's localized photo is restaged, from its largest file, so the client's first export has it.
  assert.equal(site.images.hero.portrait, 'upload://promoted-aaaa1111bbbb2222.webp');
  assert.equal(readFileSync(join(stageDir, 'promoted-aaaa1111bbbb2222.webp'), 'utf8'), 'webp-2048');
  assert.deepEqual(out.missingImages, []);
});

test('Promote carries this lead\'s palette history and pick to the new client (2026-12-15)', async () => {
  await startSiteBuild({ repoRoot: root, slug: MOCKUP, lead: A, session: 's-a' });
  const p = presetFor('roofing').brand.palette;
  const from = mockupPaths(root, MOCKUP).dir;
  appendBatch(from, 's-a', { templateId: 'roofing', note: '', options: [{ name: 'Bayside Copper', why: '', palette: p, fixes: [], pairs: [], sources: {} }] });
  savePick(from, 's-a', { name: 'Bayside Copper', source: p, templateId: 'roofing', at: '2026-11-27T12:00:00.000Z' });
  await promoteFiles({ repoRoot: root, mockupSlug: MOCKUP, newSlug: 'bayside-roofing-co', promote: promoteInput(), session: 's-a', stageDir: join(root, 'uploads') });
  const s = readStore(mockupPaths(root, 'bayside-roofing-co').dir, null);
  assert.equal(s.pick?.name, 'Bayside Copper', 'the palette picked in the build keeps its name on the client');
  assert.equal(s.batches.length, 1);
  assert.equal(s.session, null);
});

test('Promote unpaid flags the client Awaiting payment', async () => {
  await startSiteBuild({ repoRoot: root, slug: MOCKUP, lead: A, session: 's-a' });
  await promoteFiles({ repoRoot: root, mockupSlug: MOCKUP, newSlug: 'bayside-roofing-co', promote: promoteInput({ unpaid: true }), session: 's-a', stageDir: join(root, 'uploads') });
  const { site } = await readSiteFile(mockupPaths(root, 'bayside-roofing-co').siteFile);
  assert.deepEqual(site._meta.awaitingPayment, { orderId: 'ord_1', since: '2026-11-27T12:00:00.000Z', mockup: MOCKUP });
});

test('Promote refuses a tab from an earlier start, and an existing folder', async () => {
  await startSiteBuild({ repoRoot: root, slug: MOCKUP, lead: A, session: 's-a' });
  await assert.rejects(
    () => promoteFiles({ repoRoot: root, mockupSlug: MOCKUP, newSlug: 'bayside-roofing-co', promote: promoteInput(), session: 's-old', stageDir: join(root, 'uploads') }),
    (e) => e.code === 'stale',
  );
  mkdirSync(join(root, 'clients', 'taken'), { recursive: true });
  writeFileSync(join(root, 'clients', 'taken', 'site.ts'), 'export const INTAKE = {};\n');
  await assert.rejects(
    () => promoteFiles({ repoRoot: root, mockupSlug: MOCKUP, newSlug: 'taken', promote: promoteInput(), session: 's-a', stageDir: join(root, 'uploads') }),
    (e) => e.code === 'exists',
  );
});
