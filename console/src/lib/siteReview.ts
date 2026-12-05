import { statSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { opsRoot } from '@/lib/paths';

/**
 * Loader for jdd-ops/lib/site-review.js: the ONE writer of the review funnel page every client
 * site publishes at /review. onboard.js runs it on every provisioning run; the export runs it on
 * every export. Loaded like siteLayout.ts / sitePrivacy.ts, so Next does not bundle a file from
 * outside the console root. Server-only: imports node:fs.
 */
export interface SiteReviewModule {
  REVIEW_PAGE: string;
  writeSiteReview(repoDir: string, templateDir: string, opts?: { write?: boolean }): { written: string[] };
  removeSiteReview(repoDir: string): { removed: string[] };
}

const cache = new Map<string, Promise<SiteReviewModule>>();

export function loadSiteReview(): Promise<SiteReviewModule> {
  const path = resolve(opsRoot(), 'lib', 'site-review.js');
  const url = `${pathToFileURL(path).href}?v=${statSync(path).mtimeMs}`;
  let mod = cache.get(url);
  if (!mod) {
    cache.clear();
    mod = import(/* webpackIgnore: true */ url) as Promise<SiteReviewModule>;
    cache.set(url, mod);
  }
  return mod;
}
