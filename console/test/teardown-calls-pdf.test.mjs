/**
 * The teardown saves the client's calls PDF before it deletes anything (2026-12-23).
 *
 * The terms promise every leaver that PDF, and for a trial or refund leaver it is all they get.
 * The teardown used to delete the call log and the inquiries without making one. The real route,
 * the real archive on disk and the real PDF; every vendor is a double that records what it was
 * asked to delete.
 */
import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const OPS_ROOT = resolve(import.meta.dirname, '../..');
const work = mkdtempSync(join(tmpdir(), 'jdd-teardown-'));
const started = process.cwd();
after(() => {
  process.chdir(started);
  rmSync(work, { recursive: true, force: true });
});

register('./helpers/stub-libs.mjs', import.meta.url, {
  data: {
    paths: ['opsRoot', 'clientsDir', 'clientDir'],
    clients: ['getClientContext', 'getClientCached', 'siteDirFor'],
    intake: ['readEnvLocal'],
    opsSecrets: ['loadVercelCredentials', 'loadRetellApiKey', 'loadGithubToken', 'loadMakeApiKey', 'loadTeardownCredentials', 'loadKvCredentials'],
    teardownOps: ['loadTeardownOps'],
    accountStore: ['detachSiteFromAccount', 'getAccount'],
    clientRecord: ['deleteClientRecord', 'getClientRecordBySlug'],
    leadFiles: ['purgeLeadFiles'],
    reconcileStore: ['clearReconcileState'],
    state: ['deleteClientState'],
    audit: ['appendAudit'],
    teardownPlan: ['buildTeardownPlan', 'readAllEnvLocalVerbatim'],
    a2pTeardown: ['a2pTeardownCreds', 'loadA2pTeardown'],
    searchConsole: ['leaveSearchConsoleProperty'],
  },
});

const SLUG = 'acme-air';
const BASE = 'appAbCdEfGhIjKlMn';
/** Everything anybody asked a vendor to delete, in order. */
let deleted;
/** Which step's delete fails. */
let failing;
let airtable;
let account;
const realFetch = globalThis.fetch;

const gone = (resource) => async () => {
  deleted.push(resource);
  return { resource, target: SLUG, outcome: failing === resource ? 'failed' : 'deleted', durationMs: 1 };
};
const ops = new Proxy({}, { get: (_t, name) => (name === 'then' ? undefined : gone(String(name))) });
const env = { AIRTABLE_BASE_ID: BASE, LEAD_INGEST_TOKEN: 'tok' };
let ctx;
let plan;

globalThis.__stubs = {
  paths: { opsRoot: () => OPS_ROOT, clientsDir: () => join(work, 'clients'), clientDir: (s) => join(work, 'clients', s) },
  clients: { getClientContext: async () => ctx },
  opsSecrets: {
    loadVercelCredentials: () => true,
    loadRetellApiKey: () => 'k',
    loadGithubToken: () => 'k',
    loadMakeApiKey: () => 'k',
    loadTeardownCredentials: () => ({ twilioAccountSid: 'AC', twilioAuthToken: 't', airtableApiKey: 'pat', clerkSecretKey: 'sk' }),
    loadKvCredentials: () => {},
  },
  teardownOps: { loadTeardownOps: async () => ops },
  accountStore: { detachSiteFromAccount: async () => deleted.push('detach'), getAccount: async () => account() },
  clientRecord: { deleteClientRecord: async () => deleted.push('record'), getClientRecordBySlug: async () => null },
  leadFiles: { purgeLeadFiles: () => 0 },
  reconcileStore: { clearReconcileState: async () => {} },
  state: { deleteClientState: () => {} },
  audit: { appendAudit: () => {} },
  teardownPlan: { buildTeardownPlan: async () => plan, readAllEnvLocalVerbatim: () => ({}) },
  a2pTeardown: { a2pTeardownCreds: () => ({}), loadA2pTeardown: async () => ({ detachA2pNumber: gone('a2pNumber'), teardownA2pRegistration: async () => ({ steps: [] }) }) },
  searchConsole: { leaveSearchConsoleProperty: gone('gsc') },
};

const { POST } = await import('../src/app/api/manage/teardown/route.ts');
const pdfRoute = await import('../src/app/api/manage/archive/[id]/calls-pdf/route.ts');
const { readArchiveRecord } = await import('../src/lib/archive.ts');

beforeEach(() => {
  process.chdir(work);
  deleted = [];
  failing = null;
  rmSync(join(work, 'clients'), { recursive: true, force: true });
  mkdirSync(join(work, 'clients', SLUG), { recursive: true });
  writeFileSync(join(work, 'clients', SLUG, 'site.ts'), 'export const CONTENT = {}');
  Object.assign(process.env, { KV_REST_API_URL: 'https://kv.test', KV_REST_API_TOKEN: 't' });
  account = () => ({ sites: [{ slug: SLUG }] });
  ctx = { slug: SLUG, brandName: 'Acme Air', plan: 'starter', isEnterprise: false, isWebOnly: false, schemaPath: '', sites: [{ slug: SLUG, env }] };
  plan = {
    previewHash: 'h1',
    hasVerifiedCustomDomain: false,
    leftBehind: [],
    portal: { configured: true, email: 'a@acme.test', clerkUserId: 'user_1', clerkResolvedBy: 'env' },
    airtable: { baseId: BASE, baseName: 'Acme', exists: true, sharedWith: [] },
    sites: [{ siteSlug: SLUG, brandName: 'Acme Air', github: { repo: SLUG }, vercel: { projectName: SLUG, domains: [] }, twilio: { number: '+14075550100' }, retell: { agentId: 'a', llmId: 'l' }, make: { scenarioId: '1', webhookUrl: null }, searchConsole: { properties: [] } }],
  };
  airtable = () => Response.json({ records: [{ id: 'rec1', fields: { 'Caller name': 'Ann' } }] });
  globalThis.fetch = async (url) => {
    if (String(url).startsWith('https://api.airtable.com/')) return airtable(String(url));
    assert.ok(String(url).startsWith('https://kv.test/'), `unexpected request: ${url}`);
    return Response.json({ result: String(url).includes('/zrange/') ? [] : null });
  };
});
after(() => (globalThis.fetch = realFetch));

