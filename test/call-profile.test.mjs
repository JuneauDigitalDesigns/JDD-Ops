/**
 * The call profile jdd-ops publishes for the agency's missed-call reconcile (lib/call-profile.js).
 *
 * The master base and the master hook come from the RECORDED master scenario (blueprint,
 * scenario, hook list), so "is this the master?" is answered against what Make actually returns,
 * not against ids written here. The rule being enforced is CLAUDE.md's "Never wire a client to a
 * master resource": `_e2e_test_growth` once ran entirely through the master base and hook, and a
 * replay through the master hook would write a client's call into the master log.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import { CALL_PROFILE_INDEX, callProfileKey } from '@jdd/schema';
import {
  buildCallProfile,
  callProfileRefusal,
  describeCallProfile,
  publishCallProfile,
  resolveMasterPostCall,
} from '../lib/call-profile.js';
import { accountScope } from '../lib/account-store.js';
import { loadFixture, masterBlueprint } from './helpers/fixtures.mjs';

/** Make's API for the three reads `resolveMasterPostCall` makes, answered from the recordings. */
function recordedMake() {
  const scenario = loadFixture('make/scenario.json');
  const hooks = loadFixture('make/hooks-list.json').hooks;
  return async (url) => {
    const json = (body) => ({ ok: true, status: 200, json: async () => body });
    if (url.endsWith('/blueprint')) return json(loadFixture('make/master-blueprint.json'));
    if (/\/scenarios\/\d+$/.test(url)) return json(scenario);
    const m = /\/hooks\/(\d+)$/.exec(url);
    if (m) return json({ hook: hooks.find((h) => String(h.id) === m[1]) });
    return { ok: false, status: 404, json: async () => ({}) };
  };
}

async function recordedMaster() {
  const prev = { k: process.env.MAKE_API_KEY, s: process.env.MAKE_POST_CALL_MASTER_SCENARIO_ID };
  process.env.MAKE_API_KEY = 'test-key';
  process.env.MAKE_POST_CALL_MASTER_SCENARIO_ID = String(loadFixture('make/scenario.json').scenario.id);
  try {
    return await resolveMasterPostCall({ fetchImpl: recordedMake() });
  } finally {
    if (prev.k === undefined) delete process.env.MAKE_API_KEY; else process.env.MAKE_API_KEY = prev.k;
    if (prev.s === undefined) delete process.env.MAKE_POST_CALL_MASTER_SCENARIO_ID; else process.env.MAKE_POST_CALL_MASTER_SCENARIO_ID = prev.s;
  }
}

/** An in-memory stand-in for the four Upstash calls the publisher makes. Not a vendor payload. */
function memoryRedis() {
  const kv = new Map();
  const sets = new Map();
  return {
    kv,
    sets,
    get: async (k) => (kv.has(k) ? structuredClone(kv.get(k)) : null),
    set: async (k, v) => void kv.set(k, structuredClone(v)),
    del: async (k) => void kv.delete(k),
    sadd: async (k, m) => void (sets.get(k) ?? sets.set(k, new Set()).get(k)).add(m),
    srem: async (k, m) => void sets.get(k)?.delete(m),
  };
}

const CLIENT_HOOK = 'https://hook.us2.make.com/' + 'c1ient0hook0e2e0'.repeat(2);
const env = (over = {}) => ({
  RETELL_AGENT_ID: 'agent_e2etestgrowth0001',
  AIRTABLE_BASE_ID: 'appE2EgrowthBase1',
  RETELL_POST_CALL_WEBHOOK_URL: CLIENT_HOOK,
  ...over,
});
const build = (over = {}, args = {}) =>
  buildCallProfile({ accountEmail: 'owner@example.com', siteSlug: '_e2e_test_growth', label: 'E2E Growth', env: env(over), ...args }).profile;

test('the recorded master resolves to a base and a hook', async () => {
  const { master, reason } = await recordedMaster();
  assert.equal(reason, null);
  assert.equal(master.masterBaseId, masterBlueprint().flow.find((m) => m.module.startsWith('airtable')).mapper.base);
  assert.ok(master.masterHookUrl);
});

