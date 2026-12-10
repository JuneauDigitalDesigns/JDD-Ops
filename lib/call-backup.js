/**
 * What rings when a client's own site can't answer a call.
 *
 * Every call goes to the client site's /api/voice first. When that site is down, Twilio has
 * nothing to do with the call and hangs up on the caller, so the number also carries a fallback
 * (`VoiceFallbackUrl`): a one-step Studio flow, hosted by Twilio, that rings the owner's phone.
 *
 * Why a Studio flow:
 *   - It shares nothing with what failed. The agency site is on the same Vercel account, so it
 *     would go down in the same outages.
 *   - The owner's number stays in the flow. A hosted forwarding URL would carry it in the query
 *     string.
 *
 * The other half of the backup, the AI receptionist being unreachable while the site is up, is
 * inside lib/site-routes/no-answer.route.ts.
 *
 * Nothing records which flow is whose: the number's own fallback URL names it. An interrupted run
 * finds its flow again by name instead of making a second one.
 *
 * Plain fetch, no environment: onboard.js, the script and the console each pass credentials in.
 */

import { toE164 } from '@jdd/schema';

const API = 'https://api.twilio.com/2010-04-01';
const STUDIO = 'https://studio.twilio.com/v2';

/** Flows this module made start with this. Any other fallback is somebody's own, and is left alone. */
export const CALL_BACKUP_PREFIX = 'JDD call backup: ';

/** Long enough for the owner's own voicemail to pick up: here it is the last resort, not a race. */
export const BACKUP_RING_SECONDS = 45;

const FLOW_URL = /^https:\/\/webhooks\.twilio\.com\/v1\/Accounts\/(AC[0-9a-f]{32})\/Flows\/(FW[0-9a-f]{32})$/i;

export function callBackupUrl(accountSid, flowSid) {
  return `https://webhooks.twilio.com/v1/Accounts/${accountSid}/Flows/${flowSid}`;
}

/** The flow: an incoming call rings the owner, shown as the client's own number. */
export function callBackupDefinition({ phoneNumber, ownerPhone }) {
  return {
    description: 'Rings the business owner when their website cannot answer the call.',
    states: [
      {
        name: 'Trigger',
        type: 'trigger',
        transitions: [
          { event: 'incomingMessage' },
          { event: 'incomingCall', next: 'ring_owner' },
          { event: 'incomingConversationMessage' },
          { event: 'incomingRequest' },
          { event: 'incomingParent' },
        ],
        properties: { offset: { x: 0, y: 0 } },
      },
      {
        name: 'ring_owner',
        type: 'connect-call-to',
        transitions: [{ event: 'callCompleted' }, { event: 'hangup' }],
        properties: {
          offset: { x: 0, y: 200 },
          caller_id: phoneNumber,
          noun: 'number',
          to: ownerPhone,
          timeout: BACKUP_RING_SECONDS,
        },
      },
    ],
    initial_state: 'Trigger',
    flags: { allow_concurrent_calls: true },
  };
}

