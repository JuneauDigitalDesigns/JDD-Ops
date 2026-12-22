/**
 * The private key in a client number's Twilio address: `https://<site>/api/voice?k=<key>`.
 *
 * Until 2026-12-22 a site's phone routes answered anyone. The answer to a plain POST holds the
 * owner's own phone number, and a second one opens a call with the AI that JDD pays for. Twilio
 * signs its requests, but checking the signature needs JDD's master Twilio login, which must never
 * be on a client's site. So each number carries a key only Twilio and that site know.
 *
 * **The number's address first, the site's setting second, always.** The routes check the key only
 * when `VOICE_ROUTE_KEY` is set, and ignore an extra `k`. Set the other way round, a live site would
 * refuse its own callers until the number caught up.
 */

import { randomBytes } from 'node:crypto';

export const newVoiceKey = () => randomBytes(24).toString('hex');

export function withVoiceKey(url, key) {
  const u = new URL(url);
  u.searchParams.delete('k');
  if (key) u.searchParams.set('k', key);
  return u.toString();
}

/** The same address, safe to print or show. */
export const withoutVoiceKey = (url) => (url ? withVoiceKey(url, null) : url);

/**
 * Does the number point where it should, with the key the site expects? A site with no key accepts
 * any address, so a number that has one is still right.
 */
export function voiceAddressMatches(actual, expected, key) {
  if (!actual) return false;
  try {
    if (withoutVoiceKey(actual) !== withoutVoiceKey(expected)) return false;
    return !key || new URL(actual).searchParams.get('k') === key;
  } catch {
    return false;
  }
}

/**
 * Add a key to a number that is already in use. Reads the number back, and answers `ok` only when
 * Twilio holds the new address: the caller records the key on `ok` and never otherwise.
 *
 * `client` is the Twilio SDK client, passed in so this stays testable.
 */
export async function lockVoiceAddress({ client, phoneNumber, key }) {
  const [num] = await client.incomingPhoneNumbers.list({ phoneNumber, limit: 1 });
  if (!num) return { ok: false, reason: 'the Twilio account does not own this number' };
  let path = null;
  try {
    path = new URL(num.voiceUrl).pathname;
  } catch {
    /* unset or not an address: handled below */
  }
  if (path !== '/api/voice') return { ok: false, reason: "the number doesn't point at a client site's /api/voice" };
  const want = withVoiceKey(num.voiceUrl, key);
  await client.incomingPhoneNumbers(num.sid).update({ voiceUrl: want });
  const after = await client.incomingPhoneNumbers(num.sid).fetch();
  return after.voiceUrl === want ? { ok: true, reason: null } : { ok: false, reason: 'Twilio did not keep the new address' };
}
