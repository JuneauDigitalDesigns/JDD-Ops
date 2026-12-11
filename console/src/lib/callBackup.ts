import 'server-only';
import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { opsRoot } from './paths';

export interface CallBackupArgs {
  accountSid: string | null;
  authToken: string | null;
  phoneNumber: string | null | undefined;
  /** CLIENT_FORWARD_PHONE: the owner's real line. */
  ownerPhone: string | null | undefined;
}

/** Bridge to jdd-ops/lib/call-backup.js: what rings when a client site is down. Same `webpackIgnore` + mtime-keyed import as repairOps.ts. */
export interface CallBackupModule {
  probeCallBackup(args: CallBackupArgs): Promise<{
    /** null: could not check, see `reason`. */
    state: 'ok' | 'none' | 'stale' | 'other' | 'no-number' | null;
    reason?: string;
  }>;
  ensureCallBackup(args: CallBackupArgs & { siteSlug: string }): Promise<{
    ok: boolean;
    before?: string | null;
    after?: string | null;
    reason: string | null;
    noop?: boolean;
  }>;
}

const cache = new Map<string, Promise<CallBackupModule>>();

export function loadCallBackup(): Promise<CallBackupModule> {
  const path = resolve(opsRoot(), 'lib', 'call-backup.js');
  const url = `${pathToFileURL(path).href}?v=${statSync(path).mtimeMs}`;

  let mod = cache.get(url);
  if (!mod) {
    cache.clear();
    mod = import(/* webpackIgnore: true */ url) as Promise<CallBackupModule>;
    cache.set(url, mod);
  }
  return mod;
}
