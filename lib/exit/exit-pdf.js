/**
 * lib/exit/exit-pdf.js — the call log and web inquiries PDF a departing client receives
 * (Terms of Service v6.0 §9.3 and Q6; exit design note §4).
 *
 * It goes out even when fees are owed, because it is the client's customers' data. It is rendered
 * here in jdd-ops, not by the agency, so an exit never depends on the agency being up.
 *
 * Two sources, read in full:
 *   - The client's Airtable `Call Log`, paged to the end. The console's display reader
 *     (console/src/lib/callLog.ts) stops at 100 rows; an exit that did the same would hand a busy
 *     client a partial log with nothing to say so. Columns are the ones Terms §9.3 lists, named
 *     from lib/call-log-fields.js. `Recording URL` (audio) and `SMS consent` (our compliance
 *     record) are deliberately not among them, nor are `Email` and `Address` until Xander says
 *     otherwise (§9.3 doesn't list them).
 *   - The site's web-form leads in the portal's KV (`portal:lead:index:v1:{acct}:{slug}` →
 *     `portal:lead:v1:{acct}:{slug}:{id}`, shape `WebLead` from @jdd/schema). Follow-up messages
 *     are already appended to `message` by the agency. CRM records (`portal:crm:v2:*`) live under
 *     other keys and are never read.
 *
 * Every read throws on failure rather than returning what it has. The exit deletes the base and
 * purges the leads later, so a silent short read here is data lost for good.
 */

import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { formatPhoneDisplay, toE164, zWebLead } from '@jdd/schema';
import { CALL_LOG_FIELDS } from '../call-log-fields.js';
import { accountScope, leadIngestTokenKey } from '../account-store.js';
import { PDF_COPY } from './pdf-copy.js';

const AIRTABLE_API = 'https://api.airtable.com';
const CALL_TABLE = 'Call Log';

/** The Call Log columns the PDF reads, in the order Terms §9.3 lists them. */
export const EXPORTED_CALL_FIELDS = Object.freeze({
  date: 'Date',
  callerName: 'Caller name',
  callerNumber: 'Caller number',
  callbackNumber: 'Callback number',
  summary: 'Summary',
  durationSeconds: 'Duration (seconds)',
  callType: 'Call type',
  priority: 'Priority',
  outcome: 'Outcome',
});
/** Columns that must never reach the PDF. */
export const WITHHELD_CALL_FIELDS = Object.freeze(['Recording URL', 'SMS consent']);

