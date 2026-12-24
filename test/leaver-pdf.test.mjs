/**
 * The calls PDF every leaver is owed (Terms 9.3 and 9.8). Until 2026-12-23 the teardown deleted the
 * call log and the inquiries without ever making it. This is the gathering half: what goes in, what
 * may be left out, and that anything unreadable stops it. The teardown's half is in
 * console/test/teardown-calls-pdf.test.mjs.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument } from 'pdf-lib';
import { buildLeaverPdf } from '../lib/exit/leaver-pdf.js';

const BASE = 'appAbCdEfGhIjKlMn';
const call = (name, site) => ({ id: `rec${name}`, fields: { Date: '2026-12-01T15:00:00.000Z', 'Caller name': name, 'Call type': 'inbound', ...(site ? { Site: site } : {}) } });
const lead = (id) => JSON.stringify({ leadId: id, slug: 'acme', name: `Lead ${id}`, phone: null, phoneRaw: null, email: null, message: 'Hi', fields: {}, createdAt: '2026-12-02T15:00:00.000Z', readAt: null, source: 'web-form', callbackPlaced: false });

/** Airtable and KV, one answer each. `leadsBySlug` maps a site to its lead ids. */
function world({ calls = [], airtableStatus = 200, leadsBySlug = {}, kvStatus = 200 } = {}) {
  const asked = [];
  const fetchImpl = async (url) => {
    asked.push(String(url));
    if (String(url).startsWith('https://api.airtable.com/')) {
      return airtableStatus === 200 ? Response.json({ records: calls }) : Response.json({ error: 'NOT_FOUND' }, { status: airtableStatus });
    }
    if (kvStatus !== 200) return Response.json({ error: 'down' }, { status: kvStatus });
    const [cmd, ...keys] = decodeURIComponent(new URL(url).pathname).slice(1).split('/');
    if (cmd === 'zrange') return Response.json({ result: leadsBySlug[keys[0].split(':').at(-1)] ?? [] });
    if (cmd === 'mget') return Response.json({ result: keys.map((k) => lead(k.split(':').at(-1))) });
    return Response.json({ result: null });
  };
  return { fetchImpl, asked };
}
const site = (over = {}) => ({ slug: 'acme', name: 'Acme Air', siteTag: null, baseId: BASE, accountEmail: 'a@acme.test', ingestToken: null, ...over });
const build = (w, over = {}) => buildLeaverPdf({ brandName: 'Acme Air', sites: [site()], airtableApiKey: 'pat', kvUrl: 'https://kv.test', kvToken: 't', fetchImpl: w.fetchImpl, ...over });

test('counts what it saved, in a real PDF', async () => {
  const pdf = await build(world({ calls: [call('Ann'), call('Ben')], leadsBySlug: { acme: ['1', '2', '3'] } }));
  assert.deepEqual([pdf.calls, pdf.inquiries, pdf.notes], [2, 3, []]);
  assert.equal((await PDFDocument.load(pdf.bytes)).getTitle(), 'Acme Air: call log and web inquiries');
});

test('anything it cannot read throws, so the teardown stops', async () => {
  await assert.rejects(build(world({ airtableStatus: 500 })), /Airtable returned 500/);
  await assert.rejects(build(world({ kvStatus: 500 })), /KV .* returned 500/);
  // A base we merely can't open is not a base that is gone.
  await assert.rejects(build(world({ airtableStatus: 403 }), { baseExists: true }), /Airtable returned 403/);
  await assert.rejects(build(world({ airtableStatus: 404 }), { baseExists: null }), /Airtable returned 404/);
});

test('a base an earlier run already deleted does not block the rest, and the log says so', async () => {
  const pdf = await build(world({ airtableStatus: 404, leadsBySlug: { acme: ['1'] } }), { baseExists: false });
  assert.deepEqual([pdf.calls, pdf.inquiries], [0, 1]);
  assert.match(pdf.notes.join('\n'), /no longer exists/);
});

test("a shared base is never read: another client's callers must not reach this one", async () => {
  const w = world({ calls: [call('Someone elses customer')] });
  const pdf = await build(w, { sharedWith: ['other-client'] });
  assert.equal(pdf.calls, 0);
  assert.ok(!w.asked.some((u) => u.includes('airtable')), 'not even asked for');
  assert.match(pdf.notes.join('\n'), /also used by other-client/);
});

test('a website-only client gets a PDF that never mentions calls', async () => {
  const w = world({ leadsBySlug: { acme: ['1'] } });
  const pdf = await build(w, { sites: [site({ baseId: null })] });
  assert.equal((await PDFDocument.load(pdf.bytes)).getTitle(), 'Acme Air: web inquiries');
  assert.ok(!w.asked.some((u) => u.includes('airtable')));
});

test('enterprise: one base read once, every call kept, each site its own inquiries', async () => {
  const w = world({ calls: [call('N', 'North'), call('S', 'South'), call('Blank')], leadsBySlug: { n: ['1'], s: ['2', '3'] } });
  const pdf = await build(w, { sites: [site({ slug: 'n', name: 'North', siteTag: 'North' }), site({ slug: 's', name: 'South', siteTag: 'South' })] });
  assert.deepEqual([pdf.calls, pdf.inquiries], [3, 3]);
  assert.equal(w.asked.filter((u) => u.includes('airtable')).length, 1);
});

test('a client that never had a portal has no inquiries to lose', async () => {
  const pdf = await build(world({ calls: [call('Ann')] }), { sites: [site({ accountEmail: null })] });
  assert.equal(pdf.calls, 1);
  assert.match(pdf.notes.join('\n'), /no inquiries to save/);
});
