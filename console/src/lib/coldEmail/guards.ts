/**
 * Everything that must be true before a cold email goes out. Client-safe and pure.
 *
 * The lead card's checklist and the send route call this same function, so the button and the
 * server can never disagree: the browser shows the list, the server re-runs it with its own
 * readings and refuses on any blocking failure.
 */
import { leadRestrictedState } from '@/lib/leadFacts';
import type { QueuedLead } from '@/lib/leadTypes';
import { blanksIn, blankLabel, hasBlank } from './fill';
import { paragraphs } from './render';
import type { ColdSettings, TemplateFit } from './types';

export const normalizeEmail = (s: string | null | undefined): string => (s ?? '').trim().toLowerCase();

/** A plain address: one @, a dot in the domain, no spaces. Not a full RFC parser, on purpose. */
export const isEmail = (s: string): boolean => /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[a-z]{2,}$/i.test(s.trim());

export const emailDomain = (s: string): string => normalizeEmail(s).split('@')[1] ?? '';

/** Suppression entries are an address or `@domain`; either one stops the send. */
export function isSuppressed(address: string, entries: Iterable<string>): boolean {
  const a = normalizeEmail(address);
  const d = `@${emailDomain(a)}`;
  for (const e of entries) if (e === a || e === d) return true;
  return false;
}

/** Whether the template says something true about this lead. */
export function fitsLead(fit: TemplateFit, lead: Pick<QueuedLead, 'websiteUrl'>): boolean {
  const has = Boolean(lead.websiteUrl?.trim());
  return fit === 'any' || (fit === 'has-website' ? has : !has);
}

export const FIT_LABEL: Record<TemplateFit, string> = {
  'no-website': 'No website',
  'has-website': 'Has a website',
  any: 'Any lead',
};

export interface SendFacts {
  lead: QueuedLead;
  to: string;
  subject: string;
  body: string;
  fit: TemplateFit;
  settings: ColdSettings;
  hasFlyer: boolean;
  smtpReady: boolean;
  suppressed: boolean;
  /** The recipient's domain accepts mail; null when it couldn't be checked. */
  mx: boolean | null;
  sentToday: number;
  lastSentAt: number | null;
  lastToLeadAt: number | null;
  overrideRestricted: boolean;
  now: number;
}

export interface Check {
  id: string;
  ok: boolean;
  /** A failed blocking check stops the send; a failed warning only shows. */
  blocking: boolean;
  label: string;
  detail?: string;
}

const STATE_NAME = { ME: 'Maine', UT: 'Utah', CA: 'California' } as const;

