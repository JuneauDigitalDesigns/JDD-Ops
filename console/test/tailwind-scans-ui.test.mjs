// Tailwind generates a class only if it finds it in a scanned file, and the shared lead form lives
// in @jdd/ui, under node_modules, which neither config scanned. So any class used only inside the
// form came out as nothing: on 2026-11-19 the car detailing hero's button sat at the top of its form,
// level with the labels, because its alignment class was never generated (Xander: it "should be in
// line with the name and email fields"). The console renders the form in the Studio, and the
// template's config is the one every client repo gets on export (TEMPLATE_OWNED_FILES), so both scan it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const CONSOLE = fileURLToPath(new URL('..', import.meta.url));
const TEMPLATE = path.join(CONSOLE, '..', 'template');
const GLOB = './node_modules/@jdd/ui/src/**/*.{ts,tsx}';

const uiPin = (dir) => JSON.parse(readFileSync(path.join(dir, 'package.json'), 'utf8')).dependencies?.['@jdd/ui'];

for (const [name, dir] of [['console', CONSOLE], ['template', TEMPLATE]]) {
  test(`the ${name}'s Tailwind config scans @jdd/ui, so the shared form's classes are generated`, () => {
    const config = readFileSync(path.join(dir, 'tailwind.config.ts'), 'utf8');
    assert.ok(config.includes(`'${GLOB}'`), `${name}/tailwind.config.ts content lacks ${GLOB}`);
  });
}

test('the glob points at real files: the installed @jdd/ui ships its source', () => {
  // The console's own install (CI installs the template only after this suite runs).
  // Missing means the install is missing, not that the package stopped shipping its source: say so,
  // because an unexplained false here reads like a vendor change.
  assert.ok(
    existsSync(path.join(CONSOLE, 'node_modules', '@jdd', 'ui', 'src', 'LeadForm.tsx')),
    'console/node_modules/@jdd/ui/src/LeadForm.tsx is missing: run `npm ci` in console/ (every worktree installs its own)',
  );
  // The template (and so every client repo) installs the same @jdd/ui at the same pin, so the same
  // path exists there.
  assert.ok(uiPin(TEMPLATE), 'template/package.json depends on @jdd/ui');
  assert.equal(uiPin(TEMPLATE), uiPin(CONSOLE), 'the template pins the @jdd/ui the console has installed');
});

test('the template config is template-owned, so every client repo gets the scan on its next export', () => {
  const src = readFileSync(path.join(CONSOLE, 'src', 'lib', 'sharedLibs.ts'), 'utf8');
  assert.match(src, /TEMPLATE_OWNED_FILES = \[[\s\S]*?'tailwind\.config\.ts'/);
});
