// lib/search-approvals.js: deciding the nightly job's proposals (L12, Phase 3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyDecision, readApprovedSpokes, writeApprovedSpokes, proposalKey, proposalIndexKey } from '../lib/search-approvals.js';

const open = (over = {}) => ({ id: 'spoke:minneola:ac-repair', kind: 'spoke', town: 'Minneola', service: 'ac-repair', status: 'open', createdAt: '2026-11-13T00:00:00.000Z', evidence: {}, ...over });
const NOW = new Date('2026-11-14T00:00:00Z');

test('key formats are the agency job\'s, byte for byte (juneau-digital-designs app/lib/seo-store.ts)', () => {
  assert.equal(proposalKey('a1', 'acme', 'spoke:minneola:ac-repair'), 'jdd:seo:proposal:v1:a1:acme:spoke:minneola:ac-repair');
  assert.equal(proposalIndexKey('a1', 'acme'), 'jdd:seo:proposal:index:v1:a1:acme');
});

test('approving a spoke adds it once to the approved list and closes the proposal', () => {
  const out = applyDecision({ proposal: open(), decision: 'approved', approved: [], now: NOW });
  assert.equal(out.proposal.status, 'approved');
  assert.equal(out.proposal.decidedAt, NOW.toISOString());
  assert.deepEqual(out.approved, [{ town: 'Minneola', service: 'ac-repair', approvedAt: NOW.toISOString() }]);
  const again = applyDecision({ proposal: open(), decision: 'approved', approved: out.approved, now: NOW });
  assert.equal(again.approved.length, 1);
});

test('approving a merge-back takes the spoke off the list', () => {
  const approved = [{ town: 'minneola', service: 'ac-repair', approvedAt: null }, { town: 'Minneola', service: 'duct-cleaning', approvedAt: null }];
  const out = applyDecision({ proposal: open({ id: 'fold:minneola:ac-repair', kind: 'fold' }), decision: 'approved', approved, now: NOW });
  assert.deepEqual(out.approved.map((s) => s.service), ['duct-cleaning']);
});

test('declining never touches the approved list; wrong decisions and repeats are refused', () => {
  assert.deepEqual(applyDecision({ proposal: open(), decision: 'declined', approved: [], now: NOW }).approved, []);
  assert.equal(applyDecision({ proposal: open(), decision: 'declined', approved: [], now: NOW }).proposal.stage, 'not-now');
  assert.throws(() => applyDecision({ proposal: open({ kind: 'ask-client' }), decision: 'approved', approved: [] }), /can’t be approved/);
  assert.throws(() => applyDecision({ proposal: open({ status: 'declined' }), decision: 'approved', approved: [] }), /already declined/);
  assert.throws(() => applyDecision({ proposal: null, decision: 'approved', approved: [] }), /No such proposal/);
});

// ── 2026-11-14 (W37, W128, W129 approved): asking approves the page and opens the client's wizard ──
import { stageOf, noReplyIn14Days } from '../lib/search-approvals.js';

test('Approve is for a page whose facts are enough: approved, being built, listed for the Studio', () => {
  const out = applyDecision({ proposal: open(), decision: 'approved', approved: [], now: NOW });
  assert.deepEqual([out.proposal.status, out.proposal.stage, out.proposal.stageAt], ['approved', 'building', NOW.toISOString()]);
});

test('Ask the client for facts approves the page: waiting for facts, listed for the Studio (built only once the facts pass)', () => {
  const out = applyDecision({ proposal: open({ kind: 'ask-client' }), decision: 'asked', approved: [], now: NOW });
  assert.deepEqual([out.proposal.status, out.proposal.stage], ['asked', 'waiting']);
  assert.deepEqual(out.approved.map((s) => [s.town, s.service]), [['Minneola', 'ac-repair']]);
  // A town page has no spoke to list: the town gate builds it once the facts arrive.
  const town = applyDecision({ proposal: open({ id: 'town:groveland', kind: 'town-facts', town: 'Groveland', service: undefined }), decision: 'asked', approved: [], now: NOW });
  assert.deepEqual([town.proposal.stage, town.approved], ['waiting', []]);
});

test('a page the client paused: Resume puts it back to waiting, Cancel ends it and takes it off the list', () => {
  const paused = open({ kind: 'ask-client', status: 'asked', stage: 'paused', stageAt: '2026-11-13T00:00:00.000Z', clientDecline: { at: 'x', reason: 'no' } });
  const listed = [{ town: 'Minneola', service: 'ac-repair', approvedAt: null }];
  const resumed = applyDecision({ proposal: paused, decision: 'resume', approved: [], now: NOW });
  assert.deepEqual([resumed.proposal.stage, resumed.proposal.stageAt], ['waiting', NOW.toISOString()]);
  assert.equal(resumed.approved.length, 1, 'listed again');
  const cancelled = applyDecision({ proposal: paused, decision: 'cancel', approved: listed, now: NOW });
  assert.deepEqual([cancelled.proposal.stage, cancelled.approved], ['cancelled', []]);
  assert.throws(() => applyDecision({ proposal: open(), decision: 'resume', approved: [] }), /isn’t paused/);
  assert.throws(() => applyDecision({ proposal: open({ status: 'asked', stage: 'waiting' }), decision: 'cancel', approved: [] }), /isn’t paused/);
});