test('a client on its own base and clone is publishable, and lands in the index', async () => {
  const { master } = await recordedMaster();
  const redis = memoryRedis();
  const profile = build();
  const res = await publishCallProfile(profile, { master, redis });
  assert.deepEqual(res, { written: true, reason: null, changed: true });
  const key = callProfileKey(accountScope('owner@example.com'), '_e2e_test_growth');
  assert.equal(redis.kv.get(key).hookUrl, CLIENT_HOOK);
  assert.ok(redis.sets.get(CALL_PROFILE_INDEX).has(key));
});

test('the MASTER base is refused, and nothing is written', async () => {
  const { master } = await recordedMaster();
  const redis = memoryRedis();
  const res = await publishCallProfile(build({ AIRTABLE_BASE_ID: master.masterBaseId }), { master, redis });
  assert.equal(res.written, false);
  assert.match(res.reason, /MASTER base/);
  assert.equal(redis.kv.size, 0);
  assert.equal(redis.sets.size, 0);
});

test("the MASTER scenario's hook is refused, and nothing is written", async () => {
  // How _e2e_test_growth was wired until 2026-11: its agent posted to the master's own hook.
  const { master } = await recordedMaster();
  const redis = memoryRedis();
  const res = await publishCallProfile(build({ RETELL_POST_CALL_WEBHOOK_URL: master.masterHookUrl }), { master, redis });
  assert.equal(res.written, false);
  assert.match(res.reason, /MASTER scenario's hook/);
  assert.equal(redis.kv.size, 0);
});

test('an unresolved master refuses everything: could not check is not a pass', async () => {
  const redis = memoryRedis();
  for (const master of [null, { masterBaseId: 'appX', masterHookUrl: null }, { masterBaseId: null, masterHookUrl: CLIENT_HOOK }]) {
    const res = await publishCallProfile(build(), { master, redis });
    assert.equal(res.written, false);
    assert.match(res.reason, /cannot be ruled out/);
  }
  assert.equal(redis.kv.size, 0);
});

test('the hook URL never appears in a description or a refusal', async () => {
  const { master } = await recordedMaster();
  const tail = CLIENT_HOOK.split('/').pop();
  assert.ok(!describeCallProfile(build()).includes(tail));
  assert.match(describeCallProfile(build()), /hook on hook\.us2\.make\.com/);
  const refusal = callProfileRefusal(build({ RETELL_POST_CALL_WEBHOOK_URL: master.masterHookUrl }), master);
  assert.ok(!refusal.includes(master.masterHookUrl));
  assert.ok(!refusal.includes(master.masterHookUrl.split('/').pop()));
});

test('enterprise sites carry the Site value their clone writes', () => {
  const p = buildCallProfile({ accountEmail: 'o@example.com', siteSlug: 'acme-2', label: 'Acme East', env: env(), siteColumn: 'acme-2' }).profile;
  assert.equal(p.siteColumn, 'acme-2');
  assert.equal(build().siteColumn, null);
});

test('a web-only site, or one not wired yet, has no profile and says why', () => {
  assert.match(buildCallProfile({ accountEmail: 'o@example.com', siteSlug: 's', env: env(), webOnly: true }).reason, /web-only/);
  assert.match(buildCallProfile({ accountEmail: 'o@example.com', siteSlug: 's', env: env({ RETELL_POST_CALL_WEBHOOK_URL: '' }) }).reason, /RETELL_POST_CALL_WEBHOOK_URL unset/);
  assert.match(buildCallProfile({ accountEmail: '', siteSlug: 's', env: env() }).reason, /no portal account/);
});

test('a preview writes nothing and reports whether a publish would change anything', async () => {
  const { master } = await recordedMaster();
  const redis = memoryRedis();
  assert.deepEqual(await publishCallProfile(build(), { master, redis, dryRun: true }), { written: false, reason: 'preview', changed: true });
  assert.equal(redis.kv.size, 0);
  await publishCallProfile(build(), { master, redis });
  const later = buildCallProfile({ accountEmail: 'owner@example.com', siteSlug: '_e2e_test_growth', label: 'E2E Growth', env: env(), now: new Date(Date.now() + 60_000) }).profile;
  assert.equal((await publishCallProfile(later, { master, redis, dryRun: true })).changed, false);
});
