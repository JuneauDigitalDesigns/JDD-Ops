import 'server-only';
import { promises as dns } from 'node:dns';
import { findMockupHolding } from '@/lib/mockupStore';
import { opsRoot } from '@/lib/paths';
import type { QueuedLead } from '@/lib/leadTypes';
import { readAsset } from './assets';
import { emailDomain, isEmail, isSuppressed, normalizeEmail } from './guards';
import { smtpReady } from './mailer';
import { getSettings, listLeadSends, sendStats, suppressionEntries } from './store';
import type { ColdSend, ColdSettings } from './types';

/** Whether the domain takes mail: true, false (no such domain or no mail server), or null (couldn't tell). */
export async function domainTakesMail(domain: string, timeoutMs = 5000): Promise<boolean | null> {
  if (!domain) return false;
  const lookup = dns.resolveMx(domain).then((mx) => mx.some((r) => r.exchange && r.exchange !== '.'));
  const timeout = new Promise<null>((res) => setTimeout(() => res(null), timeoutMs));
  try {
    return await Promise.race([lookup, timeout]);
  } catch (e) {
    const code = (e as { code?: string })?.code;
    return code === 'ENOTFOUND' || code === 'ENODATA' ? false : null;
  }
}

export interface LeadMailContext {
  to: string;
  mx: boolean | null;
  suppressed: boolean;
  sends: ColdSend[];
  lastToLeadAt: number | null;
  sentToday: number;
  lastSentAt: number | null;
  settings: ColdSettings;
  hasFlyer: boolean;
  smtpReady: boolean;
  mockupLink: string | null;
}

/** Everything the lead card's checklist and the send route read, in one place. */
export async function leadMailContext(lead: QueuedLead, now = Date.now()): Promise<LeadMailContext> {
  const to = normalizeEmail(lead.email);
  const [mx, entries, sends, stats, settings, holding] = await Promise.all([
    to && isEmail(to) ? domainTakesMail(emailDomain(to)) : Promise.resolve(false),
    suppressionEntries(),
    listLeadSends(lead.id),
    sendStats(now),
    getSettings(),
    findMockupHolding(opsRoot(), lead.id).catch(() => null),
  ]);
  const delivered = sends.filter((s) => s.status === 'sent');
  return {
    to,
    mx,
    suppressed: to ? isSuppressed(to, entries) : false,
    sends,
    lastToLeadAt: delivered.length ? Math.max(...delivered.map((s) => s.at)) : null,
    sentToday: stats.sentToday,
    lastSentAt: stats.lastSentAt,
    settings,
    hasFlyer: Boolean(readAsset('flyer')),
    smtpReady: smtpReady(),
    mockupLink: holding?.liveHost ? `https://${holding.liveHost}` : null,
  };
}
