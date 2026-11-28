// The call log and web inquiries PDF a departing client receives (lib/exit/exit-pdf.js).
//
// What each test pins, and the failure it would have caught:
//   - the console's call-log reader stops at 100 rows; an exit copying it would hand a busy client
//     a partial log, then delete the base. Paging must run to the last offset;
//   - recordings and SMS consent must never reach the PDF; they are not even requested;
//   - the leads are read under the scope the agency filed them under (the ingest token first), the
//     same rule teardown's purge uses, so the PDF holds exactly what is later deleted;
//   - a character Helvetica can't draw (an emoji in a summary) must not crash the export.
//
// The Airtable and KV responses are built in the shape the live APIs return, with field names
// taken from lib/call-log-fields.js. TODO with the orchestrator's OK: replace them with a page
// recorded from `_e2e_test_growth`'s base (scrubbed), as fixtures:refresh does for the schema.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PDFDocument, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { CALL_LOG_FIELDS } from '../lib/call-log-fields.js';
import { accountScope } from '../lib/account-store.js';
import {
  EXPORTED_CALL_FIELDS,
  WITHHELD_CALL_FIELDS,
  formatLength,
  groupCallsBySite,
  readCallLog,
  readWebLeads,
  renderExitPdf,
} from '../lib/exit/exit-pdf.js';

const BASE = 'appAbCdEfGhIjKlMn';

function airtableRecord(i, extra = {}) {
  return {
    id: `rec${String(i).padStart(14, '0')}`,
    createdTime: '2026-11-01T00:00:00.000Z',
    fields: {
      Date: new Date(Date.UTC(2026, 9, 1, 14, 0, i)).toISOString(),
      'Caller name': `Caller ${i}`,
      'Caller number': '+14075550111',
      'Callback number': i === 1 ? '+13215550122' : '+14075550111',
      Summary: `Needs a quote for job ${i}.`,
      'Duration (seconds)': 75 + i,
      'Call type': i % 2 ? 'inbound' : 'outbound',
      Priority: i === 3 ? 'emergency' : 'callback',
      ...extra,
    },
  };
}

/** A fake Airtable that serves `total` rows in pages of 100 and records every URL asked for. */
function fakeAirtable(total, { rejectSite = false, throttleFirst = false } = {}) {
  const urls = [];
  let throttled = false;
  const fetchImpl = async (url) => {
    urls.push(url);
    const u = new URL(url);
    if (throttleFirst && !throttled) {
      throttled = true;
      return new Response(JSON.stringify({ errors: [{ error: 'RATE_LIMIT_REACHED' }] }), { status: 429 });
    }
    if (rejectSite && u.searchParams.getAll('fields[]').includes('Site')) {
      return new Response(JSON.stringify({ error: { type: 'UNKNOWN_FIELD_NAME', message: 'Unknown field name: "Site"' } }), { status: 422 });
    }
    const start = Number(u.searchParams.get('offset') ?? 0);
    const records = [];
    for (let i = start; i < Math.min(start + 100, total); i++) records.push(airtableRecord(i));
    const body = { records };
    if (start + 100 < total) body.offset = String(start + 100);
    return new Response(JSON.stringify(body), { status: 200 });
  };
  return { fetchImpl, urls };
}

test('the PDF reads only columns the base actually has, and never the recording or consent', () => {
  const names = new Set(CALL_LOG_FIELDS.map((f) => f.name));
  for (const n of Object.values(EXPORTED_CALL_FIELDS)) assert.ok(names.has(n), `${n} is a Call Log column`);
  for (const n of WITHHELD_CALL_FIELDS) {
    assert.ok(names.has(n), `${n} is a Call Log column`);
    assert.ok(!Object.values(EXPORTED_CALL_FIELDS).includes(n), `${n} must not be exported`);
  }
});

test('reads the whole call log, past 100 rows, oldest first, asking only for exported columns', async () => {
  const { fetchImpl, urls } = fakeAirtable(250, { throttleFirst: true });
  const rows = await readCallLog({ apiKey: 'pat_x', baseId: BASE, fetchImpl, pause: async () => {} });
  assert.equal(rows.length, 250);
  assert.equal(rows[0].callerName, 'Caller 0');
  assert.equal(rows[249].callerName, 'Caller 249');
  assert.equal(urls.length, 4, 'one throttled retry, then three pages');
  const u = new URL(urls[1]);
  assert.equal(decodeURIComponent(u.pathname), `/v0/${BASE}/Call Log`);
  assert.equal(u.searchParams.get('sort[0][field]'), 'Date');
  assert.equal(u.searchParams.get('sort[0][direction]'), 'asc');
  const asked = u.searchParams.getAll('fields[]');
  for (const n of WITHHELD_CALL_FIELDS) assert.ok(!asked.includes(n), `${n} must not be requested`);
  assert.equal(new URL(urls[2]).searchParams.get('offset'), '100');
  assert.equal(new URL(urls[3]).searchParams.get('offset'), '200');
});

