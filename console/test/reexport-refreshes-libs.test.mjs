/**
 * Re-export refreshes an existing repo's template-owned files when they are older than template/.
 *
 * What shipped (2026-11-28): HVAC Full frame (#253) added `src/lib/FrameRail.tsx` to the template.
 * Re-exporting `_e2e_test_growth` with it refused, "This client's repo is running older shared
 * libraries than the template", because Re-export only refreshes src/lib when Overwrite is ticked,
 * and its four header components import '@/lib/FrameRail'. Nothing in src/lib is the client's, so
 * every new shared file in a template would have stopped every existing client the same way.
 *
 * Imports sharedLibs.ts, never export.ts, for the reason export-guard.test.mjs gives.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { decideOverwrite, templateOwnedChanges } from '../src/lib/sharedLibs.ts';

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TEMPLATE = path.resolve(CONSOLE, '..', 'template');

/** A repo whose template-owned files match template/ exactly, minus the files named. */
function repoFromTemplate(without = []) {
  const dir = mkdtempSync(path.join(tmpdir(), 'reexport-libs-'));
  for (const sub of ['src/lib', 'src/styles']) {
    cpSync(path.join(TEMPLATE, sub), path.join(dir, sub), { recursive: true });
  }
  for (const f of ['next.config.js', 'postcss.config.js', 'tailwind.config.ts', 'tsconfig.json']) {
    cpSync(path.join(TEMPLATE, f), path.join(dir, f));
  }
  for (const rel of without) rmSync(path.join(dir, rel));
  return dir;
}

test('a repo missing a shared file the template added is refreshed on a plain Re-export', (t) => {
  const repo = repoFromTemplate(['src/lib/FrameRail.tsx']);
  t.after(() => rmSync(repo, { recursive: true, force: true }));

  const stale = templateOwnedChanges(TEMPLATE, repo);
  assert.deepEqual(stale, [{ path: 'src/lib/FrameRail.tsx', kind: 'added' }]);

  const d = decideOverwrite({ existed: true, requested: false, upgrading: false, staleTemplateFiles: stale });
  assert.equal(d.overwrite, true, 'the export must refresh src/lib without the Overwrite tick');
  assert.deepEqual(d.autoRefresh, stale);
});

test('an up-to-date repo is reused as it is when Overwrite is not ticked', (t) => {
  const repo = repoFromTemplate();
  t.after(() => rmSync(repo, { recursive: true, force: true }));

  const stale = templateOwnedChanges(TEMPLATE, repo);
  assert.deepEqual(stale, []);
  assert.deepEqual(
    decideOverwrite({ existed: true, requested: false, upgrading: false, staleTemplateFiles: stale }),
    { overwrite: false, autoRefresh: [] },
  );
});

test('ticking Overwrite, or a confirmed @jdd/ui update, overwrites as before', () => {
  const stale = [{ path: 'src/lib/FrameRail.tsx', kind: 'added' }];
  for (const [requested, upgrading] of [[true, false], [false, true], [true, true]]) {
    assert.deepEqual(
      decideOverwrite({ existed: true, requested, upgrading, staleTemplateFiles: stale }),
      { overwrite: true, autoRefresh: [] },
    );
  }
});

test('a first export is unchanged: copyTemplate copies the whole template regardless', () => {
  assert.deepEqual(
    decideOverwrite({ existed: false, requested: false, upgrading: false, staleTemplateFiles: [] }),
    { overwrite: false, autoRefresh: [] },
  );
});

test('the export route decides overwrite through decideOverwrite with the repo’s stale files', () => {
  const src = readFileSync(path.join(CONSOLE, 'src/app/api/build/export/route.ts'), 'utf8');
  assert.match(src, /decideOverwrite\(\{/);
  assert.match(src, /staleTemplateFiles:\s*existed\s*\?\s*templateOwnedChanges\(/);
  assert.doesNotMatch(src, /const overwrite = overwriteRequested \|\| upgrade !== null/);
});
