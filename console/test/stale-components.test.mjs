/**
 * Stale catalog components, removed on the next export.
 *
 * ── The bug this encodes ────────────────────────────────────────────────────
 *
 * placeComponents copies the chosen template's components into the client repo and nothing took
 * one out. `_e2e_test_website` was switched to Roofing and exported, and its repo still held
 * LawnFooter and LawnPlanBarFooter (and the Lawn, Lawn Plan Bar and Plumbing navs, heroes and the
 * rest) from earlier exports (Xander, 2026-12-08).
 *
 * These tests run the real removeStaleComponents against the real console catalog
 * (src/components/catalog), on a throwaway repo laid out the way that client's is: wirePages'
 * page files, the privacy page's nav and footer imports, the template's .gitkeep files. The route
 * runs the same function on the staged copy after writePageSeo.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, existsSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { removeStaleComponents, importSpecifiers } from '../src/lib/staleComponents.ts';

const CONSOLE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CATALOG = resolve(CONSOLE, 'src', 'components', 'catalog');

function makeRepo() {
  const dir = mkdtempSync(resolve(tmpdir(), 'stale-components-'));
  return dir;
}

function put(repo, rel, text) {
  const p = resolve(repo, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, text, 'utf8');
}

/** Place a component the way placeComponents does: a byte copy of the console's catalog file. */
function place(repo, categoryId, name) {
  put(repo, `src/components/catalog/${categoryId}/${name}.tsx`, readFileSync(resolve(CATALOG, categoryId, `${name}.tsx`), 'utf8'));
}

const imp = (cat, name) => `import ${name} from '@/components/catalog/${cat}/${name}';`;

/** A repo exported on Lawn, then exported again on Roofing — the page files are Roofing's. */
function lawnThenRoofing() {
  const repo = makeRepo();
  for (const cat of ['nav', 'footer', 'hero', 'seo', 'faq']) put(repo, `src/components/catalog/${cat}/.gitkeep`, '');
  // Left by the Lawn exports.
  for (const [c, n] of [['nav', 'LawnNav'], ['footer', 'LawnFooter'], ['footer', 'LawnPlanBarFooter'], ['hero', 'LawnHero'], ['about', 'LawnAbout']]) place(repo, c, n);
  // Placed by this Roofing export.
  for (const [c, n] of [['nav', 'RoofingNav'], ['footer', 'RoofingFooter'], ['hero', 'RoofingHero'], ['about', 'RoofingAbout'], ['seo', 'SeoLocalBusiness']]) place(repo, c, n);
  put(repo, 'src/app/page.tsx', [
    imp('nav', 'RoofingNav'), imp('hero', 'RoofingHero'), imp('footer', 'RoofingFooter'), '',
    `export { generateMetadata } from '@/components/catalog/seo/SeoLocalBusiness';`, '',
    'export default function Home() { return <><RoofingNav /><RoofingHero /><RoofingFooter /></>; }', '',
  ].join('\n'));
  put(repo, 'src/app/about/page.tsx', [imp('nav', 'RoofingNav'), imp('about', 'RoofingAbout'), imp('footer', 'RoofingFooter'), ''].join('\n'));
  put(repo, 'src/app/privacy/page.tsx', [imp('nav', 'RoofingNav'), imp('footer', 'RoofingFooter'), ''].join('\n'));
  put(repo, 'src/app/layout.tsx', `import { CONTENT } from '@/data/site';\n`);
  put(repo, 'src/lib/cn.ts', 'export const cn = () => "";\n');
  return repo;
}

const exists = (repo, rel) => existsSync(resolve(repo, rel));

