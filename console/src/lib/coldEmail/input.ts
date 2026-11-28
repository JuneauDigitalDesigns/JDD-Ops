/**
 * What the Cold emails page sends, checked before it is stored. Client-safe and pure.
 */
import { unknownBlanks } from './fill';
import { isEmail } from './guards';
import { TEMPLATE_FITS, type ColdSettings, type TemplateFit } from './types';

type R<T> = { ok: true; value: T } | { ok: false; error: string };

const str = (v: unknown, max: number): string | null => (typeof v === 'string' && v.length <= max ? v : null);
const int = (v: unknown, min: number, max: number): number | null => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN;
  return Number.isInteger(n) && n >= min && n <= max ? n : null;
};

export interface TemplateInput { name: string; fit: TemplateFit; subject: string; body: string }

export function parseTemplate(raw: unknown): R<TemplateInput> {
  const b = (raw ?? {}) as Record<string, unknown>;
  const name = str(b.name, 80)?.trim();
  if (!name) return { ok: false, error: 'Give the template a name (up to 80 characters).' };
  if (!TEMPLATE_FITS.includes(b.fit as TemplateFit)) return { ok: false, error: 'Pick which leads it fits.' };
  const subject = str(b.subject, 200)?.replace(/[\r\n]+/g, ' ').trim();
  if (!subject) return { ok: false, error: 'The subject is empty (or over 200 characters).' };
  const body = str(b.body, 10_000)?.replace(/\r\n?/g, '\n').trim();
  if (!body) return { ok: false, error: 'The body is empty.' };
  const bad = [...unknownBlanks(subject), ...unknownBlanks(body)];
  if (bad.length) return { ok: false, error: `Not a lead field: ${bad.join(', ')}. Pick blanks from the list.` };
  return { ok: true, value: { name, fit: b.fit as TemplateFit, subject, body } };
}

/** A partial update to the settings. Only the keys sent change. */
export function parseSettings(raw: unknown, current: ColdSettings): R<ColdSettings> {
  const b = (raw ?? {}) as Record<string, unknown>;
  const next: ColdSettings = { ...current };
  const text = (k: 'signature' | 'postalAddress' | 'optOutLine' | 'adLine' | 'fromName', max: number) => {
    if (b[k] === undefined) return null;
    const v = str(b[k], max);
    if (v === null) return `${k} must be text of at most ${max} characters.`;
    next[k] = v.replace(/\r\n?/g, '\n').trim();
    return null;
  };
  for (const [k, max] of [['signature', 600], ['postalAddress', 300], ['optOutLine', 300], ['adLine', 300], ['fromName', 80]] as const) {
    const err = text(k, max);
    if (err) return { ok: false, error: err };
  }
  if (b.fromEmail !== undefined) {
    const v = str(b.fromEmail, 200)?.trim().toLowerCase();
    if (!v || !isEmail(v)) return { ok: false, error: 'The from address is not an email address.' };
    next.fromEmail = v;
  }
  const num = (k: 'dailyCap' | 'minGapMinutes' | 'repeatWarnDays', min: number, max: number, what: string) => {
    if (b[k] === undefined) return null;
    const n = int(b[k], min, max);
    if (n === null) return `${what} must be a whole number from ${min} to ${max}.`;
    next[k] = n;
    return null;
  };
  for (const err of [
    num('dailyCap', 1, 60, 'Emails a day'),
    num('minGapMinutes', 0, 120, 'Minutes between emails'),
    num('repeatWarnDays', 0, 365, 'The repeat window'),
  ]) if (err) return { ok: false, error: err };
  if (b.restrictedStates !== undefined) {
    if (b.restrictedStates !== 'block' && b.restrictedStates !== 'warn') return { ok: false, error: 'restrictedStates must be block or warn.' };
    next.restrictedStates = b.restrictedStates;
  }
  return { ok: true, value: next };
}

/** An opt-out entry: an address, or `@domain` for a whole business. Lower-cased. */
export function parseSuppressionEntry(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const v = raw.trim().toLowerCase();
  if (v.startsWith('@')) return /^@[a-z0-9.-]+\.[a-z]{2,}$/.test(v) ? v : null;
  return isEmail(v) ? v : null;
}
