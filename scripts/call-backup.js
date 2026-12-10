#!/usr/bin/env node
/**
 * scripts/call-backup.js — give a number its backup: if the site is down, ring the owner.
 *
 * Usage:
 *   node scripts/call-backup.js --slug <slug>                  # preview: nothing is changed
 *   node scripts/call-backup.js --slug <slug> --write          # set it up, then read it back
 *   node scripts/call-backup.js --slug <slug> --site 2 ...     # an enterprise site
 *   node scripts/call-backup.js --label agency --number +1… --forward +1… [--write]
 *                                                              # a number with no client folder
 *
 * onboard.js does this for every new number. This is for numbers bought before 2026-12-10, and
 * after an owner's phone number changes. See lib/call-backup.js.
 */

import dotenv from 'dotenv';
dotenv.config({ override: true });

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { ensureCallBackup, probeCallBackup } from '../lib/call-backup.js';

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i !== -1 ? process.argv[i + 1] : null;
};
const die = (msg) => {
  console.error(`call-backup: ${msg}`);
  process.exit(1);
};

let siteSlug = arg('label');
let phoneNumber = arg('number');
let ownerPhone = arg('forward');

const slug = arg('slug');
if (slug) {
  const n = arg('site');
  const dir = n ? resolve('clients', slug, `site-${n}`) : resolve('clients', slug);
  const path = resolve(dir, '.env.local');
  if (!existsSync(path)) die(`No ${path}`);
  const text = readFileSync(path, 'utf8');
  const read = (key) => new RegExp(`^${key}=(.*)$`, 'm').exec(text)?.[1]?.trim().replace(/^["']|["']$/g, '') || null;
  siteSlug = n ? `${slug}-${n}` : slug; // onboard.js's siteSlugFor
  phoneNumber = read('TWILIO_NUMBER');
  ownerPhone = read('CLIENT_FORWARD_PHONE');
}
if (!siteSlug || !phoneNumber || !ownerPhone) {
  die('Give --slug <slug>, or --label, --number and --forward. A website-only client has no number to back up.');
}

const creds = { accountSid: process.env.TWILIO_ACCOUNT_SID, authToken: process.env.TWILIO_AUTH_TOKEN };
const last4 = (p) => `…${String(p).replace(/\D/g, '').slice(-4)}`;
const SAYS = {
  ok: 'already set: if the site is down, calls ring the owner',
  none: 'no backup: if the site is down, the caller is cut off',
  stale: 'out of date: it would ring a number that is no longer the owner’s',
  other: 'has a fallback JDD did not set up; it will be left alone',
  'no-number': 'is not on the master Twilio account',
};

const now = await probeCallBackup({ ...creds, phoneNumber, ownerPhone });
if (!now.state) die(`could not check: ${now.reason}`);
console.log(`${siteSlug}: ${last4(phoneNumber)} ${SAYS[now.state]}`);
if (now.state === 'ok') process.exit(0);

if (!process.argv.includes('--write')) {
  console.log(`\nPreview only. Re-run with --write to ring ${last4(ownerPhone)} when the site is down.`);
  process.exit(0);
}

const done = await ensureCallBackup({ ...creds, siteSlug, phoneNumber, ownerPhone });
if (!done.ok) die(done.reason);
console.log(`✓ Set and read back: if the site is down, ${last4(phoneNumber)} rings ${last4(ownerPhone)}.`);
