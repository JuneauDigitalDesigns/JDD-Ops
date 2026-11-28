// Every action on the lead card is in the lead's Activity (Xander, 2026-11-18: "every action taken
// across the lead card should be recorded"). This test fails when a card write records nothing, so
// a new field, route or button can't skip the trail again:
//   - every field PATCH /api/leads accepts (read from the route's and lib/leadSalesInput.ts's own
//     types) must write a trail line when it changes, or be named below with why it doesn't;
//   - every lead route that writes a lead or its files must write activity with it;
//   - every clipboard copy on the card must record an event, or be named below with why it doesn't;
//   - every request the card makes must go to a route this test already covers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ACTIVITY_TEXT, SILENT_NOTE_EVERY_MS, routeActivity, servicesActivity, socialActivity } from '../src/lib/leadActivity.ts';
import { parseSalesFields } from '../src/lib/leadSalesInput.ts';
import { parseNoteInput } from '../src/lib/notesSanitize.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
// Line endings normalised on read: a Windows checkout has CRLF (git autocrlf), and patterns here expect \n.
const read = (rel) => readFileSync(join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });

const LEAD = {
  id: '11111111-1111-4111-8111-111111111111', receivedAt: 1, source: 'manual', stage: 'contacted', name: 'Sam', businessName: 'Sample Roofing Co',
  phone: '(407) 555-0100', email: 'sam@example.com', planInterest: null, notes: '<p>Old note</p>', activity: [], trade: null,
  websiteUrl: 'https://example.com/', mainTown: 'St. Cloud, FL', serviceTowns: [], trades: [], reviews: [], photos: [],
  services: ['Roof Repair'], scanDismissed: [], googleRating: 4.5, googleReviewCount: 100, socialPages: [{ platform: 'facebook', url: 'https://www.facebook.com/a' }],
};

/** One change for every field the card can send, and the trail line it must write. */
const CHANGES = {
  name: [{ name: 'Sam Rivera' }, /^Name corrected/],
  businessName: [{ businessName: 'Rivera Roofing' }, /^Business corrected/],
  phone: [{ phone: '(407) 555-0199' }, /^Phone corrected/],
  email: [{ email: 'owner@example.com' }, /^Email corrected/],
  trade: [{ trade: 'roofing' }, /^Trade corrected/],
  planInterest: [{ planInterest: 'growth' }, /^Plan set to Growth$/],
  notes: [{ notes: '<p>New note</p>' }, /^Notes updated$/],
  lostReason: [{ lostReason: 'Went with a cousin' }, /^Lost reason: Went with a cousin$/],
  stage: [{ stage: 'lost', lostReason: 'Price' }, /^Marked Lost/],
  event: [{ event: 'signup-link-copied' }, /^Sign-up link copied/],
  websiteUrl: [{ websiteUrl: 'https://rivera.example.com' }, /^Website corrected|corrected/],
  mainTown: [{ mainTown: 'Kissimmee, FL' }, /corrected/],
  serviceTowns: [{ serviceTowns: ['Kissimmee, FL'] }, /./],
  trades: [{ trades: [{ kind: 'vertical', id: 'roofing' }] }, /./],
  reviews: [{ reviews: [{ id: 'r1', q: 'Great work', a: 'Pat', stars: 5, source: 'google', verbatim: true }] }, /./],
  photos: [{ photos: [] }, /./, { photos: [{ url: 'https://example.com/a.jpg', sourcePage: 'https://example.com/', width: 1, height: 1, contentType: 'image/jpeg', alt: '' }] }],
  scanAllowed: [{ scanAllowed: true }, /./],
  services: [{ services: ['Roof Repair', 'Gutters'] }, /^Service added: Gutters$/],
  scanDismissed: [{ scanDismissed: ['service:Roof Leaks'] }, /^Scanned item removed: Roof Leaks$/],
  colorPreset: [{ colorPreset: null }, /^Colors set to /],
  // 2026-11-18: the board's star and the Site preview window's section photos.
  starred: [{ starred: true }, /^Marked as a top contender$/],
  // 2026-11-18: the To do tab, one change at a time.
  taskOp: [{ taskOp: { kind: 'add', id: '22222222-2222-4222-8222-222222222222', text: 'Call back Tuesday after 2pm' } }, /^Task added: Call back Tuesday after 2pm$/],
  googleRating: [{ googleRating: 4.8 }, /^Google rating corrected: "4\.5" → "4\.8"$/],
  googleReviewCount: [{ googleReviewCount: 126 }, /^Google reviews corrected: "100" → "126"$/],
  socialPages: [{ socialPages: [{ platform: 'facebook', url: 'https://www.facebook.com/a' }, { platform: 'instagram', url: 'https://www.instagram.com/a' }] }, /^Social page added: Instagram$/],
  // 2026-11-28: the cold email notes. The line says that one changed, never its words.
  websiteObservations: [{ websiteObservations: 'Hard to use on a phone' }, /^Website observations updated$/],
  personalNote: [{ personalNote: 'Saw the new truck' }, /^Something personal \(P\.S\.\) updated$/],
};
/** Fields the route accepts that aren't a change to the lead the card makes, and why. */
const NOT_CARD_CHANGES = {
  id: 'which lead: not a change',
  order: 'the board reordering a column: deliberately silent (a drag would write a line per card)',
  silent: 'a flag on a notes save (the script autosave): never stored; the notes save itself records',
  todoOpened: "opening the To do tab: a view, not a change; it only restarts Needs attention's \"not opened for\" clock",
};