const clock = (ms: number) => new Date(ms).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export function sendChecks(f: SendFacts): { checks: Check[]; ok: boolean } {
  const checks: Check[] = [];
  const add = (c: Check) => checks.push(c);
  const to = normalizeEmail(f.to);
  const leadEmail = normalizeEmail(f.lead.email);

  if (!leadEmail) add({ id: 'address', ok: false, blocking: true, label: 'No email on file', detail: 'Add one on the Overview tab.' });
  else if (!isEmail(leadEmail)) add({ id: 'address', ok: false, blocking: true, label: 'Email address looks wrong', detail: leadEmail });
  else if (to !== leadEmail) add({ id: 'address', ok: false, blocking: true, label: 'Address changed', detail: 'The card’s email changed. Reopen the email to send to the new one.' });
  else if (f.mx === false) add({ id: 'address', ok: false, blocking: true, label: 'That domain doesn’t take email', detail: `${emailDomain(to)} has no mail server. Check the address for a typo.` });
  else if (f.mx === null) add({ id: 'address', ok: false, blocking: true, label: 'Couldn’t check the address', detail: 'The domain lookup failed. Try again in a moment.' });
  else add({ id: 'address', ok: true, blocking: true, label: 'Address checks out', detail: `${emailDomain(to)} accepts mail` });

  add(f.suppressed
    ? { id: 'optout', ok: false, blocking: true, label: 'Opted out', detail: 'This address asked not to be emailed.' }
    : { id: 'optout', ok: true, blocking: true, label: 'Not on the opt-out list' });

  const missing = [...blanksIn(f.subject), ...blanksIn(f.body)].filter((k, i, a) => a.indexOf(k) === i);
  if (missing.length || hasBlank(f.subject) || hasBlank(f.body)) {
    add({ id: 'blanks', ok: false, blocking: true, label: missing.length === 1 ? '1 blank empty' : `${missing.length || 'Some'} blanks empty`, detail: missing.map(blankLabel).join(', ') });
  } else if (!f.subject.trim() || !f.body.trim()) {
    add({ id: 'blanks', ok: false, blocking: true, label: 'Subject or body is empty' });
  } else {
    add({ id: 'blanks', ok: true, blocking: true, label: 'Every blank filled' });
  }

  const fits = fitsLead(f.fit, f.lead);
  add({
    id: 'fit', ok: fits, blocking: true,
    label: fits ? 'Template fits this lead' : 'Template doesn’t fit this lead',
    detail: f.fit === 'any' ? undefined
      : fits ? (f.fit === 'no-website' ? 'No website on file' : 'Website on file')
      : f.fit === 'no-website' ? 'It says they have no website, and the card has one.' : 'It’s about their website, and the card has none. Add it on the Business tab.',
  });

  if (f.lastToLeadAt && f.now - f.lastToLeadAt < f.settings.repeatWarnDays * 86_400_000) {
    const days = Math.floor((f.now - f.lastToLeadAt) / 86_400_000);
    add({ id: 'repeat', ok: false, blocking: false, label: days === 0 ? 'Already emailed today' : `Emailed ${days} day${days === 1 ? '' : 's'} ago`, detail: `Within ${f.settings.repeatWarnDays} days. It can still go.` });
  } else {
    add({ id: 'repeat', ok: true, blocking: false, label: f.lastToLeadAt ? 'Not emailed recently' : 'Not emailed before' });
  }

  const s = f.settings;
  const footMissing = [!s.postalAddress.trim() && 'postal address', !s.optOutLine.trim() && 'opt-out line', !s.adLine.trim() && 'ad line'].filter(Boolean) as string[];
  add(footMissing.length
    ? { id: 'footer', ok: false, blocking: true, label: 'Footer lines missing', detail: `Set the ${footMissing.join(', ')} in Sender setup.` }
    : { id: 'footer', ok: true, blocking: true, label: 'Postal address, opt-out line and ad line set' });
  if (!s.signature.trim()) add({ id: 'signature', ok: false, blocking: true, label: 'No signature', detail: 'Set it in Sender setup.' });

  add(f.hasFlyer
    ? { id: 'flyer', ok: true, blocking: true, label: 'Flyer attached' }
    : { id: 'flyer', ok: false, blocking: true, label: 'No flyer', detail: 'Upload it in Sender setup.' });

  if (!f.smtpReady) add({ id: 'smtp', ok: false, blocking: true, label: 'Zoho password not set', detail: 'Add COLD_EMAIL_SMTP_PASS to console/.env.local.' });

  if (f.sentToday >= s.dailyCap) {
    add({ id: 'limit', ok: false, blocking: true, label: 'Today’s limit reached', detail: `${f.sentToday} of ${s.dailyCap} sent. More tomorrow.` });
  } else if (f.lastSentAt && f.now - f.lastSentAt < s.minGapMinutes * 60_000) {
    add({ id: 'limit', ok: false, blocking: true, label: 'Too soon after the last email', detail: `The next one can go at ${clock(f.lastSentAt + s.minGapMinutes * 60_000)}.` });
  } else {
    add({ id: 'limit', ok: true, blocking: true, label: 'Within today’s limit', detail: `${f.sentToday} of ${s.dailyCap} sent today` });
  }

  const st = leadRestrictedState(f.lead);
  if (st) {
    const allowed = s.restrictedStates === 'warn' && f.overrideRestricted;
    add({
      id: 'state', ok: allowed, blocking: true,
      label: `Lead is in ${STATE_NAME[st]}`,
      detail: s.restrictedStates === 'block' ? 'No clients in Maine, Utah or California for now.' : allowed ? 'Sending anyway, as ticked.' : 'No clients in Maine, Utah or California for now. Tick “Send anyway” to send.',
    });
  }

  if (paragraphs(f.body).some((p) => p.length === 1 && /^P\.S\.?$/.test(p[0]))) {
    add({ id: 'ps', ok: false, blocking: false, label: 'The P.S. line is empty', detail: 'It will go out as a bare “P.S.”.' });
  }

  return { checks, ok: checks.every((c) => c.ok || !c.blocking) };
}
