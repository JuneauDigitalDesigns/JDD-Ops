/**
 * The Build wizard notices a site.ts rewritten outside it (Xander, 2026-11-18).
 *
 * Shipped problem, on _e2e_test_starter: a sub-agent rewrote clients/_e2e_test_starter/site.ts into
 * a detailing business (11 services, a new hero, FAQs and towns). The wizard opened from .draft.json,
 * whose `imported` was still the old HVAC site and whose edits held `services.items = []`, so the new
 * file never showed, nothing said it had changed, and the next export would have written the old
 * content back over it.
 *
 * The fixture is modelled on that case with the console's own presets: an HVAC `imported`, a
 * detailing site.ts with 11 services and towns, and an operator edit emptying the services.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { presetFor } from '../src/lib/verticals.ts';
import {
  changedPaths, covers, draftLagsSite, exportDriftRefusal, hidingLayers, normalizedSite, reloadedLayers, siteFingerprint,
  SITE_DRIFT_TEXT,
} from '../src/lib/siteDrift.ts';

const CONSOLE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(CONSOLE, p), 'utf8').replace(/\r\n/g, '\n');

const clone = (x) => JSON.parse(JSON.stringify(x));
/** The draft's stale copy: the HVAC site the client used to be. */
const HVAC = clone(presetFor('hvac'));
HVAC._meta = { ...(HVAC._meta ?? {}), selectedPlan: 'starter' };
/** Today's site.ts: rewritten into a detailing business with 11 services, a new hero, FAQs and towns. */
const DETAILING = clone(presetFor('car-detailing'));
const extra = ['Headlight Restoration', 'Engine Bay Cleaning', 'Pet Hair Removal', 'Odor Elimination', 'Fleet Detailing'];
DETAILING.services.items = [
  ...DETAILING.services.items,
  ...extra.map((t, i) => ({ ...DETAILING.services.items[0], n: String(DETAILING.services.items.length + i + 1).padStart(2, '0'), t })),
];
DETAILING.extensions = { ...(DETAILING.extensions ?? {}), serviceArea: ['Kissimmee', 'St. Cloud', 'Celebration'] };
/** The operator's layers over the stale copy, as the draft held them. */
const EDITS = {
  'services.items': [],                     // hid every service: the case that started this
  'hero.sub': 'Fast, friendly HVAC repair',   // the operator's own words over a changed field
  'extensions.responseTime': 'Same day',      // over nothing that changed
};
const GENERATED = { faq: clone(HVAC.faq) };   // an old copy run's FAQ, over the new FAQs

test('the content comparison ignores key order and _meta, and sees a real change', () => {
  const reordered = Object.fromEntries(Object.entries(DETAILING).reverse());
  const stamped = { ...DETAILING, _meta: { ...(DETAILING._meta ?? {}), selectedPlan: 'growth', copyBrief: { lastRunAt: 1 } } };
  assert.equal(normalizedSite(reordered), normalizedSite(DETAILING), 'key order does not count');
  assert.equal(siteFingerprint(stamped), siteFingerprint(DETAILING), '_meta (plan stamp, the wizard’s own brief save) does not count');
  assert.notEqual(siteFingerprint(HVAC), siteFingerprint(DETAILING));
  const oneWord = clone(DETAILING);
  oneWord.hero.sub = `${oneWord.hero.sub}!`;
  assert.notEqual(siteFingerprint(oneWord), siteFingerprint(DETAILING), 'one changed word counts');
});

test('a draft lags site.ts: by fingerprint, and for a draft saved before fingerprints, by content', () => {
  const now = siteFingerprint(DETAILING);
  // Drafts that carry the fingerprint of the site.ts they last agreed with.
  assert.equal(draftLagsSite({ imported: HVAC, siteFingerprint: siteFingerprint(HVAC) }, DETAILING), true);
  assert.equal(draftLagsSite({ imported: HVAC, siteFingerprint: now }, DETAILING), false, 'kept on purpose');
  // Legacy drafts (no siteFingerprint), judged by their imported content.
  assert.equal(draftLagsSite({ imported: HVAC }, DETAILING), true, 'the _e2e_test_starter case');
  assert.equal(draftLagsSite({ imported: { ...Object.fromEntries(Object.entries(DETAILING).reverse()), _meta: { selectedPlan: 'starter' } } }, DETAILING), false);
  assert.equal(draftLagsSite({ imported: HVAC }, DETAILING, HVAC), false, 'an exported client’s repo baseline is not drift');
  assert.equal(draftLagsSite({ imported: null }, DETAILING), true);
  assert.equal(draftLagsSite({ imported: HVAC }, null), false, 'no site.ts, nothing to lag');
});

