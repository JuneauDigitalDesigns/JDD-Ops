/**
 * The website plan (decided 2026-11-24): `plan: "website"`, shown as "Starter", $97 a month.
 *
 * Until then a website-only client was `plan: "starter"` + `receptionistMode: "declined"`. Making it
 * a plan of its own put a fourth id in front of a lot of code that decided by comparing with ONE
 * plan id, and each of those comparisons now gives the wrong answer for it, quietly:
 *
 *   - `placesCallbacks(plan)` was `plan !== 'starter'`, so a website site got `LEAD_CALLBACK=on`
 *     and a callback branch with no agent behind it;
 *   - the tier-matrix check expected the same, so it BLESSED that env;
 *   - the privacy flags, the portal link, the A2P seed, the agent backfill and the billing audit
 *     each keyed on `starter` or on the receptionist mode.
 *
 * Every test here encodes one of those. They were each watched failing against the old code.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { PLAN_IDS, PLAN_LABELS, PLAN_RANK, isWebOnly, planHasReceptionist } from '@jdd/schema';
import {
  OnboardError,
  a2pStatusSeed,
  callHistoryFor,
  intakeIsWebOnly,
  isExistingClient,
  portalStatementFor,
  validateIntake,
} from '../onboard.js';
import { assertKnownPlan, buildClientEnvLines, placesCallbacks } from '../lib/client-env.js';
import {
  LIVE_VOICE_KEYS,
  checkEnvTierMatrix,
  checkSelectedPlanMatches,
  checkWebsiteHoldsNoVoiceResources,
  envLinesToObject,
} from '../lib/onboard-checks.js';
import { privacyFlags } from '../lib/site-privacy.js';
import { MONTHLY_PRICE_ENV, acceptedPricesByPlan, planForPriceMap } from '../lib/billing-prices.js';
import { SCAFFOLD_PLANS, scaffoldIntake } from '../lib/client-scaffold.js';
import { makeIntake } from './helpers/fixtures.mjs';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const read = (rel) => readFileSync(resolve(ROOT, rel), 'utf8');
/** The file with its comments removed: comments may QUOTE the old rule to explain the fix. */
const code = (rel) => read(rel).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

/** validateIntake with its console noise muted: the thrown error, or null. */
function refusalOf(intake, opts) {
  const { log, warn, error } = console;
  console.log = console.warn = console.error = () => {};
  try {
    validateIntake(intake, opts);
    return null;
  } catch (err) {
    return err;
  } finally {
    Object.assign(console, { log, warn, error });
  }
}
/** The warnings validateIntake printed (it does not throw on a warning). */
function warningsOf(intake, opts) {
  const warnings = [];
  const { log, warn, error } = console;
  console.log = console.error = () => {};
  console.warn = (m) => warnings.push(String(m));
  try {
    validateIntake(intake, opts);
  } catch {
    /* only the warnings matter here */
  } finally {
    Object.assign(console, { log, warn, error });
  }
  return warnings;
}

const envFor = (plan, { webOnly, prev = {} } = {}) => {
  const intake = makeIntake({ plan });
  const { lines } = buildClientEnvLines({
    siteSlug: 'test-co',
    plan,
    content: intake.sites[0],
    webOnly: webOnly ?? !planHasReceptionist(plan),
    prev,
    env: {},
  });
  return { lines, env: envLinesToObject(lines) };
};

/* ── trap 1: "not starter" meant "callbacks on" ───────────────────────────── */

test('the website plan never places callbacks, and neither does Starter + AI', () => {
  assert.equal(placesCallbacks('website'), false);
  assert.equal(placesCallbacks('starter'), false);
  assert.equal(placesCallbacks('growth'), true);
  assert.equal(placesCallbacks('enterprise'), true);
});

test('an unknown plan fails loudly instead of reading as one that does or does not call back', () => {
  for (const plan of ['trial', 'Starter', '', undefined, null]) {
    assert.throws(() => placesCallbacks(plan), /unknown plan/, String(plan));
    assert.throws(() => assertKnownPlan(plan), /unknown plan/, String(plan));
  }
});

test('every plan in PLAN_IDS has an answer', () => {
  // A fifth plan added to @jdd/schema must make a decision here, not inherit one by accident.
  for (const plan of PLAN_IDS) assert.equal(typeof placesCallbacks(plan), 'boolean', plan);
});

