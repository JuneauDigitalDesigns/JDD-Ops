// The website plan (2026-11-24): `website` is "Starter" at $97, and `starter` is "Starter + AI
// Receptionist". Each test below encodes one trap from the plan, and each fails if its fix is undone.
//
//   1. a website site must never get the phone-mode form (an AI-call consent box for a call that never comes)
//   2. an unknown plan must fail loudly, never read as Starter
//   3. a grandfathered $197 price still maps to Starter + AI, never to "no plan"
//   4. the receptionist choice must survive a paid close
//   5. the Voice agent tab and call-routing fields follow the site, not a plan list
//   6. a website client's privacy policy never describes a receptionist
//   7. labels come from PLAN_LABELS, and the legacy web-only order reads as the website plan
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLAN_IDS, PLAN_LABELS, leadModeFor as schemaLeadModeFor } from '@jdd/schema';
import { leadModeFor } from '../src/lib/leadMode.ts';
import { sectionsForPlan, findSection } from '../src/lib/manageSections.ts';
import { fieldsForPlan, groupedFieldsForPlan } from '../src/lib/envFields.ts';
import { pendingPlanOrThrow } from '../src/lib/pendingPlan.ts';
import { planForPrice, planItemFor, planPricesFromEnv, pricesFor } from '../src/lib/planPrices.ts';
import { orderFormValues, orderSaveBody, planOfOrder, planOfInterest } from '../src/lib/closeOrderForm.ts';
import { effectivePlan, planEditError } from '../src/lib/planChangeShared.ts';
import { privacyFlagsForExport } from '../src/lib/privacyPlanFlags.ts';
import { PLAN_LABEL } from '../src/lib/runbook-content.ts';
import { TIERS } from '../src/lib/sales-tool.ts';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const OPS = resolve(HERE, '..', '..');
const SRC = resolve(HERE, '..', 'src');
const read = (p) => readFileSync(p, 'utf8');

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

// ── 1. form mode ──────────────────────────────────────────────────────────────
test('the client-repo copy of leadModeFor agrees with the schema for every plan', () => {
  for (const plan of PLAN_IDS) assert.equal(leadModeFor(plan), schemaLeadModeFor(plan), plan);
  assert.equal(leadModeFor('website'), 'email', 'a website site never gets the callback form');
  assert.equal(leadModeFor('starter'), 'email');
  assert.equal(leadModeFor('growth'), 'phone');
  assert.equal(leadModeFor('enterprise'), 'phone');
});

test('an absent or unknown plan reads as phone, as it always did', () => {
  assert.equal(leadModeFor(undefined), 'phone');
  assert.equal(leadModeFor('platinum'), 'phone');
});

test('leadMode.ts ships to client repos byte-identical', () => {
  assert.equal(read(join(OPS, 'template/src/lib/leadMode.ts')), read(join(SRC, 'lib/leadMode.ts')));
});

test("no catalog component decides its form mode from selectedPlan === 'starter'", () => {
  const bad = walk(join(SRC, 'components/catalog'))
    .filter((p) => /\.tsx$/.test(p))
    .filter((p) => /selectedPlan\s*===\s*'starter'/.test(read(p).replace(/^\s*\/\/.*$/gm, '')));
  assert.deepEqual(bad, []);
});

test('the Build studio filters variants by the same mode function', () => {
  const src = read(join(SRC, 'app/c/[slug]/build/categories.tsx'));
  assert.match(src, /leadModeFor\(effective\._meta\?\.selectedPlan\)/);
  assert.doesNotMatch(src, /selectedPlan === 'starter'/);
});

// ── 2. unknown plans fail loudly ──────────────────────────────────────────────
test('a pending onboarding on an unknown plan throws; it never reads as Starter', () => {
  assert.throws(() => pendingPlanOrThrow('acme', 'platinum'), /does not know/);
  assert.throws(() => pendingPlanOrThrow('acme', ''), /does not know/);
  for (const plan of PLAN_IDS) assert.equal(pendingPlanOrThrow('acme', plan), plan);
});

test('the pending-onboarding context goes through that check', () => {
  assert.match(read(join(SRC, 'lib/pendingKv.ts')), /pendingPlanOrThrow\(rec\.slug, rec\.plan\)/);
});

// ── 3. grandfathered prices ───────────────────────────────────────────────────
const env = {
  STRIPE_PRICE_WEBSITE_MONTHLY: 'price_w_97',
  STRIPE_PRICE_STARTER_MONTHLY: 'price_s_297',
  STRIPE_PRICE_STARTER_MONTHLY_LEGACY: 'price_s_197, price_s_197b',
  STRIPE_PRICE_GROWTH_MONTHLY: 'price_g',
  STRIPE_PRICE_ENTERPRISE_MONTHLY: 'price_e',
};

