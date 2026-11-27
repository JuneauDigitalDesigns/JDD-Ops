/**
 * Every site is verified in Search Console at go-live (Xander, D1, 2026-11-16).
 *
 * Google collects a property's search data only from the day it is added to an account
 * (support.google.com/webmasters/answer/34592). Until now verification was a button an operator
 * had to remember, so a site nobody remembered had no data the day it bought Search Growth, and
 * paid through months of waiting. Now every Deploy that pushes starts a background setup for the
 * site's live address, once the new build serves JDD's token file. These pin the two decisions
 * that make it safe to run on every deploy: verify only an address not already verified, and wait
 * for the file rather than failing against a build still in progress.
 *
 * Imports the pure rule only; the setup itself is server-only and runs Google's real calls.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  AUTO_VERIFY_INTERVAL_MS,
  AUTO_VERIFY_TIMEOUT_MS,
  decideAutoVerify,
  waitUntilServed,
} from '../src/lib/searchConsoleAutoVerifyRule.ts';

test('verifies an address that has no profile yet, or a new address (a custom domain is a new property)', () => {
  assert.deepEqual(decideAutoVerify({ property: 'https://acme.vercel.app/', profileProperty: null }), {
    verify: true,
    property: 'https://acme.vercel.app/',
  });
  assert.deepEqual(decideAutoVerify({ property: 'https://www.acme.com/', profileProperty: 'https://acme.vercel.app/' }), {
    verify: true,
    property: 'https://www.acme.com/',
  });
});

test('skips an address already verified, and a site Vercel has no address for yet', () => {
  assert.deepEqual(decideAutoVerify({ property: 'https://acme.vercel.app/', profileProperty: 'https://acme.vercel.app/' }), {
    verify: false,
    reason: 'already-verified',
  });
  assert.deepEqual(decideAutoVerify({ property: null, profileProperty: null }), { verify: false, reason: 'no-live-address' });
});

test('waits for the new build to serve the token file, checking at an interval, and gives up after the timeout', async () => {
  let t = 0;
  let checks = 0;
  const clock = { now: () => t, sleep: async (ms) => void (t += ms) };
  const servedOnThird = await waitUntilServed({ check: async () => ++checks >= 3, ...clock });
  assert.equal(servedOnThird, true);
  assert.equal(checks, 3);
  assert.equal(t, 2 * AUTO_VERIFY_INTERVAL_MS, 'no sleep after the check that succeeds');

  t = 0;
  checks = 0;
  const never = await waitUntilServed({ check: async () => (checks++, false), ...clock });
  assert.equal(never, false);
  assert.ok(t >= AUTO_VERIFY_TIMEOUT_MS && t < AUTO_VERIFY_TIMEOUT_MS + AUTO_VERIFY_INTERVAL_MS);
  assert.ok(checks >= 2);
  assert.equal(AUTO_VERIFY_TIMEOUT_MS, 15 * 60_000, 'long enough for a Vercel build');
});

test('a check that throws counts as not served yet, never as a failure of the deploy', async () => {
  let t = 0;
  let n = 0;
  const ok = await waitUntilServed({
    check: async () => {
      if (++n < 2) throw new Error('ECONNRESET');
      return true;
    },
    now: () => t,
    sleep: async (ms) => void (t += ms),
  });
  assert.equal(ok, true);
});

test('the export starts it after every push, without awaiting it, and the automatic run adds no owner', () => {
  const route = readFileSync(new URL('../src/app/api/build/export/route.ts', import.meta.url), 'utf8');
  assert.match(route, /if \(pushed && clientSite\) void verifyAfterDeploy\(slug\)/, 'started after a push, never awaited: a deploy never waits on Google');
  // A trade mockup is not a client site (2026-11-27): no Search Console property for it.
  assert.match(route, /const clientSite = mockupSession === undefined;/);
  const setup = readFileSync(new URL('../src/lib/searchConsoleSetup.ts', import.meta.url), 'utf8');
  assert.match(setup, /ownerEmail: null/, 'the automatic setup is invisible to the client: no owner is added, so Google sends them nothing');
});