test('a website site is written LEAD_CALLBACK=off with no voice keys', () => {
  const { env } = envFor('website');
  assert.equal(env.LEAD_DELIVERY_MODE, 'portal');
  assert.equal(env.LEAD_CALLBACK, 'off');
  for (const k of ['RETELL_AGENT_ID', 'RETELL_LLM_ID', 'RETELL_API_KEY', 'TWILIO_NUMBER', 'CLIENT_FORWARD_PHONE', 'AIRTABLE_BASE_ID', 'RETELL_POST_CALL_WEBHOOK_URL']) {
    assert.ok(!(k in env), `${k} must not be written for the website plan`);
  }
});

test('a caller that forgets webOnly still cannot buy a website site a voice stack', () => {
  // The console's plan routes call buildClientEnvLines too. The plan alone says there is no
  // receptionist, so a stale `webOnly: false` must not write a number and an agent into the env.
  const { env } = envFor('website', { webOnly: false });
  assert.ok(!('TWILIO_NUMBER' in env) && !('RETELL_AGENT_ID' in env));
  assert.equal(env.LEAD_CALLBACK, 'off');
});

test('the tier matrix refuses LEAD_CALLBACK=on for a website site', () => {
  const { lines } = envFor('website');
  assert.equal(checkEnvTierMatrix({ lines, plan: 'website', webOnly: true }).ok, true);
  const callback = lines.map((l) => (l === 'LEAD_CALLBACK=off' ? 'LEAD_CALLBACK=on' : l));
  const res = checkEnvTierMatrix({ lines: callback, plan: 'website', webOnly: true });
  assert.equal(res.ok, false, 'plan === "starter" ? off : on blessed exactly this');
  assert.match(res.detail, /LEAD_CALLBACK=off/);
});

test('the tier matrix refuses a website site that is not provisioned web-only, and a plan it does not know', () => {
  const { lines } = envFor('website');
  assert.equal(checkEnvTierMatrix({ lines, plan: 'website', webOnly: false }).ok, false);
  const unknown = checkEnvTierMatrix({ lines, plan: 'trial', webOnly: true });
  assert.equal(unknown.ok, false);
  assert.match(unknown.detail, /unknown plan/);
});

test('the tier matrix still blesses each plan it should', () => {
  for (const plan of PLAN_IDS) {
    const webOnly = !planHasReceptionist(plan);
    const { lines } = envFor(plan, { webOnly });
    assert.equal(checkEnvTierMatrix({ lines, plan, webOnly }).ok, true, plan);
  }
  // The legacy shape reads as web-only too.
  const { lines } = envFor('starter', { webOnly: true });
  assert.equal(checkEnvTierMatrix({ lines, plan: 'starter', webOnly: true }).ok, true);
});

test('the privacy page shows no receptionist or callback section for a website site', () => {
  const flags = { receptionist: false, callback: false, known: true };
  assert.deepEqual(privacyFlags({ plan: 'website', webOnly: true }), flags);
  // webOnly left out entirely: the plan alone must still say there is no receptionist.
  assert.deepEqual(privacyFlags({ plan: 'website' }), flags);
  assert.deepEqual(privacyFlags({ env: envFor('website').env }), flags);
  assert.deepEqual(privacyFlags({ plan: 'starter', webOnly: false }), { receptionist: true, callback: false, known: true });
});

test('the privacy page refuses a plan it does not know instead of describing a guess', () => {
  assert.throws(() => privacyFlags({ plan: 'trial', webOnly: false }), /unknown plan/);
});

/* ── the intake: the plan states the receptionist ─────────────────────────── */

test('a website intake needs no receptionist mode and is web-only without one', () => {
  const intake = makeIntake({ plan: 'website' });
  assert.ok(!('receptionistMode' in intake) || intake.receptionistMode === undefined);
  assert.equal(refusalOf(intake), null);
  assert.equal(intakeIsWebOnly(intake), true);
  assert.equal(isWebOnly({ plan: 'website' }), true);
});

