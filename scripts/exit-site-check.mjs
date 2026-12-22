#!/usr/bin/env node
/**
 * scripts/exit-site-check.mjs — build a client's exit copy end to end, locally, and prove it stands
 * on its own. Read-only against the checkout: everything is written under --out.
 *
 *   node scripts/exit-site-check.mjs --repo clients/_e2e_test_growth/repo --out <empty dir> \
 *     [--env clients/_e2e_test_growth/.env.local] [--slug _e2e_test_growth] [--name "Your HVAC Co."] \
 *     [--unpaid] [--hold-images] [--no-zip]
 *
 * Steps:
 *   1. lib/exit/site-export.js prepareExitSite (the checkout needs `npm ci` already run, so
 *      node_modules/@jdd/ui/src is the version the live site was built with);
 *   2. `npm install` in the copy, with no lockfile and no GitHub credentials in the environment, so
 *      a private dependency fails here exactly as it would for the client;
 *   3. `npm run build` (output: 'export' makes Next refuse any server code);
 *   4. the leak scan again, over the source and the built `out/`;
 *   5. the zip: the project (no node_modules, no .next), plus `out/` when paid.
 *
 * `--env` values are used only to look for secrets in the copy; they are never printed.
 * Never point this at a real client's checkout for a live check without the orchestrator's OK —
 * it reads only local files, but its output is that client's site.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { exitSecretsFromEnv, listFiles, prepareExitSite, scanForLeaks } from '../lib/exit/site-export.js';
import { writeZip } from '../lib/exit/zip.js';

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? fallback : process.argv[i + 1];
}
const flag = (name) => process.argv.includes(`--${name}`);

const repoDir = arg('repo') && resolve(arg('repo'));
const outRoot = arg('out') && resolve(arg('out'));
if (!repoDir || !outRoot) {
  console.error('Usage: node scripts/exit-site-check.mjs --repo <client checkout> --out <empty dir> [--env <.env.local>] [--unpaid] [--hold-images]');
  process.exit(2);
}
const paid = !flag('unpaid');
const slug = arg('slug', basename(resolve(repoDir, '..')));

function parseEnv(file) {
  const env = {};
  if (!file || !existsSync(file)) return env;
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return env;
}
const env = parseEnv(arg('env') && resolve(arg('env')));
const secrets = exitSecretsFromEnv(env);

const siteDir = join(outRoot, 'site');
const t0 = Date.now();
const report = prepareExitSite({
  repoDir,
  outDir: siteDir,
  slug,
  businessName: arg('name', slug),
  paid,
  holdImages: flag('hold-images'),
  phone: { published: env.TWILIO_NUMBER ?? null, owner: env.BUSINESS_PHONE || env.CLIENT_FORWARD_PHONE || null },
  secrets,
  // --ui-src: @jdd/ui's src/ at the version the checkout pins, when the checkout has no node_modules
  // (e.g. `git -C jdd-ui archive v1.5.0 src | tar -x`). Defaults to the checkout's node_modules.
  ...(arg('ui-src') ? { uiSrcDir: resolve(arg('ui-src')) } : {}),
});
console.log(`prepared ${slug} (${paid ? 'paid' : 'content withheld'}) in ${Date.now() - t0} ms`);
console.log(`  removed: ${report.removedServerCode.join(', ') || 'none'}`);
console.log(`  vendored @jdd/ui: ${report.vendor.vendored.join(', ')}; rewrote ${report.vendor.rewritten.length} imports`);
console.log(`  analytics removed from: ${report.analyticsRemoved.join(', ') || 'none'}`);
console.log(`  dropped deps: ${report.droppedDependencies.join(', ') || 'none'}; redirects kept: ${report.redirects}; phone swaps: ${report.phoneSwaps}`);
for (const w of report.warnings) console.log(`  warning: ${w}`);
if (report.leaks.length) {
  for (const l of report.leaks) console.log(`  LEAK ${l.rule}: ${l.file}:${l.line}`);
  console.error('Refusing: the source copy still connects to our systems.');
  process.exit(1);
}

// No GitHub credentials: a dependency only JDD can fetch must fail here, as it would for the client.
const cleanEnv = { ...process.env };
for (const k of Object.keys(cleanEnv)) if (/^(GITHUB_|GH_|NPM_TOKEN|NODE_AUTH_TOKEN)/.test(k)) delete cleanEnv[k];
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
function sh(args) {
  const started = Date.now();
  const r = spawnSync(npm, args, { cwd: siteDir, env: cleanEnv, encoding: 'utf8', shell: process.platform === 'win32' });
  const tail = `${r.stdout ?? ''}\n${r.stderr ?? ''}`.trim().split('\n').slice(-40).join('\n');
  console.log(`npm ${args.join(' ')}: exit ${r.status} in ${Math.round((Date.now() - started) / 1000)} s`);
  if (r.status !== 0) {
    console.error(tail);
    process.exit(1);
  }
  return tail;
}
sh(['install', '--no-audit', '--no-fund', '--loglevel=error']);
const buildTail = sh(['run', 'build']);
console.log(buildTail.split('\n').filter((l) => /^(Route|[├└┌]|○|●|λ|ƒ)/.test(l.trim())).join('\n'));

const builtDir = join(siteDir, 'out');
if (!existsSync(join(builtDir, 'index.html'))) {
  console.error('Refusing: the build produced no out/index.html.');
  process.exit(1);
}
const builtLeaks = scanForLeaks(builtDir, { secrets, built: true });
const sourceLeaks = scanForLeaks(siteDir, { secrets }).filter((l) => !l.file.startsWith('node_modules/') && !l.file.startsWith('.next/') && !l.file.startsWith('out/'));
for (const l of [...builtLeaks.map((x) => ({ ...x, file: `out/${x.file}` })), ...sourceLeaks]) console.log(`  LEAK ${l.rule}: ${l.file}:${l.line}`);
if (builtLeaks.length || sourceLeaks.length) {
  console.error('Refusing: the built copy still connects to our systems.');
  process.exit(1);
}

if (!flag('no-zip')) {
  const top = `${slug.replace(/^_+/, '')}-website`;
  const entries = listFiles(siteDir)
    .filter((f) => !f.startsWith('node_modules/') && !f.startsWith('.next/') && f !== 'next-env.d.ts' && f !== 'package-lock.json')
    .filter((f) => paid || !f.startsWith('out/'))
    .map((f) => ({ name: `${top}/${f}`, file: join(siteDir, f) }));
  const zipFile = join(outRoot, `${top}.zip`);
  const z = writeZip(zipFile, entries);
  console.log(`zip: ${zipFile} (${z.entries} files, ${(z.bytes / 1024 / 1024).toFixed(1)} MB)`);
}
if (!paid) rmSync(builtDir, { recursive: true, force: true });
console.log('OK: the copy installs from the public registry, builds as a static site, and carries nothing of ours.');
