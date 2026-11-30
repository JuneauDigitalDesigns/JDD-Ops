import 'server-only';
import { Redis } from '@upstash/redis';
import { randomUUID } from 'node:crypto';
import { loadKvCredentials } from '@/lib/opsSecrets';
import { DEFAULT_SETTINGS, seedTemplates, withAgencyLink } from './seed';
import type { TemplateInput } from './input';
import type { ColdSend, ColdSettings, ColdTemplate, Suppression } from './types';

/**
 * Cold email records, in the same Upstash KV the leads live in, so they survive a lost machine and
 * sit beside the lead records. The flyer and monogram are files, not records (assets.ts).
 *
 *   jdd:coldmail:v1:template:{id}   one template        jdd:coldmail:v1:templates   zset by createdAt
 *   jdd:coldmail:v1:seeded          Xander's four loaded once, so deleting one never brings it back
 *   jdd:coldmail:v1:settings        the sender's settings
 *   jdd:coldmail:v1:send:{id}       one send (no body)  jdd:coldmail:v1:sends       zset by time
 *   jdd:coldmail:v1:lead:{leadId}   zset of one lead's sends
 *   jdd:coldmail:v1:suppress        hash: address or @domain → Suppression
 *   jdd:coldmail:v1:claim:{key}     a send's idempotency key, 10 minutes
 */
const P = 'jdd:coldmail:v1';
const K = {
  template: (id: string) => `${P}:template:${id}`,
  templates: `${P}:templates`,
  seeded: `${P}:seeded`,
  settings: `${P}:settings`,
  send: (id: string) => `${P}:send:${id}`,
  sends: `${P}:sends`,
  lead: (leadId: string) => `${P}:lead:${leadId}`,
  suppress: `${P}:suppress`,
  claim: (key: string) => `${P}:claim:${key}`,
};
const HISTORY = 10;

let _redis: Redis | null = null;
function redis(): Redis {
  loadKvCredentials();
  if (!_redis) {
    const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) throw new Error('Cold email needs KV: set KV_REST_API_URL and KV_REST_API_TOKEN in jdd-ops/.env.');
    _redis = new Redis({ url, token });
  }
  return _redis;
}

export function coldStoreConfigured(): boolean {
  loadKvCredentials();
  return Boolean((process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL) && (process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN));
}

// ── Templates ────────────────────────────────────────────────────────────────

async function ensureSeeded(): Promise<void> {
  const r = redis();
  // SET NX claims the seeding, so two first loads at once write the four templates once.
  const first = await r.set(K.seeded, Date.now(), { nx: true });
  if (first !== 'OK') return;
  const now = Date.now();
  for (const [i, t] of seedTemplates(now).entries()) {
    await r.set(K.template(t.id), t);
    await r.zadd(K.templates, { score: now + i, member: t.id });
  }
}

export async function listTemplates(): Promise<ColdTemplate[]> {
  await ensureSeeded();
  const r = redis();
  const ids = await r.zrange<string[]>(K.templates, 0, -1);
  if (!ids.length) return [];
  const items = await Promise.all(ids.map((id) => r.get<ColdTemplate>(K.template(id))));
  return items.filter((t): t is ColdTemplate => Boolean(t));
}

export async function getTemplate(id: string): Promise<ColdTemplate | null> {
  await ensureSeeded();
  return redis().get<ColdTemplate>(K.template(id));
}

export async function createTemplate(input: TemplateInput): Promise<ColdTemplate> {
  const now = Date.now();
  const t: ColdTemplate = { id: randomUUID(), ...input, version: 1, createdAt: now, updatedAt: now, history: [] };
  await redis().set(K.template(t.id), t);
  await redis().zadd(K.templates, { score: now, member: t.id });
  return t;
}

/** Save a new version. The one it replaces goes to the top of the history (at most ten kept). */
export async function saveTemplate(id: string, input: TemplateInput): Promise<ColdTemplate | null> {
  const prev = await getTemplate(id);
  if (!prev) return null;
  const changed = prev.subject !== input.subject || prev.body !== input.body;
  const next: ColdTemplate = {
    ...prev,
    ...input,
    version: changed ? prev.version + 1 : prev.version,
    updatedAt: Date.now(),
    history: changed
      ? [{ version: prev.version, subject: prev.subject, body: prev.body, savedAt: prev.updatedAt }, ...(prev.history ?? [])].slice(0, HISTORY)
      : prev.history ?? [],
  };
  await redis().set(K.template(id), next);
  return next;
}

