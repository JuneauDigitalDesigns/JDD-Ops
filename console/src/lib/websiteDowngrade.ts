import { toE164, type CallHistory } from '@jdd/schema';

/**
 * Pure rules for moving a Pro client down to the website plan (D7: operator
 * initiated, at the end of the paid period). The route that does the work is
 * app/api/manage/plan/downgrade/execute-website/route.ts.
 */

/**
 * The keys that mean "this site has a receptionist". onboard.js REFUSES to re-run a website site
 * while any of the first five are still in .env.local, so the release must clear them first. They
 * are also taken off the Vercel project: a stale TWILIO_NUMBER there is inert but wrong.
 *
 * AIRTABLE_BASE_ID is deliberately NOT here. B4: the base and its call log stay, and the portal
 * keeps reading past calls through it.
 */
export const VOICE_KEYS = [
  'TWILIO_NUMBER',
  'RETELL_AGENT_ID',
  'RETELL_LLM_ID',
  'MAKE_POST_CALL_HOOK_ID',
  'MAKE_POST_CALL_SCENARIO_ID',
  'RETELL_POST_CALL_WEBHOOK_URL',
  'RETELL_API_KEY',
  'RETELL_SIP_DOMAIN',
  'CLIENT_FORWARD_PHONE',
  'CLIENT_FORWARD_RING_SECONDS',
  'BUSINESS_PHONE',
] as const;

/** Never cleared by a downgrade. */
export const KEPT_KEYS = ['AIRTABLE_BASE_ID'] as const;

/**
 * What the portal needs to keep showing past calls, captured BEFORE any live id goes. Null when
 * the site never had a call log (nothing to keep).
 */
export function callHistoryFor(
  env: Record<string, string | undefined>,
  endedAt: number,
): CallHistory | null {
  const base = (env.AIRTABLE_BASE_ID ?? '').trim();
  if (!base) return null;
  const agent = (env.RETELL_AGENT_ID ?? '').trim();
  return { airtableBaseId: base, retellAgentId: agent || null, endedAt };
}

/**
 * The number to put back on the public site. A client who chose a different phone to ring first has
 * BUSINESS_PHONE, the number their customers know; CLIENT_FORWARD_PHONE is then the owner's cell and
 * must never be published.
 */
export function publicPhoneOf(env: Record<string, string | undefined>): string | undefined {
  return env.BUSINESS_PHONE?.trim() || env.CLIENT_FORWARD_PHONE;
}

/**
 * Put the owner's own line back on the site. A site with a receptionist advertises the JDD number
 * (`brand.phone`), and the owner's real line lives only in CLIENT_FORWARD_PHONE, so clearing that
 * key without restoring it would leave the site showing a number the downgrade is about to stop
 * answering. Returns null when there is no owner line to restore (the caller must then refuse).
 */

export function restoreOwnerPhone<T extends { brand?: Record<string, unknown> }>(
  site: T,
  ownerPhone: string | undefined,
): T | null {
  const e164 = toE164((ownerPhone ?? '').trim());
  if (!e164) return null;
  return { ...site, brand: { ...(site.brand ?? {}), phone: ownerPhone!.trim(), phoneHref: `tel:${e164}` } };
}

/** The day the released number may go back, 30 days after the plan change, for the operator. */
export function numberReleaseDate(effectiveAt: number): string {
  return new Date(effectiveAt + 30 * 24 * 3600 * 1000).toISOString().slice(0, 10);
}

/**
 * `.env.local` text with the named keys' lines removed (the line goes, not just the value:
 * onboard.js tests for presence, so an empty assignment is not "gone"). Keeps the file's line
 * endings and its comments. Pure, so the real rule can be tested.
 */
export function stripEnvKeys(text: string, keys: readonly string[]): { text: string; removed: string[] } {
  const crlf = String.fromCharCode(13, 10);
  const lf = String.fromCharCode(10);
  const eol = text.includes(crlf) ? crlf : lf;
  const drop = new Set(keys);
  const removed: string[] = [];
  const kept = text.split(eol).filter((line) => {
    const t = line.trim();
    const eq = t.indexOf('=');
    if (!t || t.startsWith('#') || eq === -1) return true;
    const key = t.slice(0, eq).trim();
    if (!drop.has(key)) return true;
    removed.push(key);
    return false;
  });
  if (!removed.length) return { text, removed };
  let body = kept.join(eol);
  while (body.endsWith(eol)) body = body.slice(0, -eol.length);
  return { text: body + eol, removed };
}
