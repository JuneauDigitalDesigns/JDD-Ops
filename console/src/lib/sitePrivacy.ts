import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { opsRoot } from '@/lib/paths';

/**
 * Loader for jdd-ops/lib/site-privacy.js: the ONE writer of the privacy policy page every client
 * site publishes at /privacy. onboard.js runs it on every provisioning run; the export runs it on
 * every export. Loaded like siteLayout.ts, so Next does not bundle a file from outside the console
 * root. Server-only: imports node:fs.
 */
export interface PrivacyFlags {
  receptionist: boolean;
  callback: boolean;
  /** False when nothing said which sections apply, so every section shows. */
  known: boolean;
}

export interface SitePrivacyModule {
  PRIVACY_PAGE: string;
  privacyFlagsFromEnvFile(path: string): PrivacyFlags;
  writeSitePrivacy(repoDir: string, templateDir: string, flags: PrivacyFlags, opts?: { write?: boolean }): { written: string[] };
}

const cache = new Map<string, Promise<SitePrivacyModule>>();

export function loadSitePrivacy(): Promise<SitePrivacyModule> {
  const path = resolve(opsRoot(), 'lib', 'site-privacy.js');
  const url = `${pathToFileURL(path).href}?v=${statSync(path).mtimeMs}`;
  let mod = cache.get(url);
  if (!mod) {
    cache.clear();
    mod = import(/* webpackIgnore: true */ url) as Promise<SitePrivacyModule>;
    cache.set(url, mod);
  }
  return mod;
}