test('a website intake that states a receptionist is refused', () => {
  for (const mode of ['forwarded', 'published']) {
    const err = refusalOf(makeIntake({ plan: 'website', receptionistMode: mode }));
    assert.ok(err instanceof OnboardError, mode);
  }
  assert.equal(refusalOf(makeIntake({ plan: 'website', receptionistMode: 'declined' })), null, 'declined agrees with the plan');
});

test('a NEW starter + declined is refused and points at the website plan', () => {
  const err = refusalOf(makeIntake({ plan: 'starter', receptionistMode: 'declined' }));
  assert.ok(err instanceof OnboardError);
});

test('an EXISTING client may still hold the legacy starter + declined shape, with a warning (D14)', () => {
  const intake = makeIntake({ plan: 'starter', receptionistMode: 'declined' });
  assert.equal(refusalOf(intake, { existingClient: true }), null);
  assert.equal(intakeIsWebOnly(intake), true, 'the legacy shape still reads as web-only');
  assert.ok(warningsOf(intake, { existingClient: true }).some((w) => /legacy web-only shape/.test(w)));
});

test('the legacy allowance never reaches Growth or Enterprise', () => {
  assert.ok(refusalOf(makeIntake({ plan: 'growth', receptionistMode: 'declined' }), { existingClient: true }) instanceof OnboardError);
  assert.ok(refusalOf(makeIntake({ plan: 'enterprise', sites: 2, receptionistMode: 'declined' }), { existingClient: true }) instanceof OnboardError);
});

test('a starter intake with no stated mode is still refused, not defaulted', () => {
  const intake = makeIntake({ plan: 'starter' });
  delete intake.receptionistMode;
  assert.ok(refusalOf(intake) instanceof OnboardError);
  assert.equal(intakeIsWebOnly(intake), false, 'an unstated mode on starter is NOT web-only');
});

test('an unknown plan is refused, never treated as starter', () => {
  const err = refusalOf(makeIntake({ plan: 'trial', receptionistMode: 'forwarded' }));
  assert.ok(err instanceof OnboardError);
});

test('the website plan is one site: no website-only inside Enterprise or multi-site (D12)', () => {
  assert.ok(refusalOf(makeIntake({ plan: 'website', sites: 2 })) instanceof OnboardError);
});

test('_meta.selectedPlan must equal the plan, because the forms read the meta', () => {
  const intake = makeIntake({ plan: 'website' });
  intake.sites[0]._meta.selectedPlan = 'starter';
  assert.ok(refusalOf(intake) instanceof OnboardError, 'a website plan whose forms are in the Starter + AI state');
  const growth = makeIntake({ plan: 'growth' });
  growth.sites[0]._meta.selectedPlan = 'starter';
  assert.ok(refusalOf(growth) instanceof OnboardError, 'a growth plan whose forms never ask for call consent');
  assert.equal(checkSelectedPlanMatches({ plan: 'growth', selectedPlan: 'growth' }).ok, true);
  assert.equal(checkSelectedPlanMatches({ plan: 'growth', selectedPlan: undefined }).ok, false);
});

test('every fixture intake agrees with its own plan', () => {
  for (const shape of ['growth', 'starter', 'website', 'enterprise']) {
    const src = read(`test/fixtures/intake/fixture-${shape}/site.ts`);
    const plan = /plan: '([a-z]+)'/.exec(src)?.[1];
    const meta = /selectedPlan: '([a-z]+)'/.exec(src)?.[1];
    assert.equal(plan, shape, `fixture-${shape} plan`);
    assert.equal(meta, plan, `fixture-${shape} _meta.selectedPlan`);
  }
  assert.doesNotMatch(read('test/fixtures/intake/fixture-website/site.ts'), /receptionistMode:/, 'the website fixture states no mode');
});

/* ── an existing client: re-runs ──────────────────────────────────────────── */