test('a previous template’s footer is removed on the next export; everything in use stays', () => {
  const repo = lawnThenRoofing();
  try {
    const { removed } = removeStaleComponents(repo, CATALOG);
    assert.deepEqual(removed, [
      'src/components/catalog/about/LawnAbout.tsx',
      'src/components/catalog/footer/LawnFooter.tsx',
      'src/components/catalog/footer/LawnPlanBarFooter.tsx',
      'src/components/catalog/hero/LawnHero.tsx',
      'src/components/catalog/nav/LawnNav.tsx',
    ]);
    for (const rel of [
      'src/components/catalog/nav/RoofingNav.tsx',
      'src/components/catalog/footer/RoofingFooter.tsx',
      'src/components/catalog/hero/RoofingHero.tsx',
      'src/components/catalog/about/RoofingAbout.tsx',
      // Used only through home's generateMetadata re-export, never rendered.
      'src/components/catalog/seo/SeoLocalBusiness.tsx',
      'src/components/catalog/footer/.gitkeep',
      'src/lib/cn.ts',
      'src/app/layout.tsx',
    ]) assert.ok(exists(repo, rel), `${rel} must stay`);
    // A second run is a no-op.
    assert.deepEqual(removeStaleComponents(repo, CATALOG).removed, []);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('a component used only by the privacy page (not by any wired page) stays', () => {
  const repo = lawnThenRoofing();
  try {
    put(repo, 'src/app/privacy/page.tsx', [imp('nav', 'LawnNav'), imp('footer', 'RoofingFooter'), ''].join('\n'));
    const { removed } = removeStaleComponents(repo, CATALOG);
    assert.ok(!removed.includes('src/components/catalog/nav/LawnNav.tsx'));
    assert.ok(exists(repo, 'src/components/catalog/nav/LawnNav.tsx'));
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('a component another kept component imports stays, by @/ or relative path; one only a removed component imports goes', () => {
  const repo = lawnThenRoofing();
  try {
    // RoofingFooter (kept) imports LawnPlanBarFooter by alias, and LawnHero relatively.
    // LawnFooter (unused) imports LawnAbout: LawnAbout must not be kept alive by it.
    const footer = resolve(repo, 'src/components/catalog/footer/RoofingFooter.tsx');
    writeFileSync(footer, `${imp('footer', 'LawnPlanBarFooter')}\nimport LawnHero from '../hero/LawnHero';\n${readFileSync(footer, 'utf8')}`);
    const lawnFooter = resolve(repo, 'src/components/catalog/footer/LawnFooter.tsx');
    writeFileSync(lawnFooter, `${imp('about', 'LawnAbout')}\n${readFileSync(lawnFooter, 'utf8')}`);

    const { removed } = removeStaleComponents(repo, CATALOG);
    assert.deepEqual(removed, [
      'src/components/catalog/about/LawnAbout.tsx',
      'src/components/catalog/footer/LawnFooter.tsx',
      'src/components/catalog/nav/LawnNav.tsx',
    ]);
    assert.ok(exists(repo, 'src/components/catalog/footer/LawnPlanBarFooter.tsx'));
    assert.ok(exists(repo, 'src/components/catalog/hero/LawnHero.tsx'));
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('never removes a client’s own file, a component the catalog no longer has, or anything outside the catalog folder', () => {
  const repo = lawnThenRoofing();
  try {
    put(repo, 'src/components/catalog/footer/AcmeCustomFooter.tsx', 'export default function F() { return null; }\n');
    put(repo, 'src/components/catalog/footer/notes.md', 'mine\n');
    put(repo, 'src/components/catalog/footer/LawnFooter.css', '.x{}\n');
    put(repo, 'src/components/catalog/hero/old/LawnHero.tsx', 'export default 1;\n');
    put(repo, 'src/components/OwnWidget.tsx', 'export default function W() { return null; }\n');
    put(repo, 'src/lib/LawnFooter.tsx', 'export default 1;\n');
    removeStaleComponents(repo, CATALOG);
    for (const rel of [
      'src/components/catalog/footer/AcmeCustomFooter.tsx',
      'src/components/catalog/footer/notes.md',
      'src/components/catalog/footer/LawnFooter.css',
      'src/components/catalog/hero/old/LawnHero.tsx',
      'src/components/OwnWidget.tsx',
      'src/lib/LawnFooter.tsx',
    ]) assert.ok(exists(repo, rel), `${rel} must stay`);
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('a client’s own catalog file keeps the components it imports', () => {
  const repo = lawnThenRoofing();
  try {
    put(repo, 'src/components/catalog/footer/AcmeCustomFooter.tsx', `${imp('nav', 'LawnNav')}\nexport default function F() { return null; }\n`);
    removeStaleComponents(repo, CATALOG);
    assert.ok(exists(repo, 'src/components/catalog/nav/LawnNav.tsx'));
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('a category folder emptied by the removal goes; one with the template’s .gitkeep stays', () => {
  const repo = makeRepo();
  try {
    place(repo, 'about', 'LawnAbout');
    place(repo, 'footer', 'LawnFooter');
    put(repo, 'src/components/catalog/footer/.gitkeep', '');
    put(repo, 'src/app/page.tsx', 'export default function H() { return null; }\n');
    removeStaleComponents(repo, CATALOG);
    assert.ok(!exists(repo, 'src/components/catalog/about'));
    assert.ok(exists(repo, 'src/components/catalog/footer/.gitkeep'));
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('importSpecifiers reads static, side-effect, dynamic, re-export and require forms', () => {
  assert.deepEqual(
    importSpecifiers([
      `import A from '@/a';`,
      `import { B } from "./b";`,
      `import './c.css';`,
      `const D = dynamic(() => import('@/d'));`,
      `export { E } from '@/e';`,
      `export * from '../f';`,
      `const G = require('./g');`,
    ].join('\n')).sort(),
    ['../f', './b', './c.css', './g', '@/a', '@/d', '@/e'],
  );
});

test('the removals are staged by the export’s `git add -A`', (t) => {
  const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (git(tmpdir(), '--version').status !== 0) return t.skip('git not available');
  const repo = lawnThenRoofing();
  try {
    git(repo, 'init', '-q');
    git(repo, 'add', '-A');
    const c = git(repo, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', 'commit', '-q', '-m', 'lawn');
    assert.equal(c.status, 0, c.stderr);
    removeStaleComponents(repo, CATALOG);
    git(repo, 'add', '-A'); // exactly what the export route runs before its commit
    const staged = git(repo, 'diff', '--cached', '--name-status').stdout.trim().split('\n').sort();
    assert.ok(staged.includes('D\tsrc/components/catalog/footer/LawnFooter.tsx'), staged.join('\n'));
    assert.ok(staged.includes('D\tsrc/components/catalog/footer/LawnPlanBarFooter.tsx'));
    assert.ok(!staged.some((l) => l.includes('RoofingFooter')));
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('the export route runs it after the page writes and before the build', () => {
  const src = readFileSync(resolve(CONSOLE, 'src/app/api/build/export/route.ts'), 'utf8');
  const at = (s) => {
    const i = src.indexOf(s);
    assert.ok(i >= 0, `route is missing ${s}`);
    return i;
  };
  const prune = at('removeStaleComponents(');
  assert.ok(prune > at('wirePages(repoRoot'), 'after wirePages');
  assert.ok(prune > at('privacy.writeSitePrivacy('), 'after the privacy page, which imports nav and footer');
  assert.ok(prune > at('writePageSeo(repoRoot'), 'after the SEO writes');
  assert.ok(prune < at("runNpm('run build'"), 'before the build');
});