function twilio({ accountSid, authToken }) {
  const auth = `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`;
  return async (method, url, form) => {
    const res = await fetch(url, {
      method,
      headers: { Authorization: auth },
      ...(form ? { body: new URLSearchParams(form) } : {}),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.status === 404) return null;
    if (!res.ok) {
      const detail = await res.json().catch(() => null);
      throw new Error(`Twilio ${res.status}${detail?.message ? `: ${detail.message}` : ''}`);
    }
    return res.status === 204 ? {} : res.json();
  };
}

const ringsOwner = (flow, want) => {
  const p = flow?.definition?.states?.find((s) => s.type === 'connect-call-to')?.properties;
  return Boolean(
    p && flow.status === 'published' && p.to === want.ownerPhone && p.caller_id === want.phoneNumber && Number(p.timeout) === BACKUP_RING_SECONDS,
  );
};

/** The number, its flow, and how they compare with what they should be. Throws on a vendor error. */
async function inspect(call, accountSid, want) {
  const list = await call('GET', `${API}/Accounts/${accountSid}/IncomingPhoneNumbers.json?PhoneNumber=${encodeURIComponent(want.phoneNumber)}`);
  const number = list?.incoming_phone_numbers?.find((n) => n.phone_number === want.phoneNumber);
  if (!number) return { state: 'no-number' };

  const url = number.voice_fallback_url || null;
  const base = { numberSid: number.sid, voiceUrl: number.voice_url || null, url };
  if (!url) return { ...base, state: 'none' };
  const [, account, flowSid] = FLOW_URL.exec(url) ?? [];
  if (!flowSid || account !== accountSid) return { ...base, state: 'other' };

  const flow = await call('GET', `${STUDIO}/Flows/${flowSid}`);
  // The number points at a flow that no longer exists: as good as no fallback.
  if (!flow) return { ...base, state: 'none' };
  if (!String(flow.friendly_name).startsWith(CALL_BACKUP_PREFIX)) return { ...base, state: 'other' };
  return { ...base, flowSid, state: ringsOwner(flow, want) ? 'ok' : 'stale' };
}

/** Check the two numbers. Returns the normalized pair, or the reason they can't be used. */
function wanted({ phoneNumber, ownerPhone }) {
  const want = { phoneNumber: toE164(phoneNumber ?? ''), ownerPhone: toE164(ownerPhone ?? '') };
  if (!want.phoneNumber) return { reason: 'No TWILIO_NUMBER for this site' };
  if (!want.ownerPhone) return { reason: 'CLIENT_FORWARD_PHONE is missing or is not a phone number' };
  if (want.phoneNumber === want.ownerPhone) return { reason: "CLIENT_FORWARD_PHONE is the JDD number itself, so the backup would ring the number that's failing" };
  return { want };
}

/**
 * Read only. `state`:
 *   'ok'        calls ring the owner if the site is down
 *   'none'      no backup
 *   'stale'     it rings a number that is no longer the owner's
 *   'other'     a fallback this module didn't make
 *   'no-number' the account doesn't own the number
 *   null        could not check, with `reason`
 */
export async function probeCallBackup({ accountSid, authToken, phoneNumber, ownerPhone }) {
  if (!accountSid || !authToken) return { state: null, reason: 'Twilio credentials are not set' };
  const { want, reason } = wanted({ phoneNumber, ownerPhone });
  if (!want) return { state: null, reason };
  try {
    return await inspect(twilio({ accountSid, authToken }), accountSid, want);
  } catch (err) {
    return { state: null, reason: err.message };
  }
}

/**
 * Give the number its backup, or bring it up to date. Safe to run again.
 * `{ ok, before, after, reason, noop? }`, never a throw.
 */
export async function ensureCallBackup({ accountSid, authToken, siteSlug, phoneNumber, ownerPhone }) {
  const fail = (reason) => ({ ok: false, reason });
  if (!accountSid || !authToken) return fail('Twilio credentials are not set in jdd-ops/.env');
  if (!siteSlug) return fail('No site slug given');
  const { want, reason } = wanted({ phoneNumber, ownerPhone });
  if (!want) return fail(reason);

  try {
    const call = twilio({ accountSid, authToken });
    const now = await inspect(call, accountSid, want);
    if (now.state === 'no-number') return fail(`The master Twilio account does not own ${want.phoneNumber}`);
    // A number that takes no calls (JDD's texting number) must not start ringing a person.
    if (!now.voiceUrl) return fail(`${want.phoneNumber} has no voice webhook, so it takes no calls`);
    if (now.state === 'other') return fail('This number already has a fallback that JDD did not set up. Left alone.');
    if (now.state === 'ok') return { ok: true, before: now.url, after: now.url, reason: 'already correct', noop: true };

    const friendlyName = `${CALL_BACKUP_PREFIX}${siteSlug}`;
    const form = {
      FriendlyName: friendlyName,
      Status: 'published',
      CommitMessage: 'JDD call backup',
      Definition: JSON.stringify(callBackupDefinition(want)),
    };
    const flowSid = now.flowSid ?? (await findFlow(call, friendlyName));
    const flow = await call('POST', flowSid ? `${STUDIO}/Flows/${flowSid}` : `${STUDIO}/Flows`, form);
    if (!flow?.sid) return fail('Twilio did not return the flow it made');

    const url = callBackupUrl(accountSid, flow.sid);
    if (now.url !== url) {
      await call('POST', `${API}/Accounts/${accountSid}/IncomingPhoneNumbers/${now.numberSid}.json`, {
        VoiceFallbackUrl: url,
        VoiceFallbackMethod: 'POST',
      });
    }

    // A 200 is not proof it stuck.
    const after = await inspect(call, accountSid, want);
    if (after.state !== 'ok') return fail(`Read back: the backup is "${after.state}"`);
    return { ok: true, before: now.url, after: after.url, reason: null };
  } catch (err) {
    return fail(`Twilio: ${err.message}`);
  }
}

async function findFlow(call, friendlyName) {
  let url = `${STUDIO}/Flows?PageSize=50`;
  while (url) {
    const page = await call('GET', url);
    const hit = page?.flows?.find((f) => f.friendly_name === friendlyName);
    if (hit) return hit.sid;
    url = page?.meta?.next_page_url ?? null;
  }
  return null;
}

/** Delete the flow behind a released number's fallback. Only ever one this module made. */
export async function removeCallBackupFlow({ accountSid, authToken, fallbackUrl }) {
  const [, account, flowSid] = FLOW_URL.exec(fallbackUrl ?? '') ?? [];
  if (!flowSid || account !== accountSid) return false;
  const call = twilio({ accountSid, authToken });
  const flow = await call('GET', `${STUDIO}/Flows/${flowSid}`);
  if (!flow || !String(flow.friendly_name).startsWith(CALL_BACKUP_PREFIX)) return false;
  await call('DELETE', `${STUDIO}/Flows/${flowSid}`);
  return true;
}
