#!/usr/bin/env node
/**
 * scripts/backfill-call-profiles.js — publish the call profile of every client provisioned before
 * onboard.js started doing it, so the agency's missed-call reconcile covers them.
 *
 * What a profile is and why it exists: lib/call-profile.js. In short, the agency compares each
 * site's Retell calls with its Airtable call log and replays a missing call through the site's
 * own Make clone, and it can only find the agent, base and clone through this profile.
 *
 * Previews by default; writes only with `--write`. The portal account records in KV decide which
 * sites exist and who owns them; each site's `.env.local` supplies the wiring. Refuses a master
 * base or the master hook, and refuses everything when the master can't be resolved. The hook URL
 * is never printed: a site shows its hook's host only.
 *
 * Usage:
 *   npm run backfill-call-profiles                     # preview, write nothing
 *   npm run backfill-call-profiles -- --write          # publish
 *   npm run backfill-call-profiles -- --slug acme      # one client (enterprise: all its sites)
 */

import 'dotenv/config';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isWebOnly } from '@jdd/schema';
import { accountStoreConfigured, listAccounts } from '../lib/account-store.js';
import {
  buildCallProfile,
  describeCallProfile,
  publishCallProfile,
  resolveMasterPostCall,
} from '../lib/call-profile.js';

function fail(msg) {
  console.error(`backfill-call-profiles: ${msg}`);
  process.exit(1);
}

function parseArgs(argv) {
  const args = { write: false, slug: null };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--write') args.write = true;
    else if (a === '--slug' && argv[i + 1]) args.slug = argv[++i];
    else fail(`unknown argument ${a}`);
  }
  return args;
}

/** clients/{slug}/.env.local, or clients/{base}/site-N/.env.local for an enterprise `base-N`. */
function envPathFor(siteSlug, root = 'clients') {
  const single = resolve(root, siteSlug, '.env.local');
  if (existsSync(single)) return single;
  const m = /^(.*)-(\d+)$/.exec(siteSlug);
  if (m) {
    const multi = resolve(root, m[1], `site-${m[2]}`, '.env.local');
    if (existsSync(multi)) return multi;
  }
  return null;
}

function readEnv(path) {
  const out = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq !== -1) out[t.slice(0, eq).trim()] = t.slice(eq + 1).trim();
  }
  return out;
}

const baseOf = (slug) => slug.replace(/-\d+$/, '');

async function main() {
  const { write, slug } = parseArgs(process.argv);
  if (!accountStoreConfigured()) fail('KV not configured: set KV_REST_API_URL / KV_REST_API_TOKEN in .env');

  const { master, reason } = await resolveMasterPostCall();
  if (!master?.masterBaseId || !master?.masterHookUrl) {
    fail(`could not resolve the master post-call scenario (${reason}). Nothing published: a master base or hook can't be ruled out.`);
  }

  const accounts = await listAccounts();
  console.log(`${write ? '' : '[preview, no writes] '}Scanning ${accounts.length} account(s)\n`);

  const tally = { publish: 0, unchanged: 0, none: 0, refused: 0, failed: 0 };
  for (const account of accounts) {
    for (const site of account.sites ?? []) {
      if (slug && site.slug !== slug && baseOf(site.slug) !== slug) continue;
      const label = `${site.slug}`;
      const path = envPathFor(site.slug);
      if (!path && !isWebOnly(site)) {
        tally.none++;
        console.log(`  - ${label}: no .env.local on this machine`);
        continue;
      }
      const env = path ? readEnv(path) : {};
      const { profile, reason: why } = buildCallProfile({
        accountEmail: account.email,
        siteSlug: site.slug,
        label: site.name,
        env,
        siteColumn: env.AIRTABLE_SITE_TAG || null,
        webOnly: isWebOnly(site),
      });
      if (!profile) {
        tally.none++;
        console.log(`  - ${label}: no profile (${why})`);
        continue;
      }
      try {
        const res = await publishCallProfile(profile, { master, dryRun: !write });
        if (res.written || (res.reason === 'preview' && res.changed)) {
          tally.publish++;
          console.log(`  ${write ? '✓ published' : '~ would publish'} ${label}: ${describeCallProfile(profile)}`);
        } else if (res.reason === 'preview') {
          tally.unchanged++;
          console.log(`  = ${label}: already published, unchanged`);
        } else {
          tally.refused++;
          console.error(`  ✗ ${label}: refused, ${res.reason}`);
        }
      } catch (e) {
        tally.failed++;
        console.error(`  ✗ ${label}: KV error (${e?.message ?? e})`);
      }
    }
  }

  console.log(
    `\n${write ? 'Published' : 'Would publish'}: ${tally.publish} · unchanged: ${tally.unchanged} · ` +
      `no profile: ${tally.none} · refused: ${tally.refused} · failed: ${tally.failed}`,
  );
  if (!write && tally.publish) console.log('Re-run with --write to publish these.');
  if (tally.refused || tally.failed) process.exitCode = 1;
}

main().catch((err) => fail(`unhandled error: ${err?.message ?? err}`));
