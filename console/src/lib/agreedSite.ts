import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * The clients/{slug}/site.ts an export agreed with, recorded in the client repo beside the
 * composition manifest (`.studio/site-agreed.json`).
 *
 * The export refuses a draft that lags site.ts (lib/siteDrift.ts exportDriftRefusal), so the
 * site.ts it read is the one its content agrees with. The Build page reads this back when it opens
 * the client on its repo (lib/repoSiteDrift.ts diskStart): the same fingerprint today means site.ts
 * hasn't changed since the export, even where the Studio's copy differs from it. Before the record
 * (_e2e_test_starter, 2026-12-22) that open simply assumed agreement, and a changed site.ts never
 * reached the Studio or the Deploy dialog.
 *
 * Only a fingerprint (lib/siteDrift.ts siteFingerprint), never content. Server-only: node:fs.
 */
export function agreedSitePath(repoDir: string): string {
  return resolve(repoDir, '.studio', 'site-agreed.json');
}

/** Record the fingerprint, or remove the record (`null`: this export's content isn't site.ts's). */
export function writeAgreedSite(repoDir: string, fingerprint: string | null): void {
  const path = agreedSitePath(repoDir);
  if (!fingerprint) {
    rmSync(path, { force: true });
    return;
  }
  mkdirSync(resolve(repoDir, '.studio'), { recursive: true });
  writeFileSync(path, JSON.stringify({ version: 1, siteFingerprint: fingerprint }, null, 2) + '\n', 'utf8');
}

/** The recorded fingerprint, or null when there is no readable record. */
export function readAgreedSite(repoDir: string): string | null {
  const path = agreedSitePath(repoDir);
  if (!existsSync(path)) return null;
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8')) as { version?: unknown; siteFingerprint?: unknown };
    return parsed.version === 1 && typeof parsed.siteFingerprint === 'string' ? parsed.siteFingerprint : null;
  } catch {
    return null;
  }
}
