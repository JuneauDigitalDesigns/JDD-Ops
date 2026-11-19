// Every content path the console's intake writes is a path the client repo's own types declare
// (2026-11-19). The intake has written `extensions.insured` since 2026-11-14 and the template reads
// it, but @jdd/schema's ExtensionsContent never named it. A client repo inlines SITE_TYPES_SOURCE as
// its own types, so _e2e_test_starter's export failed `next build`:
//   "'insured' does not exist in type 'ExtensionsContent'" at `"insured": false`.
// Fixed in @jdd/schema v1.43.0. This test stops a field like it from shipping again.
//
// The paths: every dotted string literal in the intake's steps (a setField, a data-field-path, a
// field row's `path`), the Photos step's PLACE_PATH, the Intake to-do list's paths, and the content
// paths intake-path-map.ts maps the onboarding form's fields to. Any of them can reach site.ts. A
// path whose first segment is not a SiteContent key is not a content path, and is left out.
//
// The check: each path becomes an indexed access type on SiteContent, compiled by the TypeScript
// compiler against SITE_TYPES_SOURCE, exactly the text a client repo's site.ts starts with. A
// segment the types don't declare is a compile error, as it is in `next build`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { SITE_TYPES_SOURCE } from '@jdd/schema';

const CONSOLE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(path.join(CONSOLE, rel), 'utf8');
const INTAKE = 'src/components/wizard/intake';

/** SiteContent's own keys: the first segment of anything that is a content path. */
const TOP = new Set([...SITE_TYPES_SOURCE.match(/export interface SiteContent \{([\s\S]*?)\n\}/)[1].matchAll(/^\s+(\w+)\??:/gm)].map((m) => m[1]));

/** A literal or template string as a path: `${base}` is a service item, any other `${…}` an index. */
function normalise(raw, base) {
  return raw
    .replace(/\$\{base\}/g, base ?? '${base}')
    .replace(/\$\{[^}]+\}/g, '0')
    .replace(/\[\]/g, '.0');
}

function intakePaths() {
  const found = new Map(); // path -> where
  const add = (p, where) => {
    if (!/^\w+(\.\w+)+$/.test(p) || !TOP.has(p.split('.')[0])) return;
    if (!found.has(p)) found.set(p, where);
  };
  for (const f of readdirSync(path.join(CONSOLE, INTAKE)).filter((x) => x.endsWith('.tsx'))) {
    const src = read(`${INTAKE}/${f}`);
    const base = src.match(/const base = `(services\.items)\.\$\{\w+\}`/) ? 'services.items.0' : null;
    for (const m of src.matchAll(/(['"`])((?:[\w$]|\$\{[^}]+\})+(?:\.(?:[\w$]+|\$\{[^}]+\}))+)\1/g)) add(normalise(m[2], base), `${INTAKE}/${f}`);
  }
  for (const m of read('src/lib/photo-places.ts').match(/export const PLACE_PATH[\s\S]*?\n\};/)[0].matchAll(/:\s*'([^']+)'/g)) add(normalise(m[1]), 'src/lib/photo-places.ts');
  for (const m of read('src/lib/intake-todo.ts').matchAll(/\bpath: '([^']+)'/g)) add(normalise(m[1]), 'src/lib/intake-todo.ts');
  for (const m of read('src/lib/intake-path-map.ts').match(/const FORM_PATH_MAP[\s\S]*?\n\};/)[0].matchAll(/'[^']+':\s*'([^']+)'/g)) add(normalise(m[1]), 'src/lib/intake-path-map.ts');
  return found;
}

/** The paths the types don't declare, each with the compiler's own words. */
function undeclared(paths) {
  const lines = paths.map((p, i) => {
    let t = 'SiteContent';
    for (const seg of p.split('.')) t = /^\d+$/.test(seg) ? `NonNullable<${t}>[number]` : `NonNullable<${t}>[${JSON.stringify(seg)}]`;
    return `type P${i} = ${t};`;
  });
  const name = 'site.ts';
  const head = `${SITE_TYPES_SOURCE}\n`;
  const text = head + lines.join('\n') + '\n';
  const firstLine = head.split('\n').length - 1;
  const opts = { strict: true, noEmit: true, types: [], lib: ['lib.es2022.d.ts'] };
  const host = ts.createCompilerHost(opts);
  const getSourceFile = host.getSourceFile;
  host.getSourceFile = (f, v) => (f === name ? ts.createSourceFile(f, text, v) : getSourceFile.call(host, f, v));
  const program = ts.createProgram([name], opts, host);
  const out = [];
  for (const d of ts.getPreEmitDiagnostics(program)) {
    const line = d.file ? d.file.getLineAndCharacterOfPosition(d.start).line : -1;
    const i = line - firstLine;
    out.push(`${paths[i] ?? '(the types themselves)'}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`);
  }
  return out;
}

test('the scan finds what the intake writes, extensions.insured among it', () => {
  const found = intakePaths();
  for (const p of ['extensions.insured', 'extensions.serviceArea', 'brand.name', 'images.nav.logoImage', 'images.footer.logoImage', 'services.items.0.typicalJobs']) {
    assert.ok(found.has(p), `${p} not found by the scan`);
  }
  assert.ok(found.size > 40, `only ${found.size} paths: the scan has stopped seeing the intake`);
});

test('every path the intake writes is declared by the types a client repo ships with', () => {
  const found = intakePaths();
  const missing = undeclared([...found.keys()]);
  assert.deepEqual(missing, [], `the client repo's site.ts would not build:\n${missing.map((m) => {
    const p = m.split(':')[0];
    return `  ${m}  (written in ${found.get(p) ?? '?'})`;
  }).join('\n')}`);
});

test('the check fails on a path the types do not declare', () => {
  assert.equal(undeclared(['extensions.notARealField']).length, 1);
  assert.deepEqual(undeclared(['extensions.hours.all', 'work.projects.0.before.url']), []);
});
