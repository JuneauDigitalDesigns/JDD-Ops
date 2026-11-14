/**
 * The permitted website scan on a lead (sales tool, 2026-11-14).
 *
 * Runs only when the operator clicks Scan, and only when:
 *   - the lead records the "owner allowed the scan" tick (`scanAllowedAt`), and
 *   - the site's robots.txt allows each page and each photo we fetch (lib/robots.ts).
 *
 * Cost: the pages are fetched here, not by a model tool, and the text of at most MAX_PAGES pages
 * (capped) goes to ONE structured-output call on the cheapest current model. Photos are checked
 * locally (lib/photoCheck.ts); no model sees them.
 *
 * Never invented: every fact must name the page it was read on, and that page's text must contain
 * it, or it is dropped (`validateExtraction`). Reviews are never scanned: the operator types them.
 *
 * Photos: URLs only on the lead. When fetching them is messy (most attempts fail), the scan keeps
 * none rather than a doubtful few.
 *
 * Every dependency (fetch, the extraction call, the clock) is injected, so the tests run the real
 * flow without the network. No `server-only`, for the same reason; only server code imports it.
 */
import { createHash } from 'node:crypto';
import type Anthropic from '@anthropic-ai/sdk';
import { normalizeUrl } from '@/lib/website-scan';
import { ALLOW_ALL, DISALLOW_ALL, isAllowed, parseRobots, type Robots } from '@/lib/robots';
import { checkPhoto, scanImages, type PhotoCandidate } from '@/lib/photoCheck';
import {
  LEAD_SCAN_FIELDS,
  type LeadFact,
  type LeadPhoto,
  type LeadPhotoReject,
  type LeadScan,
  type LeadScanField,
  type PhotoRejectReason,
  type QueuedLead,
} from '@/lib/leadTypes';

/** The robots.txt product token this scanner answers to, and the User-Agent it sends. */
export const SCAN_AGENT = 'site-scan';
export const SCAN_USER_AGENT = `Mozilla/5.0 (compatible; ${SCAN_AGENT}/1.0)`;

export const MAX_PAGES = 6;
export const MAX_PAGE_CHARS = 12_000;
export const MAX_TOTAL_CHARS = 45_000;
export const MAX_HTML_BYTES = 3 * 1024 * 1024;
export const MAX_PHOTO_CANDIDATES = 20;
export const MAX_PHOTOS = 12;
const PAGE_TIMEOUT_MS = 10_000;
const PHOTO_TIMEOUT_MS = 12_000;

export type ScanErrorCode = 'NO_PERMISSION' | 'NO_WEBSITE' | 'BAD_URL' | 'ROBOTS' | 'FETCH' | 'EXTRACT';

/** A refusal or failure with a code the route maps to a status and to approved words. */
export class ScanError extends Error {
  constructor(public code: ScanErrorCode, message: string) {
    super(message);
  }
}

export const SCAN_ERROR_STATUS: Record<ScanErrorCode, number> = {
  NO_PERMISSION: 403,
  NO_WEBSITE: 400,
  BAD_URL: 400,
  ROBOTS: 403,
  FETCH: 502,
  EXTRACT: 502,
};

/** Why this lead may not be scanned, or null when it may. Checked before any request is made. */
export function scanRefusal(lead: Pick<QueuedLead, 'scanAllowedAt' | 'websiteUrl'>): ScanErrorCode | null {
  if (!(typeof lead.scanAllowedAt === 'number' && lead.scanAllowedAt > 0)) return 'NO_PERMISSION';
  if (!lead.websiteUrl?.trim()) return 'NO_WEBSITE';
  return null;
}

// ── Hosts ───────────────────────────────────────────────────────────────────

/** False for localhost, private, link-local and other non-public literal hosts. */
export function isPublicHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (!h.includes('.') && !h.includes(':')) return false;
  if (h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') || h.endsWith('.test')) return false;
  const v4 = /^(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(h);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 10 || a === 127 || a === 0 || a >= 224) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && b === 168) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    return true;
  }
  if (h.includes(':')) return !(h === '::1' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80') || h === '::');
  return true;
}

const bareHost = (h: string) => h.toLowerCase().replace(/^www\./, '');

// ── Fetching ────────────────────────────────────────────────────────────────

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

