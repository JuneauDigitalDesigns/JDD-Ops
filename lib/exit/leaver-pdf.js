/**
 * lib/exit/leaver-pdf.js — gathers one departing client's calls and inquiries and renders the PDF
 * the Terms promise them (Section 9.3, and all a trial or refund leaver keeps, Section 9.8).
 *
 * The console's teardown runs it BEFORE its first deletion, because the base and the leads are
 * gone after that. It throws on anything it can't read, and the teardown then deletes nothing.
 *
 * What it leaves out, it says in `notes`, for the run's log. Only three things may be left out, and
 * in each the teardown destroys nothing that isn't in the PDF:
 *   - calls in a base another client also uses: they can't be told apart, and that base is kept;
 *   - calls in a base that no longer exists (an earlier, unfinished teardown deleted it);
 *   - inquiries of a site that never had a portal account or a lead token: there are none.
 */

import { groupCallsBySite, readCallLog, readWebLeads, renderExitPdf } from './exit-pdf.js';

/**
 * @param {object} p
 * @param {string} p.brandName
 * @param {Array<{ slug: string, name: string, siteTag?: string|null, baseId?: string|null, accountEmail?: string|null, ingestToken?: string|null }>} p.sites
 *   `baseId` null means the site never had a receptionist.
 * @param {string[]} [p.sharedWith]     other clients on this client's base
 * @param {boolean|null} [p.baseExists] false when Airtable says the base is gone; null when unknown
 * @returns {Promise<{ bytes: Uint8Array, calls: number, inquiries: number, notes: string[] }>}
 */
export async function buildLeaverPdf({ brandName, sites, sharedWith = [], baseExists = null, airtableApiKey, kvUrl, kvToken, fetchImpl = fetch, generatedAt = new Date() }) {
  const notes = [];
  const callsOf = new Map();

  for (const baseId of new Set(sites.map((s) => s.baseId).filter(Boolean))) {
    if (sharedWith.length) {
      notes.push(`Calls left out of the PDF: base ${baseId} is also used by ${sharedWith.join(', ')}. The base is kept.`);
      continue;
    }
    let rows;
    try {
      rows = await readCallLog({ apiKey: airtableApiKey, baseId, fetchImpl });
    } catch (err) {
      if (baseExists !== false || !/Airtable returned (403|404)/.test(err.message)) throw err;
      notes.push(`Calls left out of the PDF: base ${baseId} no longer exists.`);
      continue;
    }
    const onBase = sites.filter((s) => s.baseId === baseId);
    const groups = groupCallsBySite(rows, onBase.map((s) => s.siteTag || s.name));
    for (const s of onBase) callsOf.set(s.slug, groups.get(s.siteTag || s.name));
  }

  const sections = [];
  for (const s of sites) {
    let leads = [];
    if (s.accountEmail || s.ingestToken) {
      const read = await readWebLeads({ kvUrl, kvToken, siteSlug: s.slug, accountEmail: s.accountEmail, ingestToken: s.ingestToken, fetchImpl });
      leads = read.leads;
      if (read.unreadable) notes.push(`${s.slug}: ${read.unreadable} of ${leads.length} inquiries didn't match the expected shape. Check them in the PDF.`);
    } else {
      notes.push(`${s.slug}: no portal account or lead token, so there are no inquiries to save.`);
    }
    sections.push({ label: sites.length > 1 ? s.name : null, calls: callsOf.get(s.slug) ?? null, leads });
  }

  return {
    bytes: await renderExitPdf({ businessName: brandName, sections, generatedAt }),
    calls: sections.reduce((n, s) => n + (s.calls?.length ?? 0), 0),
    inquiries: sections.reduce((n, s) => n + s.leads.length, 0),
    notes,
  };
}
