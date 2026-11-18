// LinkedIn, YouTube, TikTok and X are profile kinds of their own (@jdd/schema v1.39.0, 2026-11-17).
//
// lib/serviceLinks.ts keeps its own copy of the kinds (PROFILE_ORDER), because client repos have no
// @jdd/schema dependency, and nothing held that copy to the schema's list. So a kind the schema
// added would reach the intake and the stored content, then be read back as "other" by every
// footer and the structured data's sameAs. This holds the copy equal to the schema, and the four new
// kinds to their own labels and hosts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROFILE_KINDS } from '@jdd/schema';
import { PROFILE_ORDER, profileLinks } from '../src/lib/serviceLinks.ts';
import { previewProfiles } from '../src/lib/lead-preview.ts';

const NEW = {
  linkedin: { url: 'https://www.linkedin.com/company/sampleroofing', label: 'LinkedIn' },
  youtube: { url: 'https://www.youtube.com/@sampleroofing', label: 'YouTube' },
  tiktok: { url: 'https://www.tiktok.com/@sampleroofing', label: 'TikTok' },
  x: { url: 'https://x.com/sampleroofing', label: 'X' },
};

test("the footers' list of kinds is the schema's, in its order", () => {
  assert.deepEqual([...PROFILE_ORDER], [...PROFILE_KINDS]);
});

test('each new kind keeps its kind and its own name, in order, after Instagram', () => {
  const profiles = [
    { kind: 'x', url: NEW.x.url },
    { kind: 'linkedin', url: NEW.linkedin.url },
    { kind: 'instagram', url: 'https://www.instagram.com/sampleroofing' },
    { kind: 'tiktok', url: NEW.tiktok.url },
    { kind: 'youtube', url: NEW.youtube.url },
  ];
  const links = profileLinks({ extensions: { profiles } });
  assert.deepEqual(links.map((l) => [l.kind, l.label]), [
    ['instagram', 'Instagram'],
    ['linkedin', 'LinkedIn'],
    ['youtube', 'YouTube'],
    ['tiktok', 'TikTok'],
    ['x', 'X'],
  ]);
});

test("a link on another platform's address is left out, not published under the wrong name", () => {
  for (const kind of Object.keys(NEW)) {
    const wrong = kind === 'youtube' ? NEW.tiktok.url : NEW.youtube.url;
    assert.deepEqual(profileLinks({ extensions: { profiles: [{ kind, url: wrong }] } }), [], kind);
  }
  // twitter.com is still X.
  assert.equal(profileLinks({ extensions: { profiles: [{ kind: 'x', url: 'https://twitter.com/sampleroofing' }] } })[0]?.kind, 'x');
});

test("the lead card's platforms become the real kinds in the preview", () => {
  const socialPages = Object.entries(NEW).map(([platform, { url }]) => ({ platform, url }));
  assert.deepEqual(previewProfiles({ socialPages }).map((p) => p.kind), Object.keys(NEW));
});
