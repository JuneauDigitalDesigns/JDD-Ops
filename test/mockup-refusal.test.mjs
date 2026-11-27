/**
 * Sites that must never reach provisioning (lib/mockup-guard.js).
 *
 * A trade mockup is a reusable template with its own repo, Vercel project and portal link. While it
 * holds a prospect's site build, an onboard.js run would push the prospect's name and phone into
 * the mockup's repo and env as if they were the mockup's own. A client promoted before payment
 * would have a repo, a project and (on the plans with a receptionist) a number and an agent bought
 * for it before anyone paid. Both are refused before anything else runs, dry runs included.
 *
 * The real onboard.js is run as a process for the refusals: the check has to sit before
 * pre-flight, and a test of the predicate alone would pass with the call deleted.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { provisioningRefusal, intakeProvisioningRefusal } from '../lib/mockup-guard.js';
import { readProvisioningRefusal } from '../scripts/sync-vercel-env.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const site = (meta) => ({ brand: { name: 'Bayside Roofing Co' }, _meta: { selectedPlan: 'website', ...meta } });
const held = site({ mockup: { vertical: 'roofing' }, preview: { leadId: 'lead_1', business: 'Bayside Roofing Co', session: 's1' } });
const atRest = site({ mockup: { vertical: 'roofing' } });
const unpaid = site({ awaitingPayment: { orderId: 'ord_1', since: '2026-11-27T00:00:00.000Z' } });

function writeSchema(dir, slug, content) {
  const folder = join(dir, 'clients', slug);
  mkdirSync(folder, { recursive: true });
  const file = join(folder, 'site.ts');
  writeFileSync(file, `export const INTAKE = ${JSON.stringify({ plan: 'website', siteCount: 1, sites: [content] }, null, 2)};\n`);
  return file;
}

function runOnboard(schema) {
  return spawnSync(process.execPath, [join(ROOT, 'onboard.js'), '--schema', schema, '--dry-run'], {
    cwd: dirname(dirname(dirname(schema))),
    encoding: 'utf8',
    env: { PATH: process.env.PATH, SYSTEMROOT: process.env.SYSTEMROOT ?? '' },
    timeout: 60_000,
  });
}

test('the predicate: a mockup holding a lead and an unpaid client are refused, a mockup at rest is not', () => {
  assert.match(provisioningRefusal(held), /holds a site build for Bayside Roofing Co/);
  assert.match(provisioningRefusal(unpaid), /awaiting payment/);
  assert.equal(provisioningRefusal(atRest), null, 'a mockup at rest is how mockups are made and repaired');
  assert.equal(provisioningRefusal(site({})), null);
  assert.equal(provisioningRefusal(null), null);
  assert.equal(intakeProvisioningRefusal({ sites: [site({}), unpaid] }), provisioningRefusal(unpaid), 'any site of an enterprise intake');
});

test('onboard.js refuses a mockup holding a lead before pre-flight, even on a dry run', () => {
  const dir = mkdtempSync(join(tmpdir(), 'jdd-mockup-'));
  try {
    const out = runOnboard(writeSchema(dir, '_mockup_roofing', held));
    assert.notEqual(out.status, 0, 'the run must stop');
    assert.match(out.stderr, /FAIL: This trade mockup holds a site build for Bayside Roofing Co\..*Nothing was created or changed\./);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('onboard.js refuses a client promoted before payment', () => {
  const dir = mkdtempSync(join(tmpdir(), 'jdd-mockup-'));
  try {
    const out = runOnboard(writeSchema(dir, 'bayside-roofing-co', unpaid));
    assert.notEqual(out.status, 0);
    assert.match(out.stderr, /FAIL: This client was promoted before payment and is awaiting payment\./);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('sync-env reads the same refusal from the real site.ts', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'jdd-mockup-'));
  try {
    assert.match(await readProvisioningRefusal(writeSchema(dir, '_mockup_roofing', held)), /holds a site build/);
    assert.equal(await readProvisioningRefusal(writeSchema(dir, '_mockup_hvac', atRest)), null);
    assert.equal(await readProvisioningRefusal(join(dir, 'clients', 'nope', 'site.ts')), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a normal run takes --email for the portal account (the mockups show a reserved address)', () => {
  const src = readFileSync(join(ROOT, 'onboard.js'), 'utf8');
  assert.match(src, /resolvePortalIdentity\(intake, baseSlug, args\.email\)/);
});
