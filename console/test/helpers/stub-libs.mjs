/**
 * Runs a console route for real while standing in for the modules that would touch a vendor.
 * `stubLibs({ teardownOps: ['loadTeardownOps'] })` replaces src/lib/teardownOps.ts;
 * each named export calls `globalThis.__stubs.teardownOps.loadTeardownOps(...)`.
 *
 * From Node 22.22.3 and 24.11.1, tsx uses `registerHooks`, which runs before anything `register`
 * adds: the stand-ins were skipped on CI and the real modules loaded. So this follows tsx's own
 * version rule. Older versions have `registerHooks` too, but can't pass a CommonJS file through it.
 */
import { existsSync, readFileSync } from 'node:fs';
import * as nodeModule from 'node:module';
import { fileURLToPath } from 'node:url';
import { transformSync } from 'esbuild';

const SRC = new URL('../../src/', import.meta.url).href;
let stubs = {};
export function initialize(data) {
  stubs = data;
}

const [major, minor, patch] = process.versions.node.split('.').map(Number);
const atLeast = (m, p) => minor > m || (minor === m && patch >= p);
const syncHooks = major === 22 ? atLeast(22, 3) : major === 24 ? atLeast(11, 1) : major === 25 ? atLeast(1, 0) : major > 25;

export function stubLibs(data) {
  if (!syncHooks) return nodeModule.register(import.meta.url, { data });
  stubs = data;
  nodeModule.registerHooks({ resolve, load });
}

export function resolve(specifier, context, next) {
  if (specifier === 'server-only') return { url: 'data:text/javascript,', format: 'module', shortCircuit: true };
  const name = /^(?:@\/lib|\.)\/([\w-]+)$/.exec(specifier)?.[1];
  if (name && stubs[name]) {
    const source = stubs[name].map((x) => `export const ${x} = (...a) => globalThis.__stubs[${JSON.stringify(name)}].${x}(...a);`).join('\n');
    return { url: `data:text/javascript,${encodeURIComponent(source)}`, format: 'module', shortCircuit: true };
  }
  if (specifier === 'next/server') return next('next/server.js', context);
  const at = specifier.startsWith('@/') ? new URL(specifier.slice(2), SRC) : specifier.startsWith('.') ? new URL(specifier, context.parentURL) : null;
  if (at?.href.startsWith(SRC)) {
    const url = [at.href, `${at.href}.ts`].find((u) => u.endsWith('.ts') && existsSync(fileURLToPath(u)));
    if (url) return { url, format: 'module', shortCircuit: true };
  }
  return next(specifier, context);
}

/** The console has no "type": "module", so tsx would load its files as CommonJS, past this hook. */
export function load(url, context, next) {
  if (!url.startsWith(SRC)) return next(url, context);
  const { code } = transformSync(readFileSync(fileURLToPath(url), 'utf8'), { loader: 'ts', sourcefile: url });
  return { format: 'module', source: code, shortCircuit: true };
}
