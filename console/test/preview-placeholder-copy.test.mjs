// The mock service page's placeholder copy, option B (Xander approved B1 to B50 word for word on
// 2026-11-15; text in the shared notes' preview-placeholder-copy-B.md). Preview-only: used only
// when the lead has nothing for a block, and never saved, exported or carried over.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PREVIEW_PLACEHOLDER_COPY } from '../src/lib/preview-placeholder-copy.ts';
import { buildLeadPreview } from '../src/lib/lead-preview.ts';
import { leadSitePatch } from '../src/lib/leadFacts.ts';
import { serviceBySlug } from '../src/lib/serviceLinks.ts';
import { aboutParagraphs, listWithNotes } from '../src/lib/servicePage.tsx';
import { LEAD_TRADE_VERTICALS } from '../src/lib/leadTypes.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const BASE = { id: 'l1', receivedAt: 1, source: 'form', stage: 'new', name: 'Luis Rivera', businessName: 'Rivera Heating & Air', phone: '(407) 555-0142', planInterest: 'growth', activity: [], mainTown: 'Orlando, FL', serviceTowns: ['Winter Park, FL'] };

/** Every string in the copy, flattened. */
const allStrings = (c) => [c.about, ...c.included.flatMap((x) => [x.t, x.note]), ...c.signs.flatMap((x) => [x.t, x.note]), ...c.expect];

test("B1 to B50 and pressure washing's W51 to W60, word for word", () => {
  const C = PREVIEW_PLACEHOLDER_COPY;
  assert.deepEqual(Object.keys(C).sort(), ['car-detailing', 'hvac', 'lawn-care', 'plumbing', 'pressure-washing', 'roofing']);
  for (const id of Object.keys(C)) {
    assert.equal(C[id].included.length, 3, id);
    assert.equal(C[id].signs.length, 3, id);
    assert.equal(C[id].expect.length, 3, id);
  }
  assert.equal(Object.values(C).flatMap((c) => [c.about, ...c.included, ...c.signs, ...c.expect]).length, 60, 'fifty B entries and ten W entries');
  // Spot checks across the set (the whole file is the approved text; any change shows here).
  assert.equal(C.hvac.about, 'Heating and cooling systems wear with use, and small changes in how they run often come before bigger problems. A visit looks at how the system is running, what has changed, and what it needs next.'); // B1
  assert.deepEqual(C.hvac.included[0], { t: 'A look at the whole system', note: 'Indoor and outdoor parts, airflow and controls.' }); // B2
  assert.deepEqual(C.plumbing.signs[2], { t: 'Damp patches, drips or a running toilet', note: 'Small leaks waste water and can spread.' }); // B17
  assert.equal(C.roofing.expect[1], 'The roof is checked, and what was found is explained before any work.'); // B29
  assert.deepEqual(C['lawn-care'].signs[2], { t: 'Overgrown edges and beds', note: 'A yard that has got away from you.' }); // B37
  assert.equal(C['car-detailing'].expect[2], 'The finished car is checked together at the end.'); // B50
  // Pressure washing, approved 2026-11-18.
  assert.deepEqual(C['pressure-washing'].included[1], { t: 'The right method for each surface', note: 'Pressure for concrete, a soft wash for siding and roofs.' }); // W53
  assert.equal(C['pressure-washing'].expect[2], 'The finished areas are checked together at the end.'); // W60
  // The rules it was written to: no numbers, guarantees, licences, years, prices, response times.
  for (const s of Object.values(C).flatMap(allStrings)) {
    assert.ok(!/\d|guarantee|warranty|licen[cs]ed|insured|certified|\$|same[- ]day|24\/7|emergency|free\b|fast\b/i.test(s), s);
    assert.ok(!/[–—]/.test(s), `no dashes: ${s}`);
  }
});

test('every trade’s mock service page shows all four blocks', () => {
  for (const id of LEAD_TRADE_VERTICALS) {
    const C = PREVIEW_PLACEHOLDER_COPY[id];
    const p = buildLeadPreview({ ...BASE, trades: [{ kind: 'vertical', id }], services: ['Water Heater Repair'] });
    const s = serviceBySlug(p.content, p.services[0].slug);
    assert.deepEqual(aboutParagraphs(s).map((x) => x.text), [C.about], `${id}: About`);
    assert.deepEqual(listWithNotes(s, 'included').map((x) => [x.text, x.note]), C.included.map((x) => [x.t, x.note]), `${id}: included`);
    assert.deepEqual(listWithNotes(s, 'typicalJobs').map((x) => [x.text, x.note]), C.signs.map((x) => [x.t, x.note]), `${id}: signs`);
    assert.deepEqual(s.item.page.expect, C.expect, `${id}: expect`);
  }
});

test('a preset card line that is a real description stays first in About', () => {
  const p = buildLeadPreview({ ...BASE, trades: [{ kind: 'vertical', id: 'hvac' }] });
  const ac = p.services.find((x) => x.name === 'AC Installation & Service');
  const about = aboutParagraphs(serviceBySlug(p.content, ac.slug)).map((x) => x.text);
  assert.deepEqual(about, ['Central air, mini-splits, and heat pumps, sized right for your home and budget.', PREVIEW_PLACEHOLDER_COPY.hvac.about]);
  // The furnace card's line promises same-day service: B1 alone.
  const furnace = p.services.find((x) => x.name.startsWith('Furnace'));
  assert.deepEqual(aboutParagraphs(serviceBySlug(p.content, furnace.slug)).map((x) => x.text), [PREVIEW_PLACEHOLDER_COPY.hvac.about]);
});

test('the copy never leaves the preview: no export, save or carryover path reads it', () => {
  const importers = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      if (statSync(full).isDirectory()) { walk(full); continue; }
      if (!/\.(ts|tsx)$/.test(name)) continue;
      if (/preview-placeholder-copy/.test(readFileSync(full, 'utf8'))) importers.push(relative(SRC, full).replace(/\\/g, '/'));
    }
  };
  walk(SRC);
  assert.deepEqual(importers.sort(), ['lib/lead-preview.ts', 'lib/preview-placeholder-copy.ts']);
  // The conversion carryover's patch (what reaches site.ts) for a full lead carries none of it.
  for (const id of LEAD_TRADE_VERTICALS) {
    const patch = JSON.stringify(leadSitePatch({ ...BASE, trades: [{ kind: 'vertical', id }], services: ['Water Heater Repair'] }));
    for (const s of allStrings(PREVIEW_PLACEHOLDER_COPY[id])) assert.ok(!patch.includes(s), `${id}: ${s}`);
  }
});