test('a re-run is recognised by its .env.local', () => {
  const dir = mkdtempSync(join(tmpdir(), 'existing-'));
  const cwd = process.cwd();
  try {
    mkdirSync(join(dir, 'clients', 'acme'), { recursive: true });
    process.chdir(dir);
    const intake = makeIntake({ plan: 'starter', receptionistMode: 'declined' });
    assert.equal(isExistingClient('acme', intake), false);
    writeFileSync(join(dir, 'clients', 'acme', '.env.local'), 'LEAD_CALLBACK=off\n');
    assert.equal(isExistingClient('acme', intake), true);
    assert.equal(isExistingClient('other', intake), false);
  } finally {
    process.chdir(cwd);
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a website run refuses a client that still records a paid number or agent', () => {
  for (const key of LIVE_VOICE_KEYS) {
    const res = checkWebsiteHoldsNoVoiceResources({ prev: { [key]: 'x' }, webOnly: true });
    assert.equal(res.ok, false, key);
    assert.match(res.detail, new RegExp(key));
  }
});

test('a website run proceeds once the voice resources are released, and an upgrade is never blocked', () => {
  assert.equal(checkWebsiteHoldsNoVoiceResources({ prev: {}, webOnly: true }).ok, true);
  // Kept for the call history, so not a resource the downgrade has to release.
  assert.equal(checkWebsiteHoldsNoVoiceResources({ prev: { AIRTABLE_BASE_ID: 'appX' }, webOnly: true }).ok, true);
  // Empty values are what an unprovisioned client's .env.local holds.
  assert.equal(checkWebsiteHoldsNoVoiceResources({ prev: { TWILIO_NUMBER: '', RETELL_AGENT_ID: '' }, webOnly: true }).ok, true);
  assert.equal(checkWebsiteHoldsNoVoiceResources({ prev: { TWILIO_NUMBER: '+14075550100' }, webOnly: false }).ok, null);
});

test('the upgrade path: a website client re-run as Starter + AI gets the voice stack and keeps its token', () => {
  const token = 'a'.repeat(64);
  const prev = { LEAD_INGEST_TOKEN: token, VERCEL_PROJECT_NAME: 'test-co', PORTAL_ACCOUNT_EMAIL: 'o@example.com' };
  const { env } = envFor('starter', { webOnly: false, prev });
  for (const k of ['RETELL_AGENT_ID', 'TWILIO_NUMBER', 'CLIENT_FORWARD_PHONE', 'AIRTABLE_BASE_ID']) assert.ok(k in env, k);
  assert.equal(env.LEAD_INGEST_TOKEN, token, 'the token is carried, not rotated: rotating 401s every later lead');
  assert.equal(env.PORTAL_ACCOUNT_EMAIL, 'o@example.com');
  assert.equal(env.LEAD_CALLBACK, 'off');
  assert.equal(envFor('growth', { webOnly: false, prev }).env.LEAD_CALLBACK, 'on', 'website → growth directly (D8)');
});

/* ── trap: --link-portal and the portal record ────────────────────────────── */

test('the portal is told web-only for a website site, in a full run and in --link-portal alike', () => {
  assert.deepEqual(portalStatementFor(makeIntake({ plan: 'website' })), { webOnly: true, receptionistMode: undefined });
  assert.deepEqual(portalStatementFor(makeIntake({ plan: 'starter', receptionistMode: 'forwarded' })), { webOnly: false, receptionistMode: 'forwarded' });
  assert.deepEqual(portalStatementFor(makeIntake({ plan: 'growth', receptionistMode: 'published' })), { webOnly: false, receptionistMode: 'published' });
  // The legacy shape is still stated as it was written.
  assert.deepEqual(portalStatementFor(makeIntake({ plan: 'starter', receptionistMode: 'declined' })), { webOnly: true, receptionistMode: 'declined' });
});

test('--link-portal states the receptionist exactly as a full run does', () => {
  const src = read('onboard.js');
  const link = src.slice(src.indexOf('async function linkPortal'), src.indexOf('async function linkPortal') + 3500);
  assert.match(link, /portalStatementFor\(intake\)/);
  assert.match(link, /\.\.\.statement/);
  // …and the full run reads the same function, so the two cannot drift apart again.
  assert.match(src, /\.\.\.portalStatementFor\(intake\),\s*\n\s*status: portalStatus/);
});

test('only Growth and Enterprise start A2P registration; website and Starter + AI never register', () => {
  assert.equal(a2pStatusSeed('website', true), 'not-applicable');
  assert.equal(a2pStatusSeed('starter', false), 'not-applicable');
  assert.equal(a2pStatusSeed('growth', false), 'none');
  assert.equal(a2pStatusSeed('enterprise', false), 'none');
  assert.equal(a2pStatusSeed('growth', true), 'not-applicable');
});

test('a run that moved a site down to web-only retires its call profile', () => {
  const src = read('onboard.js');
  const fn = src.slice(src.indexOf('async function publishSiteCallProfile'));
  const body = fn.slice(0, fn.indexOf('\n}\n'));
  assert.match(body, /if \(webOnly\)[\s\S]*removeCallProfile\(accountScope\(email\), siteSlug\)/);
});

/* ── text that steered a reader wrong ─────────────────────────────────────── */

test('onboard.js no longer describes a pre-portal email lead delivery', () => {
  const src = read('onboard.js');
  assert.doesNotMatch(src, /LEAD_DELIVERY_MODE=email/);
  assert.doesNotMatch(src, /emails the lead/);
  assert.doesNotMatch(src, /Verify lead email/);
  // The one legitimate use is naming the legacy shape itself (starter + declined) for the warning.
  const uses = code('onboard.js').split('\n').filter((l) => /plan\s*(===|!==)\s*'starter'/.test(l));
  assert.deepEqual(uses.filter((l) => !/receptionistMode === 'declined'/.test(l)), [], 'no decision on the single id "starter"');
});

test('no root code decides on the single plan id "starter"', () => {
  // The two that were found: placesCallbacks and the tier matrix. A new one reads as a callback
  // plan or a receptionist plan, so it belongs in the shared predicates.
  for (const rel of ['lib/client-env.js', 'lib/onboard-checks.js', 'lib/site-privacy.js', 'scripts/backfill-account-agent-ids.js']) {
    assert.doesNotMatch(code(rel), /plan\s*(===|!==)\s*'starter'/, rel);
  }
});

/* ── the recorded dry run ─────────────────────────────────────────────────── */

test('the website dry run provisions the site and nothing else', () => {
  const log = read('test/fixtures/dry-run/website.log');
  assert.match(log, /Intake loaded: plan="website"/);
  assert.match(log, /Skipping voice provisioning \(website-only client, no receptionist\)/);
  assert.match(log, /env\.tierMatrix — LEAD_DELIVERY_MODE=portal, LEAD_CALLBACK=off/);
  assert.match(log, /no call profile for "fixture-website"/);
  // No Twilio number, Retell agent or LLM, Airtable base or Make clone in any step.
  for (const re of [/Create Retell/i, /Provision Twilio/i, /Create Airtable/i, /Clone post-call/i, /Publish number on the site/i, /Retell agent /, /Twilio number /, /Airtable base/]) {
    assert.doesNotMatch(log, re, String(re));
  }
  assert.doesNotMatch(log, /--receptionist/);
});

test("Starter + AI's dry run is unchanged apart from the lead wording", () => {
  const log = read('test/fixtures/dry-run/starter.log');
  assert.match(log, /Receptionist: forwarded/);
  assert.match(log, /Starter \+ AI records form leads without a callback/);
  assert.doesNotMatch(log, /emails the lead/);
});

/* ── billing: the audit reads a list of prices per plan ───────────────────── */

test('every plan has monthly price variables, so a fifth plan cannot skip its price', () => {
  assert.deepEqual(Object.keys(MONTHLY_PRICE_ENV).sort(), [...PLAN_IDS].sort());
});

test('the audit knows the website price and the grandfathered Starter price', () => {
  const env = {
    STRIPE_PRICE_WEBSITE_MONTHLY: 'price_web',
    STRIPE_PRICE_STARTER_MONTHLY: 'price_starter_297',
    STRIPE_PRICE_STARTER_MONTHLY_LEGACY: 'price_starter_197',
    STRIPE_PRICE_GROWTH_MONTHLY: 'price_growth',
  };
  const accepted = acceptedPricesByPlan(env);
  assert.deepEqual(accepted.website, ['price_web']);
  assert.deepEqual(accepted.starter, ['price_starter_297', 'price_starter_197'], 'a $197 client is not drift');
  assert.deepEqual(accepted.growth, ['price_growth']);
  assert.deepEqual(accepted.enterprise, []);
  assert.equal(planForPriceMap(env).price_starter_197, 'starter');
  assert.equal(planForPriceMap(env).price_web, 'website');
});

test('the audit script reads the list, not one variable per plan', () => {
  const src = read('scripts/audit-billing.js');
  assert.match(src, /accepted\.includes\(currentPriceId\)/);
  assert.doesNotMatch(src, /STRIPE_PRICE_STARTER_MONTHLY/);
});

/* ── scripts ──────────────────────────────────────────────────────────────── */

test('new-client scaffolds the plan it is told, and a website intake carries no receptionist', () => {
  assert.deepEqual([...SCAFFOLD_PLANS].sort(), ['growth', 'starter', 'website']);
  const website = scaffoldIntake('acme', 'website');
  assert.match(website, /plan: "website"/);
  assert.match(website, /selectedPlan: "website"/);
  assert.doesNotMatch(website, /receptionistMode:/);
  assert.match(scaffoldIntake('acme', 'starter'), /selectedPlan: "starter"/);
  assert.throws(() => scaffoldIntake('acme', 'enterprise'), /multi-site/);
  assert.throws(() => scaffoldIntake('acme', 'trial'), /cannot scaffold/);
  assert.match(read('scripts/new-client.js'), /scaffoldIntake\(slug, plan\)/);
});

test('the agent-id backfill skips web-only sites, not every Starter', () => {
  const src = read('scripts/backfill-account-agent-ids.js');
  assert.match(src, /if \(isWebOnly\(site\)\)/);
  assert.doesNotMatch(src, /site\.plan === 'starter'/);
});

test('regenerate-prompt refuses a client with no receptionist and its LEAD_CALLBACK regex reads the file', () => {
  const src = read('scripts/regenerate-prompt.js');
  assert.match(src, /isWebOnly\(/);
  const re = /^LEAD_CALLBACK=(on|off)\s*$/m;
  assert.ok(src.includes(String(re).slice(1, String(re).lastIndexOf('/'))), 'the regex keeps its whitespace class');
  assert.equal(re.exec('LEAD_CALLBACK=off\r\n')?.[1], 'off');
});

test('repair-portal accepts every plan the schema knows', () => {
  const src = read('scripts/repair-portal-sites.js');
  assert.match(src, /const PLANS = \[\.\.\.PLAN_IDS\]/);
});

test('plan names are read from PLAN_LABELS: the id "starter" is no longer shown as "Starter"', () => {
  assert.equal(PLAN_LABELS.website.name, 'Starter');
  assert.equal(PLAN_LABELS.starter.name, 'Starter + AI Receptionist');
  assert.ok(PLAN_RANK.website < PLAN_RANK.starter && PLAN_RANK.starter < PLAN_RANK.growth && PLAN_RANK.growth < PLAN_RANK.enterprise);
});

/* ── B4: past calls survive a move to the website plan ────────────────────── */

test('a site moving to web-only copies its live base and agent to callHistory before they are nulled', () => {
  const prior = { slug: 'acme', plan: 'starter', airtableBaseId: 'appLIVE', retellAgentId: 'agent_live' };
  assert.deepEqual(callHistoryFor(prior, true, 1000), { airtableBaseId: 'appLIVE', retellAgentId: 'agent_live', endedAt: 1000 });
  assert.deepEqual(callHistoryFor({ ...prior, retellAgentId: null }, true, 5), { airtableBaseId: 'appLIVE', retellAgentId: null, endedAt: 5 });
});

test('callHistory is only written when there is something to keep, and never overwrites one', () => {
  const prior = { slug: 'acme', airtableBaseId: 'appLIVE', retellAgentId: 'agent_live' };
  assert.equal(callHistoryFor(prior, false), null, 'a site with a receptionist keeps its live ids');
  assert.equal(callHistoryFor(undefined, true), null, 'a new site has no past');
  assert.equal(callHistoryFor({ ...prior, airtableBaseId: null }, true), null, 'no base, nothing to view');
  const earlier = { airtableBaseId: 'appOLD', retellAgentId: null, endedAt: 1 };
  assert.equal(callHistoryFor({ ...prior, callHistory: earlier }, true), null, 'the console downgrade may have written it first');
});

test('the portal write carries callHistory, and the Airtable base is never deleted by a run', () => {
  const src = read('onboard.js');
  assert.match(src, /entry\.callHistory = history;[\s\S]*attachSiteToAccount\(email, entry\)/);
  assert.doesNotMatch(code('onboard.js'), /bases\([^)]*\)\.(delete|destroy)/);
});
