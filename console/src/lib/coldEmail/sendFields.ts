/**
 * What POST /api/coldmail/send reads off its request, before any lead/template lookup or check.
 * Client-safe and pure, so the two parsers are tested directly rather than only through the route.
 *
 * Two shapes reach here:
 * - JSON, the ordinary case, byte-for-byte unchanged since before the attachment override;
 * - multipart/form-data, only when the operator picked a one-email-only attachment on the review
 *   screen (Xander's request, 2026-11-30): the same fields as plain form text, `notes` JSON-encoded,
 *   plus a file field `attachment`. The route reads that file itself (prepareAsset in assets.ts);
 *   this module only reads the surrounding text fields the same way either body shape gives them.
 */
export interface SendFields {
  leadId: string | null;
  templateId: string | null;
  templateVersion: number | null;
  to: string | null;
  subject: string | null;
  body: string | null;
  idempotencyKey: string | null;
  notes: { websiteObservations?: unknown; personalNote?: unknown };
  overrideRestricted: boolean;
  moveToContacted: boolean;
}

const s = (v: unknown, max: number): string | null => (typeof v === 'string' && v.length <= max ? v : null);

export function fieldsFromJson(b: Record<string, unknown> | null): SendFields {
  return {
    leadId: s(b?.leadId, 100),
    templateId: s(b?.templateId, 100),
    templateVersion: typeof b?.templateVersion === 'number' ? b.templateVersion : null,
    to: s(b?.to, 320),
    subject: s(b?.subject, 300)?.replace(/[\r\n]+/g, ' ').trim() ?? null,
    body: s(b?.body, 20_000)?.replace(/\r\n?/g, '\n').trim() ?? null,
    idempotencyKey: s(b?.idempotencyKey, 100),
    notes: (b?.notes ?? {}) as SendFields['notes'],
    overrideRestricted: b?.overrideRestricted === true,
    moveToContacted: b?.moveToContacted === true,
  };
}

/** The same fields as `fieldsFromJson`, read as plain form text instead (`notes` arrives JSON-encoded). */
export function fieldsFromForm(form: FormData): SendFields {
  const t = (k: string) => (typeof form.get(k) === 'string' ? (form.get(k) as string) : null);
  const versionRaw = t('templateVersion');
  let notes: SendFields['notes'] = {};
  try {
    const parsed = JSON.parse(t('notes') ?? '{}');
    if (parsed && typeof parsed === 'object') notes = parsed as SendFields['notes'];
  } catch {
    notes = {};
  }
  return {
    leadId: s(t('leadId'), 100),
    templateId: s(t('templateId'), 100),
    templateVersion: versionRaw !== null && Number.isFinite(Number(versionRaw)) ? Number(versionRaw) : null,
    to: s(t('to'), 320),
    subject: s(t('subject'), 300)?.replace(/[\r\n]+/g, ' ').trim() ?? null,
    body: s(t('body'), 20_000)?.replace(/\r\n?/g, '\n').trim() ?? null,
    idempotencyKey: s(t('idempotencyKey'), 100),
    notes,
    overrideRestricted: t('overrideRestricted') === 'true',
    moveToContacted: t('moveToContacted') === 'true',
  };
}