test('a subscription still on the $197 price is Starter + AI, not "no plan"', () => {
  const map = planPricesFromEnv(env);
  assert.equal(planForPrice(map, 'price_s_197'), 'starter');
  assert.equal(planForPrice(map, 'price_s_197b'), 'starter');
  assert.equal(planForPrice(map, 'price_s_297'), 'starter');
  assert.equal(planForPrice(map, 'price_w_97'), 'website');
  assert.deepEqual(pricesFor(map, 'starter'), ['price_s_297', 'price_s_197', 'price_s_197b']);
  assert.deepEqual(pricesFor(map, 'website'), ['price_w_97']);
});

test('the billing drift check picks a legacy-priced plan item, not the first recurring item', () => {
  const map = planPricesFromEnv(env);
  const addon = { price: { id: 'price_search', recurring: {} } };
  const plan = { price: { id: 'price_s_197', recurring: {} } };
  assert.equal(planItemFor(map, [addon, plan]), plan);
});

test('a legacy price is only known while it is listed, and the list may be unset', () => {
  const map = planPricesFromEnv({ ...env, STRIPE_PRICE_STARTER_MONTHLY_LEGACY: undefined });
  assert.equal(planForPrice(map, 'price_s_197'), null);
  assert.deepEqual(pricesFor(map, 'starter'), ['price_s_297']);
});

// ── 4. the receptionist choice survives a paid close ──────────────────────────
const ORDER = (over = {}) => ({
  id: 'o1', leadId: 'l1', siteSlug: 'acme', vertical: 'hvac', status: 'paid', updatedAt: 1,
  plan: 'starter', receptionistMode: 'forwarded', forwardingNumber: '555',
  client: { legalName: 'Acme LLC', dba: 'Acme', entityType: 'LLC', address: 'x', contactName: 'A', contactTitle: 'Owner', email: 'a@b.co', phone: '555' },
  ...over,
});

// export.ts pulls in `server-only`, so it is read as text, like the other tests that cover it.
test("seedClientFolder writes the order's receptionist mode into the envelope it saves", () => {
  const src = read(join(SRC, 'lib/export.ts'));
  const seed = src.slice(src.indexOf('export function seedClientFolder'));
  assert.match(seed, /receptionistMode\?: ReceptionistMode;/);
  assert.match(seed, /\.\.\.\(receptionistMode \? \{ receptionistMode \} : \{\}\),/);
});

test("convertPaidOrder hands the order's mode to seedClientFolder", () => {
  const src = read(join(SRC, 'lib/closeConvert.ts'));
  assert.match(src, /receptionistMode: plan === 'website' \? undefined : order\.receptionistMode/);
});

test('a website order is saved with no receptionistMode and no forwarding number', () => {
  const lead = { id: 'l1', name: 'A', businessName: 'Acme', phone: '5', email: 'a@b.co', planInterest: 'website', trade: null };
  const v = orderFormValues(lead, null, [{ id: 'hvac', label: 'HVAC' }]);
  assert.equal(v.plan, 'website');
  const body = orderSaveBody('l1', v);
  assert.equal('receptionistMode' in body, false);
  assert.equal('forwardingNumber' in body, false);
  const starter = orderSaveBody('l1', { ...v, plan: 'starter', mode: 'published' });
  assert.equal(starter.receptionistMode, 'published');
});

test('an order saved before the website plan (Starter + declined) reads as the website plan', () => {
  assert.equal(planOfOrder(ORDER({ receptionistMode: 'declined' })), 'website');
  assert.equal(planOfOrder(ORDER()), 'starter');
  assert.equal(planOfOrder(ORDER({ plan: 'website', receptionistMode: undefined })), 'website');
  assert.equal(planOfOrder(null), null);
  assert.equal(planOfInterest('website'), 'website');
  assert.equal(planOfInterest(null), 'growth');
});

// ── 5. the Voice agent tab and call-routing fields follow the site ────────────
const ids = (plan, webOnly) => sectionsForPlan(plan, webOnly).map((s) => s.id);

