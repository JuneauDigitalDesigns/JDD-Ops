// The preview's service-in-town pages (Xander, 2026-11-18, option b): every preview town gets a
// page for each of its services, rendered as the template's real spoke page (areas/<town>/<service>,
// pageType 'spoke'), to show prospects where their site can grow. On a real site these pages come
// only from Search Growth, so on them alone a small note says so. Preview only: nothing reaches an
// export, the close carryover or the lead's record.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildLeadPreview } from '../src/lib/lead-preview.ts';
import { leadSitePatch } from '../src/lib/leadFacts.ts';
import { townServices } from '../src/lib/townLinks.ts';
import { PREVIEW } from '../src/lib/lead-sales-ui-copy.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (rel) => readFileSync(join(SRC, rel), 'utf8');

const LEAD = {
  id: 'l1', receivedAt: 1, source: 'manual', stage: 'new', name: 'Sam', businessName: 'Sample Heating & Air',
  phone: '(407) 555-0100', planInterest: null, activity: [],
  trades: [{ kind: 'vertical', id: 'hvac' }],
  mainTown: 'Kissimmee, FL', serviceTowns: ['St. Cloud, FL', 'Celebration, FL'],
  services: ['AC Repair', 'Furnace Repair'],
};

test('every preview town gets a page for each of its services', () => {
  const m = buildLeadPreview(LEAD);
  const slugs = m.services.map((s) => s.slug);
  assert.ok(m.content.areaPages.length >= 2);
  for (const a of m.content.areaPages) {
    assert.deepEqual(a.spokes, slugs, a.slug);
    // Each spoke's intro is the town's own approved S68 line.
    assert.ok(m.content.areaCopy[a.slug].intro);
    for (const s of slugs) assert.equal(m.content.areaCopy[a.slug].spokes[s].intro, m.content.areaCopy[a.slug].intro);
  }
});

test('"Our services in {town}" links to that service\'s page for that town', () => {
  const m = buildLeadPreview(LEAD);
  const area = m.content.areaPages.find((a) => a.slug === 'st-cloud');
  const links = townServices(m.content, area).map((s) => s.href);
  assert.deepEqual(links, m.services.map((s) => `/areas/st-cloud/${s.slug}`));
});

test('the preview renders the template\'s real spoke page at areas/<town>/<service>', () => {
  const preview = read('components/leads/preview/LeadSitePreview.tsx');
  // The route: /areas/<town>/<service> is a spoke, not the town page.
  assert.match(preview, /if \(parts\[1\] && parts\[2\]\) return \{ kind: 'spoke', town: parts\[1\], service: parts\[2\] \};/);
  // The page: the export's own shape (vertical-templates syncAreaPages), with the template's spoke sections.
  assert.match(preview, /route: `areas\/\$\{t\.slug\}\/\$\{s\.slug\}`, pageType: 'spoke'.*templateId: `\$\{vertical\}:spoke`.*sections: vt\.spokeSections\(\)/);
  assert.match(read('app/c/[slug]/build/vertical-templates.tsx'), /route: `areas\/\$\{townSlug\}\/\$\{service\}`, pageType: 'spoke'/);
});

test('the note shows on spoke pages only, below the close button and the site\'s top bar', () => {
  const preview = read('components/leads/preview/LeadSitePreview.tsx');
  assert.match(preview, /\{route\.kind === 'spoke' && page\?\.pageType === 'spoke' && \(\s*<aside/);
  assert.match(preview, /top: Math\.max\(closeTop \+ 44 \+ 10, headerBottom \+ 10\)/);
  assert.match(preview, /className="fixed z-\[121\]/);
  assert.match(preview, /\{PREVIEW\.spokeNote\}/);
});

test('the note says the real rule, in words consistent with the approved Search Growth copy', () => {
  assert.equal(
    PREVIEW.spokeNote,
    'Pages like this come with Search Growth: once Google has had the site for about 3 months, we propose one when people keep searching for a service in that town.',
  );
  // W151 "usually about 3 months"; W147 "When people keep searching for a service in a town ... we propose one".
  assert.match(PREVIEW.spokeNote, /about 3 months/);
  assert.match(PREVIEW.spokeNote, /we propose one when people keep searching for a service in that town/);
  assert.ok(!/guarantee|rank|every|always/i.test(PREVIEW.spokeNote));
  assert.ok(!/[–—]/.test(PREVIEW.spokeNote));
});

function walk(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(n) ? [p] : [];
  });
}

test('preview only: the spokes never reach the lead\'s record, the carryover or an export', () => {
  // What conversion writes from a lead carries no town or spoke pages.
  const patch = leadSitePatch(LEAD);
  assert.ok(!Object.keys(patch).some((k) => /areaPages|areaCopy/.test(k)), Object.keys(patch).join(', '));
  // The only readers of the preview builder are the sales tool's own screens.
  const importers = walk(SRC)
    .filter((f) => /from '@\/lib\/lead-preview'/.test(readFileSync(f, 'utf8')))
    .map((f) => relative(SRC, f).split(sep).join('/'))
    .sort();
  assert.deepEqual(importers, [
    'components/leads/BusinessTab.tsx',
    'components/leads/LeadModal.tsx',
    'components/leads/SitePreviewTab.tsx',
    'components/leads/cardFace.ts',
    'components/leads/preview/LeadSitePreview.tsx',
  ]);
  // A lead's own data stays as it was: building the preview changes nothing on it.
  const before = JSON.stringify(LEAD);
  buildLeadPreview(LEAD);
  assert.equal(JSON.stringify(LEAD), before);
});