test('the edits and generated copy that would hide what changed, with their suggested choice', () => {
  const layers = hidingLayers({ imported: HVAC, seed: DETAILING, edits: EDITS, generated: GENERATED });
  const by = Object.fromEntries(layers.map((l) => [`${l.kind}:${l.key}`, l]));
  assert.deepEqual(Object.keys(by).sort(), ['edit:hero.sub', 'edit:services.items', 'generated:faq']);
  assert.equal(by['edit:services.items'].suggested, 'drop', 'an empty list is dropped by default');
  assert.ok(by['edit:services.items'].hides.includes('services.items'));
  assert.equal(by['edit:hero.sub'].suggested, 'keep', 'the operator’s own words are kept by default');
  assert.equal(by['generated:faq'].suggested, 'keep');
  assert.ok(!('edit:extensions.responseTime' in by), 'an edit over nothing that changed is not listed');
  // An empty text edit is also dropped by default.
  const blank = hidingLayers({ imported: HVAC, seed: DETAILING, edits: { 'hero.sub': '' }, generated: null });
  assert.equal(blank[0].suggested, 'drop');
  // Paths: an array is one value, nested changes are found, and coverage works both ways.
  assert.ok(changedPaths(HVAC, DETAILING).includes('services.items'));
  assert.ok(covers('services', 'services.items') && covers('services.items.0.t', 'services.items') && !covers('service', 'services.items'));
});

test('reloading: today’s site.ts underneath, the chosen layers dropped, the rest kept, and the draft agrees again', () => {
  const next = reloadedLayers({ seed: DETAILING, edits: EDITS, generated: GENERATED, drop: [{ kind: 'edit', key: 'services.items' }] });
  assert.equal(next.imported, DETAILING);
  assert.deepEqual(Object.keys(next.edits).sort(), ['extensions.responseTime', 'hero.sub']);
  assert.deepEqual(next.generated, GENERATED, 'kept unless dropped');
  assert.equal(next.siteFingerprint, siteFingerprint(DETAILING));
  assert.equal(draftLagsSite({ imported: next.imported, siteFingerprint: next.siteFingerprint }, DETAILING), false);
  const all = reloadedLayers({ seed: DETAILING, edits: EDITS, generated: GENERATED, drop: [{ kind: 'generated', key: 'faq' }] });
  assert.equal(all.generated, null, 'no generated section left');
});

test('the wizard: reload is one undo step, keep sets today’s file, and every load decides the fingerprint', () => {
  const w = read('src/app/c/[slug]/build/BuildWizard.tsx');
  const reload = w.slice(w.indexOf('const reloadSite = useCallback'), w.indexOf('}, [seed, edits, generated, intakeCheckpoint]);'));
  // One checkpoint, then the three layers the Intake stack snapshots, then the fingerprint.
  assert.equal((reload.match(/intakeCheckpoint\(\)/g) ?? []).length, 1);
  assert.ok(reload.indexOf('intakeCheckpoint()') < reload.indexOf('setImported('));
  for (const set of ['setImported(', 'setEdits(', 'setGenerated(', 'setSiteFp(next.siteFingerprint)']) assert.ok(reload.includes(set), set);
  assert.match(w, /const intakeHistory = useHistory\(\{ vertical, imported, generated, edits \}/, 'the undo snapshot holds those layers');
  assert.match(w, /const keepDraft = useCallback\(\(\) => setSiteFp\(currentSiteFp\), \[currentSiteFp\]\);/);
  // Hydration: the repo and a fresh start agree with today's file; a draft only if it can show it does.
  assert.match(w, /setSiteFp\(draft && draftLagsSite\(draft, seed, exportedContent\) \? \(draft\.siteFingerprint \?\? null\) : currentSiteFp\);/);
  assert.match(w, /\{siteDrifted && \(\s*<SiteDriftBanner/);
  assert.match(w, /siteFingerprint: siteFp,/, 'saved in the draft');
  assert.match(w, /siteFingerprint=\{siteFp\}/, 'passed to the Studio');
  for (const d of ['LaunchDialog.tsx', 'DeployDialog.tsx']) assert.match(read(`src/app/c/[slug]/build/${d}`), /siteFingerprint,\n/, `${d} posts it`);
});

test('the export refuses a draft that has not caught up with site.ts, before writing anything', () => {
  const now = siteFingerprint(DETAILING);
  assert.equal(exportDriftRefusal(now, DETAILING, 'demo'), null);
  assert.equal(exportDriftRefusal(siteFingerprint(HVAC), DETAILING, 'demo'), SITE_DRIFT_TEXT.exportRefused('demo'));
  assert.equal(exportDriftRefusal(undefined, DETAILING, 'demo'), SITE_DRIFT_TEXT.exportRefused('demo'), 'a page that can’t vouch for itself');
  assert.equal(exportDriftRefusal(undefined, null, 'demo'), null, 'no site.ts: nothing to protect');
  assert.match(SITE_DRIFT_TEXT.exportRefused('demo'), /clients\/demo\/site\.ts/);
  const route = read('src/app/api/build/export/route.ts');
  const check = route.indexOf('exportDriftRefusal(body.siteFingerprint');
  assert.ok(check > 0);
  for (const later of ['beginStagedExport(', 'copyTemplate(', 'materializeImages(']) {
    const at = route.indexOf(later, route.indexOf('const stream = new ReadableStream'));
    assert.ok(at === -1 || check < at, `checked before ${later}`);
  }
  assert.match(route.slice(check - 300, check + 200), /if \(drift\) throw new Error\(drift\);/);
});