async function timed(fetchFn: FetchLike, url: string, ms: number, init: RequestInit = {}): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetchFn(url, {
      ...init,
      signal: ctrl.signal,
      redirect: 'manual',
      headers: { 'user-agent': SCAN_USER_AGENT, ...(init.headers ?? {}) },
    });
  } finally {
    clearTimeout(t);
  }
}

async function readCapped(res: Response, max: number): Promise<Buffer | null> {
  const declared = Number(res.headers.get('content-length') ?? 0);
  if (declared > max) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  return buf.length > max ? null : buf;
}

/** robots.txt per origin, fetched once per scan. RFC 9309: 4xx allows all, anything else unreachable allows none. */
class RobotsCache {
  private byOrigin = new Map<string, Promise<Robots>>();
  constructor(private fetchFn: FetchLike) {}

  rulesFor(url: string): Promise<Robots> {
    const origin = new URL(url).origin;
    let p = this.byOrigin.get(origin);
    if (!p) {
      p = this.load(origin);
      this.byOrigin.set(origin, p);
    }
    return p;
  }

  private async load(origin: string): Promise<Robots> {
    let target = `${origin}/robots.txt`;
    try {
      for (let hop = 0; hop < 5; hop++) {
        const res = await timed(this.fetchFn, target, PAGE_TIMEOUT_MS);
        if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
          target = new URL(res.headers.get('location')!, target).toString();
          continue;
        }
        if (res.ok) {
          const buf = await readCapped(res, 512 * 1024);
          return buf ? parseRobots(buf.toString('utf8')) : DISALLOW_ALL;
        }
        if (res.status >= 400 && res.status < 500) return ALLOW_ALL;
        return DISALLOW_ALL;
      }
      return ALLOW_ALL; // RFC 9309: more than five redirects is treated as unavailable (4xx)
    } catch {
      return DISALLOW_ALL;
    }
  }

  async allows(url: string): Promise<boolean> {
    return isAllowed(await this.rulesFor(url), SCAN_AGENT, url);
  }
}

/** GET a URL, following redirects by hand so each hop is robots-checked and stays public. */
async function getAllowed(
  fetchFn: FetchLike,
  robots: RobotsCache,
  url: string,
  ms: number,
): Promise<{ res: Response; url: string } | { blocked: true } | { failed: true }> {
  let current = url;
  for (let hop = 0; hop < 5; hop++) {
    const u = new URL(current);
    if ((u.protocol !== 'https:' && u.protocol !== 'http:') || !isPublicHost(u.hostname)) return { failed: true };
    if (!(await robots.allows(current))) return { blocked: true };
    let res: Response;
    try {
      res = await timed(fetchFn, current, ms);
    } catch {
      return { failed: true };
    }
    const loc = res.headers.get('location');
    if (res.status >= 300 && res.status < 400 && loc) {
      current = new URL(loc, current).toString();
      continue;
    }
    return { res, url: current };
  }
  return { failed: true };
}

// ── Pages → text ────────────────────────────────────────────────────────────

export interface ScannedPage {
  url: string;
  html: string;
  text: string;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0*39;|&apos;|&rsquo;|&lsquo;/g, "'")
    .replace(/&ldquo;|&rdquo;/g, '"')
    .replace(/&ndash;|&mdash;/g, '-')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

/**
 * The readable text of a page, with what a model would otherwise miss kept as plain lines: its
 * title, JSON-LD (where sites put phone, address and hours), and tel:/mailto: links.
 */
export function pageText(html: string): string {
  const lines: string[] = [];
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1];
  if (title) lines.push(`Title: ${decodeEntities(title).replace(/\s+/g, ' ').trim()}`);
  for (const m of html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    lines.push(`Structured data: ${m[1].replace(/\s+/g, ' ').trim().slice(0, 3000)}`);
  }
  for (const m of html.matchAll(/href=["'](tel:|mailto:)([^"'?]+)/gi)) {
    lines.push(`${m[1] === 'tel:' ? 'Phone link' : 'Email link'}: ${decodeEntities(decodeURIComponent(m[2]))}`);
  }
  const body = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|noscript|svg|template|iframe)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|header|footer|br|address|dt|dd)>/gi, '\n')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
  const text = decodeEntities(body)
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  return [...lines, ...text].join('\n');
}

const USEFUL_PATH = /(about|service|contact|area|location|hours|who-we-are|our-story|team|gallery|projects|our-work|portfolio|cities|towns)/i;

