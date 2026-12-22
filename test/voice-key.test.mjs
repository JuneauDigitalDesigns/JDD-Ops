/**
 * The key in a client number's Twilio address (lib/voice-key.js).
 *
 * The danger is order. If a site expects a key its number doesn't carry, it refuses its own callers,
 * and nothing looks wrong. So the key is recorded only once Twilio is read back holding it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildClientEnvLines } from '../lib/client-env.js';
import { lockVoiceAddress, newVoiceKey, voiceAddressMatches, withoutVoiceKey, withVoiceKey } from '../lib/voice-key.js';
import { envLinesToObject } from '../lib/onboard-checks.js';
import { makeIntake } from './helpers/fixtures.mjs';

const URL_ = 'https://acme.vercel.app/api/voice';
const KEY = newVoiceKey();

function twilioWith(voiceUrl, { keeps = true } = {}) {
  const state = { voiceUrl, updates: 0 };
  const one = () => ({
    update: async (p) => { state.updates++; if (keeps) Object.assign(state, p); return state; },
    fetch: async () => ({ voiceUrl: state.voiceUrl }),
  });
  const incomingPhoneNumbers = Object.assign(one, { list: async () => (voiceUrl === null ? [] : [{ sid: 'PN1', voiceUrl }]) });
  return { client: { incomingPhoneNumbers }, state };
}

test('keys are long, and different every time', () => {
  assert.match(KEY, /^[0-9a-f]{48}$/);
  assert.notEqual(KEY, newVoiceKey());
});

test('a number in use gets the key and keeps its address', async () => {
  const { client, state } = twilioWith(URL_);
  assert.deepEqual(await lockVoiceAddress({ client, phoneNumber: '+1', key: KEY }), { ok: true, reason: null });
  assert.equal(state.voiceUrl, `${URL_}?k=${KEY}`);
});

test('not ok unless Twilio is read back holding it', async () => {
  const { client } = twilioWith(URL_, { keeps: false });
  assert.equal((await lockVoiceAddress({ client, phoneNumber: '+1', key: KEY })).ok, false);
});

test("a number that isn't on a client site's phone route is left alone", async () => {
  for (const url of [null, '', 'https://webhooks.twilio.com/v1/Accounts/AC1/Flows/FW1']) {
    const { client, state } = twilioWith(url);
    assert.equal((await lockVoiceAddress({ client, phoneNumber: '+1', key: KEY })).ok, false);
    assert.equal(state.updates, 0);
  }
});

test('the check sees a missing or wrong key, and never mistakes a key for the wrong address', () => {
  assert.equal(voiceAddressMatches(`${URL_}?k=${KEY}`, URL_, KEY), true);
  assert.equal(voiceAddressMatches(URL_, URL_, KEY), false, 'this site is refusing its callers');
  assert.equal(voiceAddressMatches(`${URL_}?k=other`, URL_, KEY), false);
  assert.equal(voiceAddressMatches(`${URL_}?k=${KEY}`, URL_, undefined), true, 'a site with no key ignores it');
  assert.equal(voiceAddressMatches(URL_, URL_, undefined), true);
  assert.equal(voiceAddressMatches('https://other.vercel.app/api/voice', URL_, undefined), false);
  assert.equal(withoutVoiceKey(withVoiceKey(URL_, KEY)), URL_);
});

const envOf = (over = {}) =>
  envLinesToObject(
    buildClientEnvLines({ siteSlug: 'f', plan: 'growth', content: makeIntake().sites[0], webOnly: false, prev: {}, env: {}, ...over }).lines,
  );

test('the settings file keeps a key and press 1, and never makes a key up', () => {
  assert.equal(envOf().VOICE_ROUTE_KEY, undefined, 'a key the number does not carry would refuse every call');
  assert.equal(envOf().CLIENT_FORWARD_PRESS_1, undefined);
  const kept = envOf({ prev: { VOICE_ROUTE_KEY: KEY, CLIENT_FORWARD_PRESS_1: 'on' } });
  assert.deepEqual([kept.VOICE_ROUTE_KEY, kept.CLIENT_FORWARD_PRESS_1], [KEY, 'on']);
  assert.equal(envOf({ plan: 'website', prev: { VOICE_ROUTE_KEY: KEY } }).VOICE_ROUTE_KEY, undefined);
});
