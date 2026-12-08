import { existsSync, readdirSync, readFileSync, rmSync, rmdirSync, statSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';

/**
 * Removes catalog components a previous export placed and nothing uses any more.
 *
 * ── The bug this fixes ──────────────────────────────────────────────────────
 *
 * placeComponents copies every component the chosen template uses into the repo's
 * `src/components/catalog/<category>/`, and nothing ever took one out. Switch a client from one
 * template to another and export again, and the old template's files stay: `_e2e_test_website`
 * was on Roofing and still carried LawnFooter, LawnPlanBarFooter, PlumbingFooter and the rest of
 * three earlier templates (Xander, 2026-12-08). Dead files in a client repo are compiled, shipped
 * in the handover zip, and make "which template is this site on" a question with four answers.
 *
 * ── What may be removed ────────────────────────────────────────────────────
 *
 * Only a file the export itself puts there: `src/components/catalog/<category>/<Name>.tsx` where
 * the console's own catalog has the same `<category>/<Name>.tsx` (the source placeComponents
 * copies from). Everything else is left alone: `.gitkeep`, a file of the client's own in that
 * folder, a component the console's catalog no longer has, `src/lib`, and anything outside the
 * catalog folder. Same rule as removeSiteReview: remove only what this writer owns.
 *
 * ── What counts as still used ──────────────────────────────────────────────
 *
 * The real import graph of the repo as written, not the template's list of components. The roots
 * are every source file in `src/` outside the catalog folder (every page, the layout, the privacy
 * and review pages, a client's own components) plus the repo's top-level config files, and every
 * catalog file this function does not own. From those, any catalog file reached by an import is
 * kept, and so is whatever a kept catalog file imports in turn. `@/…` and relative specifiers are
 * both followed. A mention in a comment that looks like an import counts as one: it can only keep
 * a file, never remove one.
 *
 * Runs on the staged copy after every page is written and before the build, so a wrong removal
 * fails the export's build on the copy and the real repo is never touched. `git add -A` commits
 * the removals.
 */

const SOURCE_EXT = /\.(?:tsx?|jsx?|mjs|cjs|mdx)$/;
const RESOLVE_EXTS = ['', '.tsx', '.ts', '.jsx', '.js', '.mjs', '.cjs'];
const SKIP_DIRS = new Set(['node_modules', '.next', '.git', '.vercel', 'out']);

/** Every module specifier a source file names: static and dynamic imports, re-exports, require. */
export function importSpecifiers(src: string): string[] {
  const out: string[] = [];
  const patterns = [
    /\bfrom\s*['"]([^'"\n]+)['"]/g,
    /\bimport\s*['"]([^'"\n]+)['"]/g,
    /\bimport\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g,
    /\brequire\s*\(\s*['"]([^'"\n]+)['"]\s*\)/g,
  ];
  for (const re of patterns) for (const m of src.matchAll(re)) out.push(m[1]);
  return out;
}

function walk(dir: string, into: string[]): void {
  if (!existsSync(dir)) return;
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name)) continue;
    const p = resolve(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, into);
    else if (SOURCE_EXT.test(name)) into.push(p);
  }
}

/** The file an import specifier points at inside the repo, or null for a package or a miss. */
function resolveSpecifier(repoDir: string, fromFile: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith('@/')) base = resolve(repoDir, 'src', spec.slice(2));
  else if (spec.startsWith('./') || spec.startsWith('../')) base = resolve(dirname(fromFile), spec);
  else return null;
  for (const ext of RESOLVE_EXTS) {
    const p = base + ext;
    if (existsSync(p) && statSync(p).isFile()) return p;
  }
  for (const ext of RESOLVE_EXTS.slice(1)) {
    const p = resolve(base, `index${ext}`);
    if (existsSync(p)) return p;
  }
  return null;
}

const toPosix = (p: string) => p.split(sep).join('/');

export interface StaleComponentResult {
  /** Repo-relative paths removed, sorted. */
  removed: string[];
}

/**
 * @param repoDir     the client repo (the staged copy during an export)
 * @param catalogDir  the console's catalog source, `<console>/src/components/catalog`
 */
export function removeStaleComponents(repoDir: string, catalogDir: string): StaleComponentResult {
  const repoCatalog = resolve(repoDir, 'src', 'components', 'catalog');
  if (!existsSync(repoCatalog)) return { removed: [] };

  const catalogFiles: string[] = [];
  walk(repoCatalog, catalogFiles);

  /** Owned = exactly `<category>/<Name>.tsx`, with the same file in the console's catalog. */
  const owned = new Set(
    catalogFiles.filter((f) => {
      const rel = relative(repoCatalog, f).split(sep);
      return rel.length === 2 && rel[1].endsWith('.tsx') && existsSync(resolve(catalogDir, rel[0], rel[1]));
    }),
  );

  // Roots: every source file outside the catalog folder, the top-level config files, and every
  // catalog file this function doesn't own (it stays, so what it imports must stay too).
  const roots: string[] = [];
  walk(resolve(repoDir, 'src'), roots);
  const rootFiles = roots.filter((f) => !f.startsWith(repoCatalog + sep));
  for (const name of readdirSync(repoDir)) {
    const p = resolve(repoDir, name);
    if (SOURCE_EXT.test(name) && statSync(p).isFile()) rootFiles.push(p);
  }
  rootFiles.push(...catalogFiles.filter((f) => !owned.has(f)));

  const used = new Set<string>();
  const queue = [...rootFiles];
  const seen = new Set<string>(queue);
  while (queue.length) {
    const file = queue.pop()!;
    let src: string;
    try {
      src = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    for (const spec of importSpecifiers(src)) {
      const target = resolveSpecifier(repoDir, file, spec);
      if (!target) continue;
      if (owned.has(target)) used.add(target);
      // Follow into the catalog only: that is where a kept component can keep another alive.
      // (Files outside it are roots already.)
      if (target.startsWith(repoCatalog + sep) && !seen.has(target)) {
        seen.add(target);
        queue.push(target);
      }
    }
  }

  const removed: string[] = [];
  for (const f of owned) {
    if (used.has(f)) continue;
    rmSync(f);
    removed.push(toPosix(relative(repoDir, f)));
  }
  // A category folder left empty goes too (git tracks no empty folders anyway). One holding the
  // template's .gitkeep is not empty and stays.
  for (const name of readdirSync(repoCatalog)) {
    const p = resolve(repoCatalog, name);
    if (statSync(p).isDirectory() && readdirSync(p).length === 0) rmdirSync(p);
  }
  return { removed: removed.sort() };
}