/** Same-site links worth reading after the start page, most useful first. */
export function internalLinks(html: string, pageUrl: string): string[] {
  const base = new URL(pageUrl);
  const out: string[] = [];
  const seen = new Set<string>([base.toString()]);
  for (const m of html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["']/gi)) {
    let u: URL;
    try {
      u = new URL(decodeEntities(m[1]), base);
    } catch {
      continue;
    }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') continue;
    if (bareHost(u.hostname) !== bareHost(base.hostname)) continue;
    if (/\.(pdf|jpe?g|png|gif|webp|svg|zip|docx?|xlsx?|mp4|mp3)$/i.test(u.pathname)) continue;
    u.hash = '';
    u.search = '';
    const key = u.toString();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out.filter((u) => USEFUL_PATH.test(new URL(u).pathname)).concat(out.filter((u) => !USEFUL_PATH.test(new URL(u).pathname)));
}

// ── The one model call ──────────────────────────────────────────────────────

/** What the model returns: every fact paired with the page it was read on. */
export interface RawExtraction {
  facts?: Partial<Record<LeadScanField, { value?: string; sourceUrl?: string }>>;
  serviceTowns?: { value?: string; sourceUrl?: string }[];
  services?: { value?: string; sourceUrl?: string }[];
}

const FACT = {
  type: 'object',
  additionalProperties: false,
  properties: { value: { type: 'string' }, sourceUrl: { type: 'string' } },
  required: ['value', 'sourceUrl'],
};

export const EXTRACTION_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    facts: {
      type: 'object',
      additionalProperties: false,
      properties: Object.fromEntries(LEAD_SCAN_FIELDS.map((f) => [f, FACT])),
      required: [],
    },
    serviceTowns: { type: 'array', items: FACT },
    services: { type: 'array', items: FACT },
  },
  required: ['facts', 'serviceTowns', 'services'],
};

export const EXTRACTION_SYSTEM = `You read a local trade business's own web pages and pull out facts about the business.
Each page is given under a line "PAGE: <url>". Rules:
- Copy each value exactly as the page writes it. Never guess, infer, complete or reword.
- sourceUrl is the PAGE url the value appears on, copied exactly.
- Leave out anything the pages do not state plainly.
- facts.name: the business's name. facts.phone, facts.email: the business's own contact details.
- facts.address: the business's street address as one line. facts.mainTown: the town or city the business is based in.
- facts.tagline: a short slogan the business uses for itself. facts.license: a licence or registration number.
- facts.established: the words that say when the business started (for example "Since 1998").
- facts.hours: the opening hours, as one line.
- serviceTowns: towns or cities the pages say the business serves, one per item.
- services: the services the business offers, by their short names as written, one per item.
- Never return reviews or testimonials, and never a customer's name or words.`;

/** The model input: each page's text under its URL, capped per page and in total. */
export function extractionInput(pages: ScannedPage[]): string {
  let total = 0;
  const parts: string[] = [];
  for (const p of pages) {
    const room = Math.min(MAX_PAGE_CHARS, MAX_TOTAL_CHARS - total);
    if (room <= 200) break;
    const body = p.text.slice(0, room);
    total += body.length;
    parts.push(`PAGE: ${p.url}\n${body}`);
  }
  return parts.join('\n\n');
}

export type Extractor = (input: string) => Promise<RawExtraction>;

/** The production extractor: one structured-output call. CONSOLE_SCAN_MODEL overrides the model. */
export function claudeExtractor(client: Anthropic): Extractor {
  return async (input) => {
    const res = await client.messages.create({
      model: process.env.CONSOLE_SCAN_MODEL || 'claude-haiku-5-5',
      max_tokens: 4000,
      system: EXTRACTION_SYSTEM,
      output_config: { effort: 'low', format: { type: 'json_schema', schema: EXTRACTION_SCHEMA } },
      messages: [{ role: 'user', content: input }],
    } as Anthropic.MessageCreateParamsNonStreaming);
    if (res.stop_reason === 'refusal' || res.stop_reason === 'max_tokens') {
      throw new ScanError('EXTRACT', `extraction stopped: ${res.stop_reason}`);
    }
    const tb = res.content.find((b): b is Anthropic.TextBlock => b.type === 'text');
    if (!tb) throw new ScanError('EXTRACT', 'extraction returned no text');
    try {
      return JSON.parse(tb.text) as RawExtraction;
    } catch {
      throw new ScanError('EXTRACT', 'extraction returned invalid JSON');
    }
  };
}