test('a base without a Site column (every non-enterprise base) is read without it', async () => {
  const { fetchImpl, urls } = fakeAirtable(3, { rejectSite: true });
  const rows = await readCallLog({ apiKey: 'pat_x', baseId: BASE, fetchImpl });
  assert.equal(rows.length, 3);
  assert.ok(!new URL(urls.at(-1)).searchParams.getAll('fields[]').includes('Site'));
});

test('a failed read throws instead of returning a partial log', async () => {
  let n = 0;
  const fetchImpl = async () => {
    n += 1;
    if (n === 1) return new Response(JSON.stringify({ records: [airtableRecord(0)], offset: '100' }), { status: 200 });
    return new Response(JSON.stringify({ error: { type: 'SERVER_ERROR' } }), { status: 500 });
  };
  await assert.rejects(readCallLog({ apiKey: 'pat_x', baseId: BASE, fetchImpl }), /Airtable returned 500/);
  await assert.rejects(readCallLog({ apiKey: '', baseId: BASE, fetchImpl }), /AIRTABLE_API_KEY not set/);
  await assert.rejects(readCallLog({ apiKey: 'x', baseId: 'appMaster', fetchImpl }), /not an Airtable base id/);
});

/** A fake Upstash REST endpoint over a plain map; sorted sets are arrays in score order. */
function fakeKv(store) {
  const calls = [];
  const fetchImpl = async (url) => {
    const parts = new URL(url).pathname.split('/').filter(Boolean).map(decodeURIComponent);
    const [cmd, ...args] = parts;
    calls.push([cmd, ...args]);
    let result = null;
    if (cmd === 'get') result = store[args[0]] ?? null;
    else if (cmd === 'zrange') result = store[args[0]] ?? [];
    else if (cmd === 'mget') result = args.map((k) => store[k] ?? null);
    else return new Response(JSON.stringify({ error: `unexpected ${cmd}` }), { status: 400 });
    return new Response(JSON.stringify({ result }), { status: 200 });
  };
  return { fetchImpl, calls };
}

function webLead(id, createdAt, extra = {}) {
  return JSON.stringify({
    leadId: id,
    slug: 'acme',
    name: 'Pat Lee',
    phone: '+14075550133',
    phoneRaw: '407 555 0133',
    email: 'pat@example.test',
    message: 'Need a new AC unit.',
    fields: { consent: '{"hash":"x"}' },
    createdAt,
    readAt: null,
    source: 'web-form',
    callbackPlaced: false,
    ...extra,
  });
}

test('web inquiries are read under the scope the ingest token names, oldest first', async () => {
  const filedScope = accountScope('moved@acme.test');
  const emailScope = accountScope('owner@acme.test');
  const store = {
    'portal:lead:token:v1:tok_123': JSON.stringify({ acctScope: filedScope, slug: 'acme' }),
    [`portal:lead:index:v1:${filedScope}:acme`]: ['01B', '01A', '01C'],
    [`portal:lead:v1:${filedScope}:acme:01A`]: webLead('01A', '2026-10-01T10:00:00.000Z'),
    [`portal:lead:v1:${filedScope}:acme:01B`]: webLead('01B', '2026-10-02T10:00:00.000Z', { name: null, phone: null }),
    // 01C expired between the index read and the fetch: skipped, not an error.
    [`portal:lead:index:v1:${emailScope}:acme`]: ['WRONG'],
  };
  const { fetchImpl, calls } = fakeKv(store);
  const out = await readWebLeads({ kvUrl: 'https://kv.test/', kvToken: 't', siteSlug: 'acme', accountEmail: 'owner@acme.test', ingestToken: 'tok_123', fetchImpl });
  assert.equal(out.source, 'ingest token');
  assert.equal(out.scope, filedScope);
  assert.deepEqual(out.leads.map((l) => l.createdAt), ['2026-10-01T10:00:00.000Z', '2026-10-02T10:00:00.000Z']);
  assert.equal(out.leads[1].phone, '407 555 0133', 'the raw phone stands in when it could not be normalized');
  assert.equal(out.unreadable, 0);
  assert.ok(!calls.some(([cmd, key]) => cmd === 'zrange' && key.includes(emailScope)));
  assert.ok(!calls.some((c) => c.some((a) => String(a).includes('portal:crm'))), 'CRM records are never read');
});

test('without an ingest token the scope comes from the portal email; with neither it refuses', async () => {
  const scope = accountScope('owner@acme.test');
  const { fetchImpl } = fakeKv({ [`portal:lead:index:v1:${scope}:acme`]: [] });
  const out = await readWebLeads({ kvUrl: 'https://kv.test', kvToken: 't', siteSlug: 'acme', accountEmail: 'Owner@Acme.test ', fetchImpl });
  assert.equal(out.scope, scope);
  assert.deepEqual(out.leads, []);
  await assert.rejects(readWebLeads({ kvUrl: 'https://kv.test', kvToken: 't', siteSlug: 'acme', fetchImpl }), /No portal account/);
  await assert.rejects(readWebLeads({ kvUrl: '', kvToken: 't', siteSlug: 'acme', accountEmail: 'a@b.c', fetchImpl }), /KV credentials not set/);
});

