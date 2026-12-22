/**
 * Where a text sent to a client's number goes: the agency's inbound webhook, which files it in that
 * client's Inbox.
 *
 * Until 2026-12-22 a number was bought with an address for calls and none for texts, so a customer
 * who texted the business got no answer and nobody ever saw it.
 *
 * A Messaging Service may take over a number's texts with an address of its own. JDD's and every
 * client's point at the same webhook, so either way the text arrives.
 */

/** `www`, because the bare domain redirects. */
export const TEXT_ADDRESS = 'https://www.juneaudigitaldesigns.com/api/webhooks/twilio-sms';

/** Twilio's own placeholder on a new number. */
const PLACEHOLDER = /^https?:\/\/demo\.twilio\.com\//i;

/**
 * Give a number already in use its address for texts. One somebody set is left alone. Reads it back:
 * `ok` means Twilio holds it. `client` is the Twilio SDK client.
 */
export async function ensureTextAddress({ client, phoneNumber }) {
  const [num] = await client.incomingPhoneNumbers.list({ phoneNumber, limit: 1 });
  if (!num) return { ok: false, reason: 'Twilio does not list this number on the account' };
  if (num.smsUrl === TEXT_ADDRESS) return { ok: true, changed: false };
  if (num.smsUrl && !PLACEHOLDER.test(num.smsUrl)) return { ok: false, reason: 'its texts already go somewhere JDD did not set' };
  await client.incomingPhoneNumbers(num.sid).update({ smsUrl: TEXT_ADDRESS, smsMethod: 'POST' });
  const after = await client.incomingPhoneNumbers(num.sid).fetch();
  return after.smsUrl === TEXT_ADDRESS ? { ok: true, changed: true } : { ok: false, reason: 'Twilio did not keep the address' };
}