for (const name of Object.values(EXPORTED_CALL_FIELDS)) {
  if (!CALL_LOG_FIELDS.some((f) => f.name === name)) throw new Error(`exit-pdf reads "${name}", which CALL_LOG_FIELDS doesn't create.`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* ── Reading ──────────────────────────────────────────────────────────────── */

/**
 * Every row of a client's Call Log, oldest first.
 *
 * Asks Airtable for only the exported columns plus `Site`, so a recording link never even enters
 * memory. Airtable allows 5 requests a second per base; a 429 waits and retries (up to 5 times).
 *
 * @param {{ apiKey: string, baseId: string, fetchImpl?: typeof fetch, pause?: (ms:number)=>Promise<void> }} p
 * @returns {Promise<Array<object>>}
 */
export async function readCallLog({ apiKey, baseId, fetchImpl = fetch, pause = sleep }) {
  if (!apiKey) throw new Error('AIRTABLE_API_KEY not set — the call log could not be read.');
  if (!/^app[A-Za-z0-9]{14}$/.test(baseId ?? '')) throw new Error(`"${baseId}" is not an Airtable base id.`);
  try {
    return await pageCallLog({ apiKey, baseId, fetchImpl, pause, withSite: true });
  } catch (err) {
    // Only enterprise bases have a `Site` column, and Airtable refuses fields[] naming one it lacks.
    if (err.code === 'UNKNOWN_SITE') return pageCallLog({ apiKey, baseId, fetchImpl, pause, withSite: false });
    throw err;
  }
}

async function pageCallLog({ apiKey, baseId, fetchImpl, pause, withSite }) {
  const rows = [];
  let offset = null;
  let pages = 0;
  do {
    const q = new URLSearchParams();
    q.set('pageSize', '100');
    q.append('sort[0][field]', EXPORTED_CALL_FIELDS.date);
    q.append('sort[0][direction]', 'asc');
    for (const name of Object.values(EXPORTED_CALL_FIELDS)) q.append('fields[]', name);
    if (withSite) q.append('fields[]', 'Site');
    if (offset) q.set('offset', offset);
    const url = `${AIRTABLE_API}/v0/${baseId}/${encodeURIComponent(CALL_TABLE)}?${q}`;

    let res;
    for (let attempt = 0; ; attempt++) {
      res = await fetchImpl(url, { headers: { Authorization: `Bearer ${apiKey}` } });
      if (res.status !== 429 || attempt >= 5) break;
      await pause(1000 * (attempt + 1));
    }
    const body = await res.json().catch(() => null);
    if (!res.ok) {
      const detail = JSON.stringify(body?.error ?? body ?? '').slice(0, 200);
      const err = new Error(`Airtable returned ${res.status} reading the call log: ${detail}`);
      if (withSite && pages === 0 && res.status === 422 && /UNKNOWN_FIELD_NAME/.test(detail) && /Site/.test(detail)) err.code = 'UNKNOWN_SITE';
      throw err;
    }
    for (const r of body?.records ?? []) rows.push(toCallRow(r));
    offset = body?.offset ?? null;
    pages += 1;
    if (pages > 10_000) throw new Error('Call log paging did not end.');
  } while (offset);
  return rows;
}

function str(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'object' && 'name' in v) return str(v.name); // a select read as an object
  const s = String(v).trim();
  return s ? s : null;
}

/** One Airtable record → the fields the PDF prints (and the enterprise `Site` it is grouped by). */
export function toCallRow(record) {
  const f = record?.fields ?? {};
  const F = EXPORTED_CALL_FIELDS;
  const dur = Number(f[F.durationSeconds]);
  return {
    id: record?.id ?? null,
    date: str(f[F.date]),
    callerName: str(f[F.callerName]),
    callerNumber: str(f[F.callerNumber]),
    callbackNumber: str(f[F.callbackNumber]),
    summary: str(f[F.summary]),
    durationSeconds: Number.isFinite(dur) && dur >= 0 ? Math.round(dur) : null,
    callType: str(f[F.callType]),
    priority: str(f[F.priority]),
    outcome: str(f[F.outcome]),
    site: str(f.Site),
  };
}

async function kv(base, token, args, fetchImpl) {
  const path = args.map((a) => encodeURIComponent(String(a))).join('/');
  const res = await fetchImpl(`${base}/${path}`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
  const body = await res.json().catch(() => null);
  if (!res.ok || body?.error) throw new Error(`KV ${args[0]} returned ${res.status}: ${body?.error ?? ''}`.trim());
  return body?.result;
}

/**
 * Every web-form lead the portal holds for one site, oldest first.
 *
 * The account scope comes from the site's ingest-token record when there is one (it is what the
 * agency filed every lead under), else from the portal email — the same order teardown's purge
 * uses, so the PDF reads exactly the records the purge will later delete.
 *
 * A record that fails `zWebLead` is still printed from the fields it has, and counted in
 * `unreadable`: dropping a real inquiry because of a schema quirk would be worse than printing it
 * plainly.
 *
 * @returns {Promise<{ leads: Array<object>, scope: string, slug: string, source: string, unreadable: number }>}
 */
export async function readWebLeads({ kvUrl, kvToken, siteSlug, accountEmail, ingestToken, fetchImpl = fetch }) {
  if (!kvUrl || !kvToken) throw new Error('KV credentials not set — web inquiries could not be read.');
  const base = String(kvUrl).replace(/\/+$/, '');
  let scope = accountEmail ? accountScope(accountEmail) : null;
  let slug = siteSlug ?? null;
  let source = 'PORTAL_ACCOUNT_EMAIL';
  if (ingestToken) {
    const raw = await kv(base, kvToken, ['get', leadIngestTokenKey(ingestToken)], fetchImpl);
    const rec = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (rec?.acctScope && rec?.slug) {
      scope = rec.acctScope;
      slug = rec.slug;
      source = 'ingest token';
    }
  }
  if (!scope || !slug) throw new Error('No portal account or ingest token recorded — this site’s web inquiries could not be found.');

  const ids = (await kv(base, kvToken, ['zrange', `portal:lead:index:v1:${scope}:${slug}`, 0, -1], fetchImpl)) ?? [];
  const leads = [];
  let unreadable = 0;
  for (let i = 0; i < ids.length; i += 100) {
    const keys = ids.slice(i, i + 100).map((id) => `portal:lead:v1:${scope}:${slug}:${id}`);
    const values = (await kv(base, kvToken, ['mget', ...keys], fetchImpl)) ?? [];
    for (const raw of values) {
      if (raw === null || raw === undefined) continue; // expired between the index read and now
      let rec;
      try {
        rec = typeof raw === 'string' ? JSON.parse(raw) : raw;
      } catch {
        unreadable += 1;
        continue;
      }
      if (!zWebLead.safeParse(rec).success) unreadable += 1;
      leads.push({
        createdAt: str(rec?.createdAt),
        name: str(rec?.name),
        phone: str(rec?.phone) ?? str(rec?.phoneRaw),
        email: str(rec?.email),
        message: str(rec?.message),
      });
    }
  }
  leads.sort((a, b) => String(a.createdAt ?? '').localeCompare(String(b.createdAt ?? '')));
  return { leads, scope, slug, source, unreadable };
}

/* ── Rendering ────────────────────────────────────────────────────────────── */

const PAGE = { w: 612, h: 792, margin: 54 };
const INK = rgb(0.11, 0.1, 0.09);
const SOFT = rgb(0.4, 0.38, 0.36);
const RULE = rgb(0.85, 0.84, 0.82);

/** The time zone's name as a reader says it, e.g. "Eastern Time". */
function tzName(timeZone) {
  const part = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longGeneric' })
    .formatToParts(new Date(0))
    .find((p) => p.type === 'timeZoneName');
  return part?.value ?? timeZone;
}

export function formatWhen(iso, timeZone) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', { timeZone, dateStyle: 'medium', timeStyle: 'short' }).format(d);
}

export function formatLength(seconds) {
  if (seconds === null || seconds === undefined) return null;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatPhone(v) {
  if (!v) return null;
  const e = toE164(v);
  return e ? formatPhoneDisplay(e) : v;
}

/** Text Helvetica (WinAnsi) can draw. Anything else becomes "?" rather than crashing the export. */
function makeSafe(font) {
  const ok = new Map();
  return (text) =>
    Array.from(String(text ?? '').replace(/\t/g, '    ').replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, ''))
      .map((ch) => {
        if (ch === '\n') return ch;
        if (!ok.has(ch)) {
          try {
            font.encodeText(ch);
            ok.set(ch, true);
          } catch {
            ok.set(ch, false);
          }
        }
        return ok.get(ch) ? ch : '?';
      })
      .join('');
}

class Writer {
  constructor(doc, fonts) {
    this.doc = doc;
    this.fonts = fonts;
    this.safe = makeSafe(fonts.regular);
    this.page = null;
    this.y = 0;
    this.newPage();
  }

  newPage() {
    this.page = this.doc.addPage([PAGE.w, PAGE.h]);
    this.y = PAGE.h - PAGE.margin;
  }

  ensure(h) {
    if (this.y - h < PAGE.margin + 20) this.newPage();
  }

  /** Word-wrapped lines of `text` within `maxW`. Long words are broken. */
  wrap(text, font, size, maxW) {
    const out = [];
    for (const para of this.safe(text).split('\n')) {
      const words = para.split(/ +/);
      let line = '';
      for (let word of words) {
        while (font.widthOfTextAtSize(word, size) > maxW) {
          let cut = word.length - 1;
          while (cut > 1 && font.widthOfTextAtSize(word.slice(0, cut), size) > maxW) cut -= 1;
          if (line) {
            out.push(line);
            line = '';
          }
          out.push(word.slice(0, cut));
          word = word.slice(cut);
        }
        const next = line ? `${line} ${word}` : word;
        if (font.widthOfTextAtSize(next, size) > maxW && line) {
          out.push(line);
          line = word;
        } else {
          line = next;
        }
      }
      out.push(line);
    }
    return out;
  }

  text(content, { size = 10, bold = false, color = INK, indent = 0, before = 0, after = 4, lineGap = 3 } = {}) {
    const font = bold ? this.fonts.bold : this.fonts.regular;
    const maxW = PAGE.w - PAGE.margin * 2 - indent;
    const lines = this.wrap(content, font, size, maxW);
    this.y -= before;
    for (const line of lines) {
      this.ensure(size + lineGap);
      this.y -= size;
      if (line) this.page.drawText(line, { x: PAGE.margin + indent, y: this.y, size, font, color });
      this.y -= lineGap;
    }
    this.y -= after;
  }

  /** "Label  value" with the value wrapped beside the label. */
  field(label, value, { labelW = 96 } = {}) {
    if (value === null || value === undefined || value === '') return;
    const size = 9.5;
    const maxW = PAGE.w - PAGE.margin * 2 - labelW;
    const lines = this.wrap(String(value), this.fonts.regular, size, maxW);
    lines.forEach((line, i) => {
      this.ensure(size + 3);
      this.y -= size;
      if (i === 0) this.page.drawText(this.safe(label), { x: PAGE.margin, y: this.y, size, font: this.fonts.bold, color: SOFT });
      if (line) this.page.drawText(line, { x: PAGE.margin + labelW, y: this.y, size, font: this.fonts.regular, color: INK });
      this.y -= 3;
    });
  }

  rule({ before = 4, after = 8 } = {}) {
    this.y -= before;
    this.ensure(1);
    this.page.drawLine({ start: { x: PAGE.margin, y: this.y }, end: { x: PAGE.w - PAGE.margin, y: this.y }, thickness: 0.5, color: RULE });
    this.y -= after;
  }
}

/**
 * Render the PDF.
 *
 * @param {object} p
 * @param {string} p.businessName
 * @param {Array<{ label?: string|null, calls: Array<object>|null, leads: Array<object> }>} p.sections
 *   One per site (enterprise has several; label them). `calls: null` means the site has no
 *   receptionist (web-only): the calls part is left out rather than shown as empty.
 * @param {string} [p.timeZone]   IANA zone the times are printed in
 * @param {Date} [p.generatedAt]
 * @returns {Promise<Uint8Array>}
 */
export async function renderExitPdf({ businessName, sections, timeZone = 'America/New_York', generatedAt = new Date() }) {
  const doc = await PDFDocument.create();
  const anyCalls = sections.some((s) => s.calls);
  const title = (anyCalls ? PDF_COPY.title : PDF_COPY.titleNoCalls)(businessName);
  doc.setTitle(title);
  doc.setCreator('Juneau Digital Designs');
  doc.setProducer('jdd-ops exit');
  // Fixed dates keep the bytes reproducible for one input; the visible date is in the text.
  doc.setCreationDate(generatedAt);
  doc.setModificationDate(generatedAt);
  const fonts = {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
  };
  const w = new Writer(doc, fonts);

  w.text(title, { size: 17, bold: true, after: 6 });
  w.text(PDF_COPY.generated(formatWhen(generatedAt.toISOString(), timeZone), tzName(timeZone)), { size: 9.5, color: SOFT, after: 2 });
  w.text(anyCalls ? PDF_COPY.intro : PDF_COPY.introNoCalls, { size: 9.5, color: SOFT, after: 10 });

  for (const section of sections) {
    if (section.label) w.text(PDF_COPY.siteHeading(section.label), { size: 14, bold: true, before: 8, after: 6 });

    if (section.calls) {
      w.text(PDF_COPY.callsHeading(section.calls.length), { size: 12.5, bold: true, before: 6, after: 4 });
      w.rule({ before: 0 });
      if (section.calls.length === 0) w.text(PDF_COPY.noCalls, { size: 9.5, color: SOFT, after: 8 });
      for (const c of section.calls) {
        const C = PDF_COPY.call;
        w.ensure(60);
        const head = [formatWhen(c.date, timeZone), c.callerName ?? C.unnamed].filter(Boolean).join('  ·  ');
        w.text(head, { size: 10.5, bold: true, after: 3 });
        w.field(C.callerNumber, formatPhone(c.callerNumber));
        if (c.callbackNumber && toE164(c.callbackNumber) !== toE164(c.callerNumber ?? '')) w.field(C.callbackNumber, formatPhone(c.callbackNumber));
        w.field(C.length, formatLength(c.durationSeconds));
        w.field(C.callType, c.callType ? PDF_COPY.callTypes[c.callType] ?? c.callType : null);
        w.field(C.priority, c.priority ? PDF_COPY.priorities[c.priority] ?? c.priority : null);
        w.field(C.outcome, c.outcome);
        w.field(C.summary, c.summary);
        w.rule();
      }
    }

    w.text(PDF_COPY.leadsHeading(section.leads.length), { size: 12.5, bold: true, before: 10, after: 4 });
    w.rule({ before: 0 });
    if (section.leads.length === 0) w.text(PDF_COPY.noLeads, { size: 9.5, color: SOFT, after: 8 });
    for (const l of section.leads) {
      const L = PDF_COPY.lead;
      w.ensure(50);
      w.text([formatWhen(l.createdAt, timeZone), l.name ?? L.unnamed].filter(Boolean).join('  ·  '), { size: 10.5, bold: true, after: 3 });
      w.field(L.phone, formatPhone(l.phone));
      w.field(L.email, l.email);
      w.field(L.message, l.message);
      w.rule();
    }
  }

  const pages = doc.getPages();
  pages.forEach((page, i) => {
    const label = PDF_COPY.page(i + 1, pages.length);
    const size = 8.5;
    const width = fonts.regular.widthOfTextAtSize(label, size);
    page.drawText(label, { x: PAGE.w - PAGE.margin - width, y: PAGE.margin - 24, size, font: fonts.regular, color: SOFT });
  });

  return doc.save();
}

/**
 * Group an enterprise log by its `Site` column. Rows with no Site go with the first site, as the
 * reconcile treats a blank Site as a match; the caller passes every site's tag.
 */
export function groupCallsBySite(rows, siteTags) {
  const groups = new Map(siteTags.map((t) => [t, []]));
  for (const r of rows) {
    const key = r.site && groups.has(r.site) ? r.site : siteTags[0];
    groups.get(key).push(r);
  }
  return groups;
}