test('Starter + AI sees the Voice agent tab, and the website plan does not', () => {
  assert.ok(ids('starter', false).includes('voice-agent'), 'Starter + AI had no Voice agent tab before');
  assert.ok(ids('growth', false).includes('voice-agent'));
  assert.ok(!ids('website', true).includes('voice-agent'));
  assert.ok(!ids('starter', true).includes('voice-agent'), 'the legacy web-only shape is hidden too');
  assert.equal(findSection('website', true, 'voice-agent'), undefined);
  assert.ok(findSection('website', true, 'overview'));
  assert.ok(!ids('starter', false).includes('messaging'), 'A2P stays Growth and Enterprise');
});

test("a website client's Environment shows only Lead delivery", () => {
  assert.deepEqual(groupedFieldsForPlan('website', true).map((g) => g.group.id), ['leads']);
  assert.ok(fieldsForPlan('starter', false).some((f) => f.key === 'TWILIO_NUMBER'));
  assert.ok(!fieldsForPlan('website', true).some((f) => f.key === 'TWILIO_NUMBER'));
  assert.ok(!fieldsForPlan('starter', true).some((f) => f.key === 'RETELL_AGENT_ID'));
});

// ── plan changes ──────────────────────────────────────────────────────────────
const ctx = (over = {}) => ({
  slug: 'acme', plan: 'website', hasIntake: true, isEnterprise: false, isWebOnly: true,
  sites: [{}], ...over,
});

test('website → Starter + AI and website → Growth are allowed, and the way back is refused', () => {
  assert.equal(planEditError(ctx(), 'starter'), null);
  assert.equal(planEditError(ctx(), 'growth'), null);
  assert.match(planEditError(ctx({ plan: 'starter', isWebOnly: false }), 'website') ?? '', /past calls/);
  assert.match(planEditError(ctx({ plan: 'growth', isWebOnly: false }), 'website') ?? '', /past calls/);
});

test('a legacy web-only record (Starter + declined) is on the website plan for gating', () => {
  assert.equal(effectivePlan({ plan: 'starter', isWebOnly: true }), 'website');
  assert.equal(effectivePlan({ plan: 'starter', isWebOnly: false }), 'starter');
  assert.equal(planEditError(ctx({ plan: 'starter', isWebOnly: true }), 'starter'), null);
});

// ── 6. privacy policy ─────────────────────────────────────────────────────────
const UNKNOWN = { receptionist: true, callback: true, known: false };

test("with no .env.local, a website client's policy has no receptionist or callback sections", () => {
  assert.deepEqual(privacyFlagsForExport(UNKNOWN, 'website'), { receptionist: false, callback: false, known: true });
});

test('Starter + AI shows the receptionist sections, and only Growth and Enterprise show callbacks', () => {
  assert.deepEqual(privacyFlagsForExport(UNKNOWN, 'starter'), { receptionist: true, callback: false, known: true });
  assert.equal(privacyFlagsForExport(UNKNOWN, 'growth').callback, true);
  assert.equal(privacyFlagsForExport(UNKNOWN, 'enterprise').callback, true);
  assert.deepEqual(privacyFlagsForExport(UNKNOWN, 'starter', 'declined'), { receptionist: false, callback: false, known: true });
});

test('the env wins when it says anything, and an unknown plan shows everything', () => {
  const fromEnv = { receptionist: false, callback: false, known: true };
  assert.equal(privacyFlagsForExport(fromEnv, 'growth'), fromEnv);
  assert.deepEqual(privacyFlagsForExport(UNKNOWN, 'platinum'), UNKNOWN);
  assert.deepEqual(privacyFlagsForExport(UNKNOWN, undefined), UNKNOWN);
});

test('the export reads the privacy sections through the plan fallback', () => {
  assert.match(read(join(SRC, 'app/api/build/export/route.ts')), /privacyFlagsForExport\(/);
});

// ── 7. labels ─────────────────────────────────────────────────────────────────
test('plan names come from PLAN_LABELS, never from the id', () => {
  assert.equal(PLAN_LABEL.website, 'Starter');
  assert.equal(PLAN_LABEL.starter, 'Starter + AI Receptionist');
  for (const plan of PLAN_IDS) assert.equal(PLAN_LABEL[plan], PLAN_LABELS[plan].name);
  assert.deepEqual(
    TIERS.map((t) => [t.id, t.name, t.short]),
    PLAN_IDS.map((id) => [id, PLAN_LABELS[id].name, PLAN_LABELS[id].short]),
  );
});

test('no surface builds a plan name by capitalising the id', () => {
  const bad = walk(SRC)
    .filter((p) => /\.(ts|tsx)$/.test(p))
    .filter((p) => /\.plan\.charAt\(0\)\.toUpperCase\(\)/.test(read(p)));
  assert.deepEqual(bad, []);
});