/**
 * Every string drawn on the PDF's pages, decoded from the content streams.
 *
 * Each stream is read by pdf-lib at its declared /Length and decoded by its own filter. It used to be
 * found by a regex, `stream\r?\n(...)\r?\nendstream`, which ate a compressed stream's last byte
 * whenever that byte was a carriage return: the stream then failed to inflate, was read as plain,
 * and the page had no text. The printed date changes the bytes, so the test failed on about one
 * minute in twelve (CI on master from 2026-11-28, "an empty log and a web-only site say so plainly").
 */
async function pdfText(bytes) {
  const doc = await PDFDocument.load(bytes);
  const out = [];
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    const body = Buffer.from(decodePDFRawStream(obj).decode()).toString('latin1');
    for (const t of body.matchAll(/<([0-9A-Fa-f]+)> Tj/g)) out.push(Buffer.from(t[1], 'hex').toString('latin1'));
  }
  return { pages: doc.getPageCount(), text: out.join('\n') };
}

test('renders every call and inquiry, without recordings, across as many pages as it takes', async () => {
  const calls = Array.from({ length: 60 }, (_, i) => ({
    ...airtableRecord(i).fields,
  })).map((f, i) => ({
    date: f.Date,
    callerName: i === 5 ? null : f['Caller name'],
    callerNumber: f['Caller number'],
    callbackNumber: f['Callback number'],
    summary: i === 2 ? 'Water heater leaking 🔥 — needs someone today; Nguyễn family' : f.Summary,
    durationSeconds: f['Duration (seconds)'],
    callType: f['Call type'],
    priority: f.Priority,
    outcome: i === 0 ? 'Qualified' : null,
    site: null,
  }));
  const leads = [{ createdAt: '2026-10-03T15:30:00.000Z', name: 'Pat Lee', phone: '+14075550133', email: 'pat@example.test', message: 'Need a new AC unit.\nAfter 5pm is best.' }];
  const bytes = await renderExitPdf({
    businessName: 'Acme Air',
    sections: [{ calls, leads }],
    generatedAt: new Date('2026-11-16T12:00:00.000Z'),
  });
  const { pages, text } = await pdfText(bytes);
  assert.ok(pages >= 3, `expected several pages, got ${pages}`);
  assert.match(text, /Acme Air: call log and web inquiries/);
  assert.match(text, /Calls \(60\)/);
  assert.match(text, /Web inquiries \(1\)/);
  assert.match(text, /Caller 0/);
  assert.match(text, /Caller 59/);
  assert.match(text, /\(407\) 555-0111/);
  assert.match(text, /\(321\) 555-0122/, 'a callback number that differs is printed');
  assert.match(text, /1:15/, '75 seconds prints as 1:15');
  assert.match(text, /Emergency/);
  // The dash is WinAnsi (drawn fine) but this reader decodes bytes as Latin-1, so it is matched by `.`.
  assert.match(text, /Water heater leaking \? . needs someone today; Nguy\?n family/, 'undrawable characters become ?');
  assert.match(text, /After 5pm is best\./);
  assert.match(text, /Oct 1, 2026, 10:00 AM/, 'times print in the client time zone');
  assert.match(text, new RegExp(`Page 1 of ${pages}`));
  const flat = text.replace(/\s+/g, ' ').replace('Call recordings are not included.', '');
  assert.ok(!/recording|SMS consent|https?:/i.test(flat), 'no recording, link or consent record in the PDF');
});

test('an empty log and a web-only site say so plainly', async () => {
  const { text } = await pdfText(await renderExitPdf({ businessName: 'Acme', sections: [{ calls: [], leads: [] }] }));
  assert.match(text, /No calls were recorded\./);
  assert.match(text, /No inquiries were sent through the contact form\./);
  const webOnly = await pdfText(await renderExitPdf({ businessName: 'Acme', sections: [{ calls: null, leads: [] }] }));
  assert.ok(!/Calls \(/.test(webOnly.text), 'a site with no receptionist has no calls section');
});

test('enterprise rows group by Site; a blank Site goes with the first site', () => {
  const rows = [{ site: 'North' }, { site: 'South' }, { site: null }, { site: 'Gone' }];
  const g = groupCallsBySite(rows, ['North', 'South']);
  assert.equal(g.get('North').length, 3);
  assert.equal(g.get('South').length, 1);
});

test('formatLength', () => {
  assert.equal(formatLength(0), '0:00');
  assert.equal(formatLength(605), '10:05');
  assert.equal(formatLength(null), null);
});
