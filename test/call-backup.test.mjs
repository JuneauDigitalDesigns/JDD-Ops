/**
 * What rings when a client's site is down (lib/call-backup.js), and Retell's list endpoints.
 *
 * Until 2026-12-10 no number had a fallback: with the site down, Twilio hung up on the caller.
 *
 * Twilio is the double here: an in-memory account that keeps numbers and flows and answers as the
 * REST API does. `callBackupDefinition`'s shape was accepted by Twilio's own validator
 * (POST /v2/Flows/Validate, 2026-12-10), which also refused it with `to` missing.
 */
import test, { beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  BACKUP_RING_SECONDS,
  CALL_BACKUP_PREFIX,
  callBackupDefinition,
  callBackupUrl,
  ensureCallBackup,
  probeCallBackup,
  removeCallBackupFlow,
} from '../lib/call-backup.js';
import { listCalls, listVoiceAgents } from '../lib/retell-list.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const AC = 'AC' + 'a'.repeat(32);
const NUMBER = '+14075550100';
const OWNER = '+14075550199';
const args = (over = {}) => ({ accountSid: AC, authToken: 'secret-token', siteSlug: 'acme', phoneNumber: NUMBER, ownerPhone: OWNER, ...over });

let account;
const realFetch = globalThis.fetch;