function bodyFields() {
  const route = read('app/api/leads/route.ts');
  const sales = read('lib/leadSalesInput.ts');
  const keys = (src, head) => {
    const block = src.slice(src.indexOf(head)).match(/\{([\s\S]*?)\n\}/)[1];
    return [...block.matchAll(/^\s+(\w+)\?:/gm)].map((m) => m[1]);
  };
  return [...keys(route, 'interface PatchBody extends SalesBody'), ...keys(sales, 'export interface SalesBody')];
}

function trailFor(body, existing = LEAD) {
  const note = parseNoteInput(body.notes, existing.id);
  const route = routeActivity(body, existing, { notes: note.ok ? note.notes : undefined, stage: body.stage });
  const sales = parseSalesFields(body, existing);
  assert.ok(sales.ok, `${JSON.stringify(body)}: ${sales.error}`);
  return [...route, ...sales.activity].map((a) => a.text);
}

test('every field PATCH /api/leads accepts writes a trail line when it changes, or is named with why not', async () => {
  const { COLOR_PRESETS } = await import('../src/data/palette-presets.ts');
  CHANGES.colorPreset[0].colorPreset = Object.values(COLOR_PRESETS).flat()[0].id;
  const fields = bodyFields();
  assert.ok(fields.length >= 20, `read the route's fields: ${fields.join(', ')}`);
  for (const f of fields) {
    if (NOT_CARD_CHANGES[f]) continue;
    assert.ok(CHANGES[f], `${f}: a field the card can send with no trail rule in this test. Record it (lib/leadActivity.ts) and add it here.`);
    const [body, line, base] = CHANGES[f];
    const trail = trailFor(body, base ? { ...LEAD, ...base } : LEAD);
    assert.ok(trail.some((t) => line.test(t)), `${f}: ${JSON.stringify(body)} wrote ${JSON.stringify(trail)}`);
  }
  // No sample for a field the route no longer takes (the table stays honest both ways).
  for (const f of Object.keys(CHANGES)) assert.ok(fields.includes(f), `${f} is not a field any more`);
});

test('the new trail lines say what changed, and never a file\'s name', () => {
  assert.deepEqual(trailFor({ services: ['Roof Repairs'] }), ['Service renamed: "Roof Repair" to "Roof Repairs"']);
  assert.deepEqual(trailFor({ services: [] }), ['Service removed: Roof Repair']);
  assert.deepEqual(servicesActivity(['A', 'B'], ['B', 'A']).map((a) => a.text), ['Services reordered']);
  const two = [{ platform: 'facebook', url: 'https://www.facebook.com/a' }, { platform: 'instagram', url: 'https://www.instagram.com/a' }];
  assert.deepEqual(socialActivity(two, [two[1], two[0]]).map((a) => a.text), ['Social pages reordered']);
  assert.deepEqual(socialActivity(two, [two[0]]).map((a) => a.text), ['Social page removed: Instagram']);
  assert.deepEqual(socialActivity(two, [{ ...two[0], url: 'https://www.facebook.com/b' }, two[1]]).map((a) => a.text), ['Social page link changed: Facebook']);
  assert.deepEqual(trailFor({ scanDismissed: [] }, { ...LEAD, scanDismissed: ['fact:phone'] }), ['Scanned item restored: Phone']);
  assert.deepEqual(trailFor({ planInterest: null }, { ...LEAD, planInterest: 'growth' }), ['Plan cleared']);
  assert.deepEqual(trailFor({ event: 'signup-link-copied' }, { ...LEAD, planInterest: 'starter' }), ['Sign-up link copied (Starter + AI Receptionist)']);
  // Unchanged values write nothing.
  assert.deepEqual(trailFor({ googleRating: 4.5, googleReviewCount: 100, services: ['Roof Repair'], planInterest: null }), []);
  // Files: kind and size only.
  assert.equal(ACTIVITY_TEXT.fileAttached('PDF', '125 KB'), 'File attached (PDF, 125 KB)');
  assert.equal(ACTIVITY_TEXT.noteImageAdded('6 KB'), 'Image added to notes (6 KB)');
  for (const v of Object.values(ACTIVITY_TEXT)) {
    const s = typeof v === 'function' ? v('x', 'y') : v;
    assert.ok(!/[–—]/.test(s), `no dashes: ${s}`);
  }
});

