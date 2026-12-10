import 'server-only';
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { opsRoot } from './paths';

/** Bridge to jdd-ops/lib/retell-list.js. Same `webpackIgnore` + mtime-keyed import as repairOps.ts. */
export interface RetellListModule {
  listVoiceAgents(apiKey: string): Promise<{ agent_id?: string; agent_name?: string }[]>;
}

const cache = new Map<string, Promise<RetellListModule>>();

export function loadRetellList(): Promise<RetellListModule> {
  const path = resolve(opsRoot(), 'lib', 'retell-list.js');
  const url = `${pathToFileURL(path).href}?v=${statSync(path).mtimeMs}`;

  let mod = cache.get(url);
  if (!mod) {
    cache.clear();
    mod = import(/* webpackIgnore: true */ url) as Promise<RetellListModule>;
    cache.set(url, mod);
  }
  return mod;
}