beforeEach(() => {
  account = {
    numbers: [{ sid: 'PN1', phone_number: NUMBER, voice_url: 'https://acme.vercel.app/api/voice', voice_fallback_url: '' }],
    flows: [],
    writes: [],
    urls: [],
    fail: null,
  };
  let made = 0;
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    const method = init.method ?? 'GET';
    account.urls.push(url.href);
    if (account.fail) return Response.json({ message: account.fail }, { status: 500 });
    const form = init.body instanceof URLSearchParams ? Object.fromEntries(init.body) : null;
    if (method !== 'GET') account.writes.push({ method, path: url.pathname, form });

    if (url.pathname.endsWith('/IncomingPhoneNumbers.json')) {
      return Response.json({ incoming_phone_numbers: account.numbers.filter((n) => n.phone_number === url.searchParams.get('PhoneNumber')) });
    }
    const pn = /IncomingPhoneNumbers\/(PN\w+)\.json$/.exec(url.pathname);
    if (pn) {
      const n = account.numbers.find((x) => x.sid === pn[1]);
      if (!account.dropWrites) Object.assign(n, { voice_fallback_url: form.VoiceFallbackUrl, voice_fallback_method: form.VoiceFallbackMethod });
      return Response.json(n);
    }
    if (url.pathname === '/v2/Flows') {
      if (method === 'GET') return Response.json({ flows: account.flows.map(({ definition, ...f }) => f), meta: { next_page_url: null } });
      const flow = { sid: 'FW' + String(++made).padStart(32, '0'), friendly_name: form.FriendlyName, status: form.Status, definition: JSON.parse(form.Definition) };
      account.flows.push(flow);
      return Response.json(flow, { status: 201 });
    }
    const fw = /^\/v2\/Flows\/(FW\w+)$/.exec(url.pathname);
    if (fw) {
      const flow = account.flows.find((x) => x.sid === fw[1]);
      if (!flow) return Response.json({ message: 'not found' }, { status: 404 });
      if (method === 'DELETE') {
        account.flows = account.flows.filter((x) => x !== flow);
        return new Response(null, { status: 204 });
      }
      if (method === 'POST') Object.assign(flow, { friendly_name: form.FriendlyName, status: form.Status, definition: JSON.parse(form.Definition) });
      return Response.json(flow);
    }
    throw new Error(`unexpected ${method} ${url.pathname}`);
  };
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

const rings = () => account.flows[0].definition.states.find((s) => s.type === 'connect-call-to').properties;

test('a number with no fallback gets one that rings the owner', async () => {
  assert.equal((await probeCallBackup(args())).state, 'none');
  const r = await ensureCallBackup(args());
  assert.equal(r.ok, true, r.reason);
  assert.equal(account.numbers[0].voice_fallback_url, callBackupUrl(AC, account.flows[0].sid));
  assert.equal(account.numbers[0].voice_fallback_method, 'POST');
  assert.deepEqual([rings().to, rings().caller_id, rings().timeout], [OWNER, NUMBER, BACKUP_RING_SECONDS]);
  assert.equal((await probeCallBackup(args())).state, 'ok');
});

test('running it again changes nothing', async () => {
  await ensureCallBackup(args());
  account.writes = [];
  const r = await ensureCallBackup(args());
  assert.deepEqual([r.ok, r.noop], [true, true]);
  assert.deepEqual(account.writes, []);
});

test("the owner's new phone updates the same flow, never makes a second", async () => {
  await ensureCallBackup(args());
  const moved = args({ ownerPhone: '(407) 555-0142' });
  assert.equal((await probeCallBackup(moved)).state, 'stale');
  assert.equal((await ensureCallBackup(moved)).ok, true);
  assert.equal(account.flows.length, 1);
  assert.equal(rings().to, '+14075550142');
});

test('an interrupted run picks its flow back up by name', async () => {
  await ensureCallBackup(args());
  account.numbers[0].voice_fallback_url = '';
  assert.equal((await ensureCallBackup(args())).ok, true);
  assert.equal(account.flows.length, 1);
});

test('a fallback somebody else set is left alone', async () => {
  account.numbers[0].voice_fallback_url = 'https://example.com/hold-music';
  assert.equal((await probeCallBackup(args())).state, 'other');
  const r = await ensureCallBackup(args());
  assert.equal(r.ok, false);
  assert.deepEqual(account.writes, []);
});

test('it refuses what would ring the wrong thing, and writes nothing', async () => {
  // The number forwarding to itself, a number that takes no calls (JDD's texting number), no owner.
  for (const over of [{ ownerPhone: NUMBER }, { ownerPhone: '' }, { phoneNumber: '' }, { phoneNumber: '+14075550177' }]) {
    assert.equal((await ensureCallBackup(args(over))).ok, false, JSON.stringify(over));
  }
  account.numbers[0].voice_url = '';
  assert.equal((await ensureCallBackup(args())).ok, false);
  assert.deepEqual(account.writes, []);
});

test('a write Twilio dropped is reported, not assumed', async () => {
  account.dropWrites = true;
  const r = await ensureCallBackup(args());
  assert.equal(r.ok, false);
  assert.match(r.reason, /Read back/);
});

test('a vendor error is an answer, never a throw, and never shows the token', async () => {
  account.fail = 'boom';
  assert.equal((await probeCallBackup(args())).state, null);
  const r = await ensureCallBackup(args());
  assert.equal(r.ok, false);
  assert.doesNotMatch(JSON.stringify(r), /secret-token/);
});

test("the owner's number is never in a URL", async () => {
  await ensureCallBackup(args());
  for (const url of account.urls) assert.doesNotMatch(url, /5550199/);
  assert.doesNotMatch(account.numbers[0].voice_fallback_url, /5550199/);
});

test('releasing a number deletes its own flow and nobody else’s', async () => {
  await ensureCallBackup(args());
  const url = account.numbers[0].voice_fallback_url;
  account.flows.push({ sid: 'FW' + 'f'.repeat(32), friendly_name: 'Hold music', status: 'published', definition: {} });
  assert.equal(await removeCallBackupFlow({ accountSid: AC, authToken: 't', fallbackUrl: callBackupUrl(AC, 'FW' + 'f'.repeat(32)) }), false);
  assert.equal(await removeCallBackupFlow({ accountSid: AC, authToken: 't', fallbackUrl: url }), true);
  assert.deepEqual(account.flows.map((f) => f.friendly_name), ['Hold music']);
  assert.equal(await removeCallBackupFlow({ accountSid: AC, authToken: 't', fallbackUrl: null }), false);
});

test('onboarding backs the number up on every run, reused number included', () => {
  const src = readFileSync(resolve(ROOT, 'onboard.js'), 'utf8').replace(/\r\n/g, '\n');
  assert.match(src, /twilioNumber = await provisionTwilioNumber\(site, siteSlug, clientDir\);\n\s+await backUpTwilioNumber\(siteSlug, clientDir, twilioNumber\);/);
  const teardown = readFileSync(resolve(ROOT, 'lib/teardown-ops.js'), 'utf8');
  assert.match(teardown, /removeCallBackupFlow\(\{ accountSid, authToken, fallbackUrl \}\)/);
  assert.ok(CALL_BACKUP_PREFIX.length > 5);
  assert.equal(callBackupDefinition({ phoneNumber: NUMBER, ownerPhone: OWNER }).initial_state, 'Trigger');
});

/* ── Retell's list endpoints ──────────────────────────────────────────────── */

test('nothing calls a Retell list endpoint Retell has retired', () => {
  const files = ['scripts/refresh-fixtures.js', 'scripts/backfill-agent-limits.js', 'console/src/app/api/orphans/route.ts', 'lib/reconcile-probes.js', 'onboard.js'];
  for (const f of files) {
    assert.doesNotMatch(readFileSync(resolve(ROOT, f), 'utf8'), /retellai\.com\/(list-agents|v2\/list-calls|list-calls|list-phone-numbers)|RETELL_API\}\/(list-agents|v2\/list-calls)/, f);
  }
});

test('the list reads every page, and an answer it does not know is an error', async () => {
  const bodies = [];
  let answer = (b) => (b.pagination_key ? { items: [{ agent_id: 'b' }], has_more: false } : { items: [{ agent_id: 'a' }], has_more: true, pagination_key: 'p2' });
  globalThis.fetch = async (url, init) => {
    bodies.push([new URL(url).pathname, init.method, JSON.parse(init.body)]);
    const out = answer(JSON.parse(init.body));
    return out instanceof Response ? out : Response.json(out);
  };
  assert.deepEqual((await listVoiceAgents('k')).map((a) => a.agent_id), ['a', 'b']);
  assert.deepEqual(bodies.map(([p, m]) => `${m} ${p}`), ['POST /v2/list-agents', 'POST /v2/list-agents']);

  answer = () => [{ agent_id: 'a' }]; // the old bare array must not read as "no agents"
  await assert.rejects(listVoiceAgents('k'), /no items list/);
  answer = () => ({ items: [], has_more: true });
  await assert.rejects(listCalls('k'), /no pagination_key/);
  answer = () => Response.json({ message: 'Deprecated API usage is no longer supported' }, { status: 400 });
  await assert.rejects(listCalls('k'), /returned 400/);
});
