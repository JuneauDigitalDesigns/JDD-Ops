/**
 * Runs a console route for real while standing in for the modules that would touch a vendor.
 * `register(..., { data: { teardownOps: ['loadTeardownOps'] } })` replaces src/lib/teardownOps.ts;
 * each named export calls `globalThis.__stubs.teardownOps.loadTeardownOps(...)`.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { transform } from 'esbuild';

const SRC = new URL('../../src/', import.meta.url).href;
let stubs = {};
export function initialize(data) {
  stubs = data;
}

export async function resolve(specifier, context, next) {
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
export async function load(url, context, next) {
  if (!url.startsWith(SRC)) return next(url, context);
  const { code } = await transform(readFileSync(fileURLToPath(url), 'utf8'), { loader: 'ts', sourcefile: url });
  return { format: 'module', source: code, shortCircuit: true };
}