async function teardown(extra = {}) {
  const res = await POST(new Request('http://127.0.0.1/', { method: 'POST', body: JSON.stringify({ slug: SLUG, confirmSlug: SLUG, previewHash: 'h1', ...extra }) }));
  assert.equal(res.status, 200, await res.clone().text());
  const events = (await res.text()).trim().split('\n').map((l) => JSON.parse(l));
  return { ...events.at(-1), record: readArchiveRecord(events.at(-1).archiveId), log: events.filter((e) => e.type === 'log').map((e) => e.line).join('\n') };
}
const pdfOf = (id) => pdfRoute.GET(new Request('http://127.0.0.1/'), { params: { id } });

test('the PDF is saved before the first deletion, and can be downloaded after everything is gone', async () => {
  airtable = () => {
    assert.deepEqual(deleted, [], 'the calls are read before anything is deleted');
    return Response.json({ records: [{ id: 'rec1', fields: { 'Caller name': 'Ann' } }] });
  };
  const run = await teardown();
  assert.equal(run.status, 'complete', run.log);
  assert.ok(deleted.includes('deleteAirtableBase') && deleted.includes('purgePortalSiteData'));
  assert.deepEqual([run.record.receipt.steps[0].resource, run.record.receipt.steps[0].outcome], ['calls.pdf', 'saved']);
  assert.equal(run.record.callsPdf.calls, 1);
  const res = await pdfOf(run.archiveId);
  assert.equal(res.headers.get('content-type'), 'application/pdf');
  assert.match(res.headers.get('content-disposition'), /filename="acme-air-calls\.pdf"/);
  assert.equal(Buffer.from(await res.arrayBuffer()).subarray(0, 5).toString(), '%PDF-');
});

test('if the PDF fails, nothing at all is deleted, and the client folder stays', async () => {
  for (const [what, breakIt] of [
    ['the call log', () => (airtable = () => Response.json({ error: 'down' }, { status: 500 }))],
    ['the portal account', () => (account = () => { throw new Error('KV down'); })],
  ]) {
    breakIt();
    const run = await teardown();
    assert.deepEqual(deleted, [], what);
    assert.deepEqual([run.code, run.status, run.record.resumable], [1, 'partial', true], what);
    assert.equal(run.record.callsPdf, undefined, what);
    assert.ok(existsSync(join(work, 'clients', SLUG, 'site.ts')), what);
    assert.match(run.log, /Nothing was deleted, because the calls PDF could not be saved\./);
  }
});

test('trying again after that failure makes the PDF, then goes ahead', async () => {
  airtable = () => new Response('{}', { status: 500 });
  const first = await teardown();
  airtable = () => Response.json({ records: [{ id: 'rec1', fields: {} }] });
  const second = await teardown({ resumeId: first.archiveId });
  assert.equal(second.status, 'complete', second.log);
  assert.equal(second.record.callsPdf.calls, 1);
});

test('a run resumed after the base is gone keeps the PDF it already saved', async () => {
  failing = 'deleteGitHubRepo';
  const first = await teardown();
  assert.equal(first.status, 'partial');
  const before = Buffer.from(await (await pdfOf(first.archiveId)).arrayBuffer());
  failing = null;
  airtable = () => assert.fail('the base is gone: it must not be read again');
  const second = await teardown({ resumeId: first.archiveId });
  assert.equal(second.status, 'complete', second.log);
  assert.deepEqual(Buffer.from(await (await pdfOf(first.archiveId)).arrayBuffer()), before);
});

test('calls from before a move down to the website plan are in the PDF', async () => {
  ctx = { ...ctx, plan: 'website', isWebOnly: true, sites: [{ slug: SLUG, env: { LEAD_INGEST_TOKEN: 'tok' } }] };
  plan.airtable = { baseId: null, baseName: null, exists: null, sharedWith: [] };
  account = () => ({ sites: [{ slug: SLUG, callHistory: { airtableBaseId: BASE } }] });
  assert.equal((await teardown()).record.callsPdf.calls, 1);
});

test('deleting the PDF removes the file for good, and says when', async () => {
  const run = await teardown();
  const params = { params: { id: run.archiveId } };
  assert.equal((await pdfRoute.DELETE(new Request('http://127.0.0.1/'), params)).status, 200);
  assert.equal((await pdfOf(run.archiveId)).status, 404);
  assert.ok(readArchiveRecord(run.archiveId).callsPdf.deletedAt);
  assert.equal((await pdfRoute.DELETE(new Request('http://127.0.0.1/'), params)).status, 404);
});