// ── Never invented: check every fact against its page ───────────────────────

const loose = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[‘’]/g, "'").replace(/[^a-z0-9@.']+/g, ' ').trim();
const digits = (s: string) => s.replace(/\D/g, '');

/** True when the page text really contains `value` (case, spacing and punctuation aside; digits for phones). */
export function pageStates(text: string, field: LeadScanField | 'town' | 'service', value: string): boolean {
  if (field === 'phone') {
    const d = digits(value).replace(/^1(?=\d{10}$)/, '');
    if (d.length < 7) return false;
    // Line by line, so digits from two different numbers never join into a match.
    return text.split('\n').some((line) => digits(line).includes(d));
  }
  const v = loose(value);
  if (!v) return false;
  return loose(text).includes(v);
}

function oneFact(raw: { value?: string; sourceUrl?: string } | undefined, pages: Map<string, string>, field: LeadScanField | 'town' | 'service'): LeadFact | null {
  const value = (raw?.value ?? '').replace(/\s+/g, ' ').trim();
  const sourceUrl = (raw?.sourceUrl ?? '').trim();
  if (!value || value.length > 300) return null;
  const text = pages.get(sourceUrl);
  if (text === undefined) return null; // not a page we read
  if (!pageStates(text, field, value)) return null; // not on that page
  return { value, sourceUrl };
}

/** The extraction, minus every fact that does not name a page we read or is not on it. */
export function validateExtraction(raw: RawExtraction, pages: ScannedPage[]): Pick<LeadScan, 'facts' | 'serviceTowns' | 'services'> {
  const byUrl = new Map(pages.map((p) => [p.url, p.text]));
  const facts: LeadScan['facts'] = {};
  for (const f of LEAD_SCAN_FIELDS) {
    const fact = oneFact(raw?.facts?.[f], byUrl, f);
    if (fact) facts[f] = fact;
  }
  const list = (items: RawExtraction['services'], field: 'town' | 'service', cap: number) => {
    const out: LeadFact[] = [];
    const seen = new Set<string>();
    for (const item of Array.isArray(items) ? items : []) {
      const fact = oneFact(item, byUrl, field);
      if (!fact || seen.has(fact.value.toLowerCase())) continue;
      seen.add(fact.value.toLowerCase());
      out.push(fact);
      if (out.length >= cap) break;
    }
    return out;
  };
  return { facts, serviceTowns: list(raw?.serviceTowns, 'town', 20), services: list(raw?.services, 'service', 20) };
}

// ── Photos ──────────────────────────────────────────────────────────────────

export const MAX_REJECTED = 40;

async function collectPhotos(
  fetchFn: FetchLike,
  robots: RobotsCache,
  candidates: (PhotoCandidate & { sourcePage: string })[],
): Promise<{ photos: LeadPhoto[]; rejected: LeadPhotoReject[]; checked: number }> {
  const list = candidates.slice(0, MAX_PHOTO_CANDIDATES);
  let failed = 0;
  let attempted = 0;
  const kept: LeadPhoto[] = [];
  const rejected: LeadPhotoReject[] = [];
  const reject = (c: { url: string; sourcePage: string }, reason: PhotoRejectReason) => rejected.push({ url: c.url, sourcePage: c.sourcePage, reason });
  const hashes = new Set<string>();
  const queue = [...list];
  const worker = async () => {
    for (let c = queue.shift(); c; c = queue.shift()) {
      const got = await getAllowed(fetchFn, robots, c.url, PHOTO_TIMEOUT_MS);
      if ('blocked' in got) { reject(c, 'robots'); continue; } // robots said no: not attempted
      attempted++;
      if ('failed' in got || !got.res.ok) { failed++; reject(c, 'fetch-failed'); continue; }
      let buf: Buffer | null;
      try {
        buf = await readCapped(got.res, 15 * 1024 * 1024);
      } catch {
        failed++;
        reject(c, 'fetch-failed');
        continue;
      }
      if (!buf) { reject(c, 'too-large'); continue; }
      const check = await checkPhoto(buf, got.res.headers.get('content-type') ?? '');
      if (!check.ok) { reject(c, check.reason); continue; }
      const hash = createHash('sha1').update(buf).digest('hex');
      if (hashes.has(hash)) { reject(c, 'duplicate'); continue; }
      hashes.add(hash);
      kept.push({ url: got.url, sourcePage: c.sourcePage, width: check.width, height: check.height, contentType: check.contentType, alt: c.alt });
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  // Page order, not finish order.
  const order = new Map(list.map((c, i) => [c.url, i]));
  const byPage = <T extends { url: string }>(a: T, b: T) => (order.get(a.url) ?? 0) - (order.get(b.url) ?? 0);
  rejected.sort(byPage);
  // Messy retrieval (most downloads failed outright): none rather than a doubtful few.
  if (attempted > 0 && failed * 2 > attempted) {
    const dropped = kept.map((p) => ({ url: p.url, sourcePage: p.sourcePage, reason: 'site-unreliable' as const }));
    return { photos: [], rejected: [...rejected, ...dropped], checked: list.length };
  }
  kept.sort(byPage);
  return { photos: kept.slice(0, MAX_PHOTOS), rejected, checked: list.length };
}

// ── The scan ────────────────────────────────────────────────────────────────

export interface ScanDeps {
  fetch: FetchLike;
  extract: Extractor;
  now?: () => number;
}

export async function runLeadScan(lead: QueuedLead, deps: ScanDeps): Promise<{ scan: LeadScan; photos: LeadPhoto[]; photosRejected: LeadPhotoReject[] }> {
  const refusal = scanRefusal(lead);
  if (refusal) throw new ScanError(refusal, refusal === 'NO_PERMISSION' ? 'scan not allowed' : 'no website');

  let start: string;
  try {
    start = normalizeUrl(lead.websiteUrl ?? '');
  } catch {
    throw new ScanError('BAD_URL', 'invalid website URL');
  }
  if (!isPublicHost(new URL(start).hostname)) throw new ScanError('BAD_URL', 'not a public website');

  const robots = new RobotsCache(deps.fetch);
  const pages: ScannedPage[] = [];
  const queue: string[] = [start];
  const visited = new Set<string>();
  let startBlocked = false;

  while (queue.length && pages.length < MAX_PAGES) {
    const url = queue.shift()!;
    if (visited.has(url)) continue;
    visited.add(url);
    const got = await getAllowed(deps.fetch, robots, url, PAGE_TIMEOUT_MS);
    if ('blocked' in got) {
      if (url === start) startBlocked = true;
      continue;
    }
    if ('failed' in got || !got.res.ok) continue;
    if (!/text\/html|application\/xhtml/i.test(got.res.headers.get('content-type') ?? '')) continue;
    const buf = await readCapped(got.res, MAX_HTML_BYTES).catch(() => null);
    if (!buf) continue;
    const html = buf.toString('utf8');
    // A redirect off the site's own host (a parked domain, a link page) is not the business's site.
    if (pages.length && bareHost(new URL(got.url).hostname) !== bareHost(new URL(pages[0].url).hostname)) continue;
    pages.push({ url: got.url, html, text: pageText(html) });
    if (pages.length === 1) {
      for (const link of internalLinks(html, got.url)) if (!visited.has(link)) queue.push(link);
    }
  }

  if (!pages.length) {
    if (startBlocked) throw new ScanError('ROBOTS', "the site's robots.txt does not allow it");
    throw new ScanError('FETCH', 'could not read the site');
  }

  const raw = await deps.extract(extractionInput(pages));
  const facts = validateExtraction(raw, pages);

  const seen = new Set<string>();
  const unique: (PhotoCandidate & { sourcePage: string })[] = [];
  const onSight: LeadPhotoReject[] = [];
  for (const p of pages) {
    const { candidates, refused } = scanImages(p.html, p.url);
    for (const c of candidates) if (!seen.has(c.url)) { seen.add(c.url); unique.push({ ...c, sourcePage: p.url }); }
    for (const url of refused) if (!seen.has(url)) { seen.add(url); onSight.push({ url, sourcePage: p.url, reason: 'logo-or-icon' }); }
  }
  const { photos, rejected, checked } = await collectPhotos(deps.fetch, robots, unique);

  return {
    photosRejected: [...rejected, ...onSight].slice(0, MAX_REJECTED),
    scan: {
      at: (deps.now ?? Date.now)(),
      url: pages[0].url,
      pages: pages.map((p) => p.url),
      ...facts,
      photosChecked: checked,
    },
    photos,
  };
}