test('the script\'s silent autosave still records notes, at most once every ten minutes', () => {
  const now = 10_000_000;
  const body = { notes: '<p>New note</p>', silent: true };
  const at = (ago) => ({ ...LEAD, activity: [{ at: now - ago, kind: 'note', text: 'Notes updated' }] });
  const t = (existing) => routeActivity(body, existing, { notes: '<p>New note</p>', stage: undefined }, now).map((a) => a.text);
  assert.deepEqual(t(at(SILENT_NOTE_EVERY_MS - 1)), []);
  assert.deepEqual(t(at(SILENT_NOTE_EVERY_MS)), ['Notes updated']);
  assert.deepEqual(t({ ...LEAD, activity: [] }), ['Notes updated']);
});

test('every lead route that writes a lead or its files writes activity with it', () => {
  const routes = walk(join(SRC, 'app/api/leads')).filter((f) => f.endsWith('route.ts'));
  /** Writes that leave no lead to write a trail on, and why. */
  const NO_TRAIL = {
    'app/api/leads/route.ts:deleteLead': 'the lead itself is deleted',
    'app/api/leads/route.ts:createLead': 'creation writes its own "Added by hand" line',
  };
  for (const f of routes) {
    const rel = relative(SRC, f).split(sep).join('/');
    const src = read(rel);
    for (const m of src.matchAll(/await patchLead\(([^,]+), \{([\s\S]*?)\}\)/g)) {
      // A board reorder (`order` alone) is the one patch without activity: it's in NOT_CARD_CHANGES.
      assert.ok(/activity/.test(m[2]), `${rel}: patchLead(${m[1]}, {${m[2].trim().slice(0, 80)}...}) writes no activity`);
    }
    for (const w of ['saveLeadFile', 'deleteLeadFile', 'deleteLead', 'createLead']) {
      if (!new RegExp(`\\b${w}\\(`).test(src) || NO_TRAIL[`${rel}:${w}`]) continue;
      const after = src.slice(src.search(new RegExp(`\\b${w}\\(`)));
      assert.match(after, /patchLead\([^)]*\{\s*activity:/, `${rel}: ${w} with no trail line after it`);
    }
  }
});

test('every copy on the card records an event, or is named with why not; every request goes to a covered route', () => {
  // The card, and since 2026-11-18 the board's Site preview window, its section photos and the star.
  const CARD = ['components/leads/LeadModal.tsx', 'components/leads/BusinessTab.tsx', 'components/leads/LeadFiles.tsx', 'components/leads/NotesEditor.tsx', 'components/leads/SalesTool.tsx', 'components/leads/ScriptTab.tsx', 'components/leads/GoogleRatingField.tsx', 'components/leads/LeadCard.tsx', 'components/leads/TodoTab.tsx', 'components/leads/CopyButton.tsx'];
  /** Copies that change nothing about the lead, and why they aren't in its trail. */
  const COPY_NOT_RECORDED = {
    shownPhone: "the lead's own phone number, copied to dial it: nothing is sent or changed",
    DEMO_LINE: "JDD's demo number, the same for every lead: not an action on this lead",
    // CopyButton (2026-11-18): the business name, email, rating, review count, a town or a trade.
    text: "one of the card's own values, copied to paste elsewhere: nothing is sent or changed, like the phone",
  };
  for (const rel of CARD) {
    const src = read(rel);
    for (const m of src.matchAll(/navigator\.clipboard\.writeText\(([^)]+)\)/g)) {
      const what = m[1].trim();
      if (Object.keys(COPY_NOT_RECORDED).some((k) => what.startsWith(k))) continue;
      const fn = src.slice(src.lastIndexOf('function', m.index), src.indexOf('\n  }', m.index));
      assert.match(fn, /run\(\{ event: '[\w-]+' \}\)/, `${rel}: copying ${what} records no event`);
    }
  }
  // The card's requests: each to a route the tests above cover.
  const COVERED = [/^'\/api\/leads'$/, /^`\/api\/leads\/\$\{leadId\}\/files\?purpose=(note|preview)`$/, /^base$/, /^`\$\{base\}\/\$\{id\}`$/, /^'\/api\/leads\/scan'$/];
  for (const rel of CARD) {
    for (const m of read(rel).matchAll(/fetch\(([^,)]+)/g)) {
      assert.ok(COVERED.some((r) => r.test(m[1].trim())), `${rel}: fetch(${m[1].trim()}) goes to a route this test doesn't cover`);
    }
  }
});
