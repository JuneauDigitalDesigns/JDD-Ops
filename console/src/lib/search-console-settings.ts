/**
 * The console-local Search Console settings for one site: `clients/<slug>/search-console.json`
 * (or a site-N folder's), git-ignored with the rest of clients/*. Holds the client's Google account
 * (W8 "Client's Google account", W124), which /manage › Search reads to pre-fill its owner field.
 *
 * Never site.ts or the draft: site.ts is exported into the client's public repo, and an email must
 * not ship in a site's code (the Search Console session's rule, 2026-11-14). Written atomically,
 * temp file then rename; an empty value removes the key, and other keys are kept.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const FILE = 'search-console.json';

function read(dir: string): Record<string, unknown> {
  const file = join(dir, FILE);
  if (!existsSync(file)) return {};
  try {
    const v = JSON.parse(readFileSync(file, 'utf8'));
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

export function readGoogleAccount(dir: string): string {
  const v = read(dir).googleAccount;
  return typeof v === 'string' ? v : '';
}

export function writeGoogleAccount(dir: string, raw: string): void {
  const file = join(dir, FILE);
  const value = raw.trim();
  if (!value && !existsSync(file)) return;
  const next = { ...read(dir) };
  if (value) next.googleAccount = value;
  else delete next.googleAccount;
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  renameSync(tmp, file);
}
