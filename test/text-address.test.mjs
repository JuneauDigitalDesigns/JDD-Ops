/**
 * Texts to a client's number (lib/text-address.js). Until 2026-12-22 a number was bought with no
 * address for texts, so a customer's text to the business went nowhere, with no error to find.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ensureTextAddress, TEXT_ADDRESS } from '../lib/text-address.js';

function twilioWith(smsUrl, { keeps = true } = {}) {
  const state = { smsUrl, updates: 0 };
  const one = () => ({
    update: async (p) => { state.updates++; if (keeps) Object.assign(state, p); },
    fetch: async () => ({ smsUrl: state.smsUrl }),
  });
  const list = async () => (smsUrl === null ? [] : [{ sid: 'PN1', smsUrl }]);
  return { client: { incomingPhoneNumbers: Object.assign(one, { list }) }, state };
}

test('a number with no address for texts, or only the placeholder, gets the webhook', async () => {
  for (const before of ['', 'https://demo.twilio.com/welcome/sms/reply/']) {
    const { client, state } = twilioWith(before);
    assert.deepEqual(await ensureTextAddress({ client, phoneNumber: '+1' }), { ok: true, changed: true });
    assert.equal(state.smsUrl, TEXT_ADDRESS);
  }
});

test('one already right, or set by somebody, is not touched', async () => {
  const right = twilioWith(TEXT_ADDRESS);
  assert.deepEqual(await ensureTextAddress({ client: right.client, phoneNumber: '+1' }), { ok: true, changed: false });
  const other = twilioWith('https://example.com/theirs');
  assert.equal((await ensureTextAddress({ client: other.client, phoneNumber: '+1' })).ok, false);
  assert.equal(right.state.updates + other.state.updates, 0);
});

test('not ok unless Twilio is read back holding it', async () => {
  assert.equal((await ensureTextAddress({ client: twilioWith('', { keeps: false }).client, phoneNumber: '+1' })).ok, false);
  assert.equal((await ensureTextAddress({ client: twilioWith(null).client, phoneNumber: '+1' })).ok, false);
});

test('onboard.js buys a number with it, and gives it to one it reuses', () => {
  const src = readFileSync(new URL('../onboard.js', import.meta.url), 'utf8');
  assert.match(src, /incomingPhoneNumbers\.create\(\{[^}]*smsUrl: TEXT_ADDRESS/);
  assert.match(src, /await setTextAddress\(existingNumber\)/);
});
