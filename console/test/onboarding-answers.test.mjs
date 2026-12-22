// Answers from the onboarding form that the console used to lose or misread (2026-12-22): the
// opening hours never reached Google because they arrive as one line, the owner's story never
// reached the copywriter, and the phone that rings first must never be published.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BUILT_IN_VERTICALS } from '@jdd/schema';
import { deepMerge } from '@jdd/ui/merge';
import { presetFor } from '../src/lib/verticals.ts';
import { resolveBrief } from '../src/lib/copy-brief/resolve.ts';
import { compileBriefPrompt } from '../src/lib/copy-brief/compile-brief.ts';
import { businessNode } from '../src/lib/pageSeo.ts';
import { publicPhoneOf, VOICE_KEYS } from '../src/lib/websiteDowngrade.ts';
import { COPY_FACT_PATHS, COPY_GIVEN_FACT_PATHS, FACT_KEY_FOR_PATH, OWNER_STORY_RULE } from '../src/lib/copy-brief/facts.ts';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const hoursOf = (hours) => {
  const node = businessNode({
    brand: { name: 'Acme', phone: '(407) 555-0100', address: 'Clermont, FL 34711' }, seo: { canonical: 'https://acme.test' },
    extensions: { hours }, services: { items: [] }, images: {},
  }, 'hvac');
  return (node.openingHoursSpecification ?? []).map((h) => `${h.dayOfWeek.split('/').pop().slice(0, 3)} ${h.opens}-${h.closes}`);
};
const days = (names, t) => names.split(' ').map((d) => `${d} ${t}`);

test('every line of hours the onboarding form can write reaches Google', () => {
  assert.deepEqual(hoursOf({ all: 'Mon to Fri, 8am to 5pm' }), days('Mon Tue Wed Thu Fri', '08:00-17:00'));
  assert.deepEqual(hoursOf({ all: 'Mon to Sat, 7am to 6pm. Emergency calls answered 24/7' }), days('Mon Tue Wed Thu Fri Sat', '07:00-18:00'));
  assert.deepEqual(hoursOf({ all: 'Mon, Wed to Sat, 8:30am to 12pm' }), days('Mon Wed Thu Fri Sat', '08:30-12:00'));
  assert.deepEqual(hoursOf({ all: 'Open 24/7' }), days('Mon Tue Wed Thu Fri Sat Sun', '00:00-23:59'));
});

test('any other wording stays out: hours are read, never guessed', () => {
  for (const all of ['Mon-Fri 8am - 5pm', 'By appointment', 'Mon to Wed', 'Emergency calls answered 24/7', 'Fri to Mon, 8am to 5pm', 'Mon to Fri, 8 to 5', 'Mon to Fri, 8am to 8am', '']) {
    assert.deepEqual(hoursOf({ all }), [], all);
  }
  assert.deepEqual(hoursOf({ mon: '9am - 5pm', all: 'Open 24/7' }), ['Mon 09:00-17:00'], 'days set by hand win');
});

test('a downgrade publishes the business number, never the phone that rings first', () => {
  assert.equal(publicPhoneOf({ BUSINESS_PHONE: '(407) 555-0100', CLIENT_FORWARD_PHONE: '(321) 555-0199' }), '(407) 555-0100');
  assert.equal(publicPhoneOf({ CLIENT_FORWARD_PHONE: '(321) 555-0199' }), '(321) 555-0199');
  assert.ok(VOICE_KEYS.includes('BUSINESS_PHONE'));
  const route = read('src/app/api/manage/plan/downgrade/execute-website/route.ts');
  assert.doesNotMatch(route.replace(/\/\*[\s\S]*?\*\//g, ''), /restoreOwnerPhone\([^;]*CLIENT_FORWARD_PHONE/);
  assert.match(read('../scripts/exit-site-check.mjs'), /owner: env\.BUSINESS_PHONE \|\| env\.CLIENT_FORWARD_PHONE/);
  assert.match(read('src/app/api/manage/plan/route.ts'), /ringFirstPhone: intake\.ringFirstPhone/);
});

test('every fact the copywriter gets has a name, and the given ones are never asked for', () => {
  for (const p of [...COPY_FACT_PATHS, ...COPY_GIVEN_FACT_PATHS]) assert.ok(FACT_KEY_FOR_PATH[p], p);
  for (const p of COPY_GIVEN_FACT_PATHS) assert.ok(!COPY_FACT_PATHS.includes(p), p);
});

test('the owner\'s story goes to the copywriter as theirs: tidied, first, nothing added', () => {
  const draft = JSON.parse(read('test/fixtures/copy-brief/tracewell-draft.json'));
  const preset = presetFor('hvac');
  const vertical = BUILT_IN_VERTICALS.find((v) => v.id === 'hvac');
  const promptFor = (change) => {
    const imported = structuredClone(draft.imported);
    delete imported.about?.story;
    change(imported);
    const ctx = { vertical, effective: deepMerge(preset, imported), imported, preset, edits: {}, brief: { blocks: {}, customFields: [] }, tickedSections: ['about'] };
    return compileBriefPrompt(ctx, resolveBrief(ctx), ['about']).user;
  };
  const told = promptFor((c) => { c.about = { ...c.about, story: ['I started with one truck.'] }; c.extensions.insured = true; });
  assert.ok(told.includes('I started with one truck.'));
  assert.ok(told.includes(OWNER_STORY_RULE));
  assert.match(told, /"insured": true/);
  const silent = promptFor((c) => { c.extensions.insured = false; });
  assert.doesNotMatch(silent, /ownerStory|"insured"/);
});
