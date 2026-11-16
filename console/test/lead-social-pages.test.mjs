// The lead card's social pages (Xander, 2026-11-16): Business tab rows, a platform from a list with
// Other and the page's link, stored on the lead.
//
// What each test holds:
//   - a save stores the pages and they come back the same (PATCH parser → patchLead's write → JSON);
//   - a save that doesn't name them, or names them blank, never wipes them;
//   - a row without a real link refuses the save instead of being dropped from the list;
//   - the link check is light: a bare "facebook.com/x" is a link, "not a link" and javascript: aren't.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SOCIAL_PLATFORMS,
  SOCIAL_PLATFORM_LABEL,
  SOCIAL_UI,
  applySocialPages,
  normalizeSocialUrl,
  parseSocialPages,
} from '../src/lib/leadSocialPages.ts';
import { parseSalesFields } from '../src/lib/leadSalesInput.ts';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
const read = (rel) => readFileSync(join(SRC, rel), 'utf8');

const LEAD = { id: 'l1', receivedAt: 1, source: 'manual', stage: 'new', name: 'Luis Rivera', businessName: 'Rivera Heating & Air', phone: '(407) 555-0142', planInterest: null, activity: [] };
const STORED = [
  { platform: 'facebook', url: 'https://facebook.com/riveraheatingair' },
  { platform: 'yelp', url: 'https://www.yelp.com/biz/rivera-heating-and-air-kissimmee' },
];

/** What the server stores for a card save: the route's parser, then patchLead's write. */
function save(body, existing) {
  const out = parseSalesFields(body, existing);
  if (!out.ok) return { ok: false, error: out.error, lead: existing };
  const next = structuredClone(existing);
  applySocialPages(next, out.patch);
  // KV stores JSON: the record that comes back is the parsed string.
  return { ok: true, lead: JSON.parse(JSON.stringify(next)) };
}

test('social pages save and come back the same', () => {
  const sent = [
    { platform: 'facebook', url: 'facebook.com/riveraheatingair' },
    { platform: 'other', url: 'https://www.angi.com/companylist/us/fl/kissimmee/rivera.htm' },
  ];
  const first = save({ socialPages: sent }, LEAD);
  assert.equal(first.ok, true);
  assert.deepEqual(first.lead.socialPages, [
    { platform: 'facebook', url: 'https://facebook.com/riveraheatingair' },
    { platform: 'other', url: 'https://www.angi.com/companylist/us/fl/kissimmee/rivera.htm' },
  ]);
  // Saving what came back changes nothing: a stored list round-trips.
  const again = save({ socialPages: first.lead.socialPages }, first.lead);
  assert.deepEqual(again.lead.socialPages, first.lead.socialPages);
  // Removing a row is a whole list without it.
  assert.deepEqual(save({ socialPages: [first.lead.socialPages[1]] }, first.lead).lead.socialPages, [first.lead.socialPages[1]]);
});

test('a save never wipes the stored pages', () => {
  const existing = { ...LEAD, socialPages: STORED };
  for (const body of [
    { websiteUrl: 'https://riveraheatingair.com/' }, // any other Business tab save
    { mainTown: 'Kissimmee, FL', serviceTowns: ['St. Cloud, FL'] },
    { googleRating: 4.7 },
    { socialPages: null },
    { socialPages: '' },
    { socialPages: [{ platform: 'instagram', url: '' }] }, // a row still being typed
    { socialPages: [...STORED, { platform: 'instagram', url: '   ' }] },
    { socialPages: [{ platform: 'instagram', url: 'not a link' }] },
    { socialPages: [{ platform: 'myspace', url: 'https://myspace.com/x' }] },
  ]) {
    const out = save(body, existing);
    assert.deepEqual(out.lead.socialPages, STORED, JSON.stringify(body));
  }
  // patchLead's write, given a patch that somehow carries a blank: the stored pages stay.
  for (const patch of [{}, { socialPages: undefined }, { socialPages: null }, { socialPages: '' }]) {
    const next = { socialPages: STORED };
    applySocialPages(next, patch);
    assert.deepEqual(next.socialPages, STORED, JSON.stringify(patch));
  }
});

test('a row without a real link refuses the save; it is never dropped', () => {
  const out = parseSalesFields({ socialPages: [...STORED, { platform: 'instagram', url: '' }] }, { ...LEAD, socialPages: STORED });
  assert.equal(out.ok, false, 'dropping the blank row would have stored a shorter list');
  assert.match(out.error, /every page needs a link/);
});

test('the link check is light, and refuses what is not a link', () => {
  for (const [v, want] of [
    ['facebook.com/riveraheatingair', 'https://facebook.com/riveraheatingair'],
    ['https://www.instagram.com/rivera_hvac/', 'https://www.instagram.com/rivera_hvac/'],
    ['http://yelp.com/biz/x', 'http://yelp.com/biz/x'],
    ['', null], ['   ', null], ['not a link', null], ['facebook', null],
    ['javascript:alert(1)', null], ['mailto:luis@example.com', null], ['ftp://example.com/x', null],
  ]) {
    assert.equal(normalizeSocialUrl(v), want, v);
  }
  // Duplicate links keep the first.
  const dup = parseSocialPages([STORED[0], { platform: 'other', url: STORED[0].url.toUpperCase() }]);
  assert.deepEqual(dup.ok && dup.pages, [STORED[0]]);
});

test('the platform list ends with Other, and every platform has its label', () => {
  assert.equal(SOCIAL_PLATFORMS.at(-1), 'other');
  for (const p of ['facebook', 'instagram', 'linkedin', 'yelp']) assert.ok(SOCIAL_PLATFORMS.includes(p), p);
  assert.deepEqual(Object.keys(SOCIAL_PLATFORM_LABEL), [...SOCIAL_PLATFORMS]);
  assert.equal(SOCIAL_UI.add, '+ Add a social page');
  const all = [...Object.values(SOCIAL_PLATFORM_LABEL), ...Object.values(SOCIAL_UI)];
  assert.deepEqual(all.filter((s) => /[–—]/.test(s)), [], 'no em-dashes or en-dashes (house rule)');
});

test('the Business tab saves a new row only once its link is a link, and builds on the stored list', () => {
  const tab = read('components/leads/BusinessTab.tsx');
  // A blank link never saves: the stored one comes back.
  assert.match(tab, /if \(!t\) \{ setDraft\(url\); setBad\(false\); return; \}/);
  assert.match(tab, /const v = normalizeSocialUrl\(t\);\s*if \(!v\) \{ setBad\(true\); return; \}/);
  // Every save is the stored list plus one change, never the drafts.
  assert.match(tab, /savePages\(\[\.\.\.pages, \{ platform: d\.platform, url \}\]\)/);
  assert.match(tab, /const pages = lead\.socialPages \?\? \[\];/);
  // patchLead writes the list only through applySocialPages.
  assert.match(read('lib/leadQueue.ts'), /applySocialPages\(next, patch\);/);
});
