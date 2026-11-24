#!/usr/bin/env node
/**
 * new-client.js — start a local client site from the blank-slate template.
 *
 * Usage: npm run new-client -- --slug {slug} [--plan website|starter|growth] [--force]
 *
 * Copies template/ → clients/{slug}/repo/ (skipping node_modules/.next/.git) and,
 * if absent, scaffolds clients/{slug}/site.ts (the intake onboard.js reads). Then
 * you drop in catalog components, `cd clients/{slug}/repo && npm install && npm run
 * dev` to preview, and finally `npm run onboard -- --schema clients/{slug}/site.ts`.
 */
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, basename } from 'node:path';
import { SCAFFOLD_PLANS, scaffoldIntake } from '../lib/client-scaffold.js';

function parseArgs(argv) {
  const args = { slug: null, force: false, plan: 'starter' };
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--slug' && argv[i + 1]) args.slug = argv[++i];
    else if (argv[i] === '--plan' && argv[i + 1]) args.plan = argv[++i];
    else if (argv[i] === '--force') args.force = true;
  }
  return args;
}

const EXCLUDE = new Set(['node_modules', '.next', '.git', 'out']);

function main() {
  const { slug, force, plan } = parseArgs(process.argv);
  if (!slug) {
    console.error('Missing --slug. Usage: npm run new-client -- --slug {slug}');
    process.exit(1);
  }

  if (!SCAFFOLD_PLANS.includes(plan)) {
    console.error(`Unknown --plan "${plan}". Expected ${SCAFFOLD_PLANS.join('|')}. An enterprise intake is multi-site: write it by hand.`);
    process.exit(1);
  }

  const root = process.cwd();
  const templateDir = resolve(root, 'template');
  if (!existsSync(templateDir)) {
    console.error(`Template not found at ${templateDir}`);
    process.exit(1);
  }

  const clientDir = resolve(root, 'clients', slug);
  const repoDir = resolve(clientDir, 'repo');
  if (existsSync(repoDir) && !force) {
    console.error(`${repoDir} already exists. Re-run with --force to overwrite.`);
    process.exit(1);
  }

  mkdirSync(clientDir, { recursive: true });
  cpSync(templateDir, repoDir, {
    recursive: true,
    force: true,
    filter: (src) => !EXCLUDE.has(basename(src)),
  });
  console.log(`  Copied template/ → ${repoDir}`);

  const intakePath = resolve(clientDir, 'site.ts');
  if (!existsSync(intakePath)) {
    writeFileSync(intakePath, scaffoldIntake(slug, plan), 'utf8');
    console.log(`  Scaffolded intake → ${intakePath}`);
  } else {
    console.log(`  Intake already exists → ${intakePath} (left as-is)`);
  }

  console.log('\nNext:');
  console.log(`  1. Fill in clients/${slug}/site.ts (the intake).`);
  console.log(`  2. Drop catalog components into clients/${slug}/repo/src/components/catalog/ and wire the SLOTs in src/app/page.tsx.`);
  console.log(`  3. (cd clients/${slug}/repo && npm install && npm run dev) to preview.`);
  console.log(`  4. npm run hydrate -- --slug ${slug}   # splice intake content for an accurate preview`);
  console.log(`  5. npm run onboard -- --schema clients/${slug}/site.ts`);
}

main();