export async function setTemplateArchived(id: string, archived: boolean): Promise<ColdTemplate | null> {
  const prev = await getTemplate(id);
  if (!prev) return null;
  const next = { ...prev, archived, updatedAt: Date.now() };
  await redis().set(K.template(id), next);
  return next;
}

// ── Settings ─────────────────────────────────────────────────────────────────

export async function getSettings(): Promise<ColdSettings> {
  const stored = await redis().get<Partial<ColdSettings>>(K.settings);
  const merged = { ...DEFAULT_SETTINGS, ...(stored ?? {}) };
  // A signature saved before 2026-11-29 has the company name as plain text; link it on every read
  // (seed.ts), same as readLead normalizes an old lead's stage on every read. Never written back
  // here — the next real Sender setup save persists it, the same way any other edit would.
  return { ...merged, signature: withAgencyLink(merged.signature) };
}

export async function putSettings(s: ColdSettings): Promise<ColdSettings> {
  const next = { ...s, updatedAt: Date.now() };
  await redis().set(K.settings, next);
  return next;
}

// ── Sends ────────────────────────────────────────────────────────────────────

export async function recordSend(send: Omit<ColdSend, 'id'>): Promise<ColdSend> {
  const s: ColdSend = { id: randomUUID(), ...send };
  const r = redis();
  await r.set(K.send(s.id), s);
  await r.zadd(K.sends, { score: s.at, member: s.id });
  await r.zadd(K.lead(s.leadId), { score: s.at, member: s.id });
  return s;
}

async function sendsByIds(ids: string[]): Promise<ColdSend[]> {
  if (!ids.length) return [];
  const items = await Promise.all(ids.map((id) => redis().get<ColdSend>(K.send(id))));
  return items.filter((s): s is ColdSend => Boolean(s));
}

export async function listSends(limit = 200): Promise<ColdSend[]> {
  return sendsByIds(await redis().zrange<string[]>(K.sends, 0, limit - 1, { rev: true }));
}

export async function listLeadSends(leadId: string): Promise<ColdSend[]> {
  return sendsByIds(await redis().zrange<string[]>(K.lead(leadId), 0, -1, { rev: true }));
}

/** Midnight today on this machine's clock: "today" for the daily limit. */
export function startOfDay(now: number): number {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Today's delivered sends and the last delivered one. A failed send never counts. */
export async function sendStats(now = Date.now()): Promise<{ sentToday: number; lastSentAt: number | null }> {
  const r = redis();
  const ids = await r.zrange<string[]>(K.sends, startOfDay(now), now, { byScore: true });
  const today = (await sendsByIds(ids)).filter((s) => s.status === 'sent');
  const last = today.length ? Math.max(...today.map((s) => s.at)) : null;
  return { sentToday: today.length, lastSentAt: last };
}

// ── Opt-outs ─────────────────────────────────────────────────────────────────

export async function listSuppression(): Promise<Suppression[]> {
  const all = (await redis().hgetall<Record<string, Suppression>>(K.suppress)) ?? {};
  return Object.values(all).sort((a, b) => b.at - a.at);
}

export async function suppressionEntries(): Promise<string[]> {
  return redis().hkeys(K.suppress);
}

export async function addSuppression(s: Suppression): Promise<void> {
  await redis().hset(K.suppress, { [s.entry]: s });
}

export async function removeSuppression(entry: string): Promise<boolean> {
  return (await redis().hdel(K.suppress, entry)) > 0;
}

// ── Idempotency ──────────────────────────────────────────────────────────────

/** True the first time a key is claimed in ten minutes: a double click sends once. */
export async function claimSend(key: string): Promise<boolean> {
  return (await redis().set(K.claim(key), Date.now(), { nx: true, ex: 600 })) === 'OK';
}