test('stage mirrors the agency stageOf, and no reply in 14 days flags only an unanswered wait', () => {
  assert.equal(stageOf(open()), 'review');
  assert.equal(stageOf(open({ status: 'asked' })), 'waiting');
  assert.equal(stageOf(open({ status: 'approved', kind: 'fold' })), 'merged');
  assert.equal(stageOf(open({ status: 'approved' })), 'building');
  assert.equal(stageOf(open({ status: 'declined' })), 'not-now');
  const waiting = open({ status: 'asked', stage: 'waiting', stageAt: '2026-10-29T00:00:00.000Z' });
  assert.equal(noReplyIn14Days(waiting, null, NOW), true);
  assert.equal(noReplyIn14Days(waiting, { updatedAt: '2026-11-01T00:00:00.000Z' }, NOW), false, 'they started answering');
  assert.equal(noReplyIn14Days({ ...waiting, stageAt: '2026-11-05T00:00:00.000Z' }, null, NOW), false);
});

test('the approved list round-trips through its file', () => {
  const dir = mkdtempSync(join(tmpdir(), 'appr-'));
  try {
    assert.deepEqual(readApprovedSpokes(dir), []);
    writeApprovedSpokes(dir, [{ town: 'Minneola', service: 'ac-repair', approvedAt: 'x' }]);
    assert.deepEqual(readApprovedSpokes(dir), [{ town: 'Minneola', service: 'ac-repair', approvedAt: 'x' }]);
    assert.ok(readFileSync(join(dir, 'approved-spokes.json'), 'utf8').endsWith('\n'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

import { testFixtureProposal, isTestClient } from '../lib/search-approvals.js';

test('a seeded test proposal is for e2e test clients only, and is marked as a test', () => {
  assert.throws(() => testFixtureProposal({ slug: 'acme-air', town: 'Minneola', townSlug: 'minneola', service: 'ac-repair', env: {} }), /not a test client/);
  assert.equal(testFixtureProposal({ slug: 'copperline-e2e2', town: 'Minneola', townSlug: 'minneola', service: 'ac-repair', now: NOW, env: { SEARCH_SEED_TEST_SLUGS: 'copperline-e2e2' } }).id, 'spoke:minneola:ac-repair');
  const p = testFixtureProposal({ slug: '_e2e_test_starter', town: 'Minneola', townSlug: 'minneola', service: 'ac-repair', now: NOW });
  assert.equal(p.id, 'spoke:minneola:ac-repair');
  assert.equal(p.test, true);
  assert.match(p.evidence.queries[0].query, /^\(test\) /);
  // It is a proposal the real decide path accepts.
  assert.equal(applyDecision({ proposal: p, decision: 'approved', approved: [], now: NOW }).approved.length, 1);
});

test('the seed guard: _e2e_ fixtures, or a slug the test environment names; never a real client by accident', () => {
  // "e2e" inside a word is not a test marker: free2eat is a plausible real business.
  assert.equal(isTestClient('free2eat', {}), false);
  assert.equal(isTestClient('copperline-e2e2', {}), false, 'not without the test environment naming it');
  assert.equal(isTestClient('copperline-e2e2', { SEARCH_SEED_TEST_SLUGS: 'copperline-e2e2' }), true);
  assert.equal(isTestClient('copperline-e2e', { SEARCH_SEED_TEST_SLUGS: 'copperline-e2e2' }), false, 'exact names only');
  assert.equal(isTestClient('_e2e_test_starter', {}), true);
  assert.throws(() => testFixtureProposal({ slug: 'free2eat', town: 'Minneola', townSlug: 'minneola', service: 'ac-repair', env: {} }), /not a test client/);
});

import { factsNeeded } from '../lib/search-approvals.js';

test('facts needed: the same cases as the agency wizard (app/lib/page-additions.ts), so console and portal agree', () => {
  const ago = (d) => new Date(Date.parse('2026-11-20T12:00:00Z') - d * 86_400_000).toISOString();
  const profile = {
    updatedAt: ago(10), sharedFacts: { 'Minneola|ac-repair': 0 },
    towns: [{ name: 'Minneola', hub: true, qualifies: true, facts: 4 }, { name: 'Groveland', hub: false, qualifies: false, facts: 1, kinds: ['job'] }],
  };
  const sp = { town: 'Minneola', service: 'ac-repair' };
  const photo = (o = {}) => ({ town: 'Minneola', service: 'ac-repair', status: 'pending', ...o });
  const review = (o = {}) => ({ town: 'Minneola', service: 'ac-repair', status: 'pending', ...o });
  assert.equal(factsNeeded({ proposal: sp, profile, facts: { photos: [photo()], reviews: [] } }), 1);
  assert.equal(factsNeeded({ proposal: sp, profile, facts: { photos: [photo()], reviews: [review()] } }), 0);
  assert.equal(factsNeeded({ proposal: sp, profile, facts: { photos: [photo({ status: 'rejected' }), photo({ status: 'accepted', decidedAt: ago(1) })], reviews: [] } }), 1);
  assert.equal(factsNeeded({ proposal: sp, profile, facts: { photos: [photo({ status: 'accepted', decidedAt: ago(20) })], reviews: [] } }), 2);
  const gv = { town: 'Groveland' };
  const g = (o = {}) => ({ town: 'Groveland', service: null, status: 'pending', ...o });
  assert.equal(factsNeeded({ proposal: gv, profile, facts: { photos: [g(), g()], reviews: [] } }), 1);
  assert.equal(factsNeeded({ proposal: gv, profile, facts: { photos: [g()], reviews: [g()] } }), 0);
  assert.equal(factsNeeded({ proposal: sp, profile, facts: { photos: [photo({ town: 'Groveland' })], reviews: [] } }), 2);
});
