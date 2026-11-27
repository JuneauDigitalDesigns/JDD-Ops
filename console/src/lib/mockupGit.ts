import 'server-only';
/**
 * A trade mockup's repo: its default commit, and putting the live link back on it.
 *
 * The mockup's default is a commit in its own repo (lib/mockupStore.ts `default.json`). Clearing the
 * mockup, by hand or after Promote, makes the working tree that commit's tree again (`git read-tree
 * -u --reset`, which also removes every file added since, the last lead's photos included), commits
 * it on top and pushes, so Vercel rebuilds the sample site and the link a prospect was sent no
 * longer shows their details. History is kept: the repos are the agency's private ones.
 *
 * Same push as the Studio's Deploy (app/api/build/export): an explicit refspec, the GitHub token
 * injected for the one call and redacted from anything returned.
 */
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { resolveDeployTarget, readSyncState, runGit, type GitResult } from '@/lib/git-state';
import { loadGithubToken } from '@/lib/opsSecrets';
import { mockupPaths, readDefaultInfo, restoreDefaultFiles, saveMockupDefault, writeExportSession } from '@/lib/mockupStore';

const GIT_TIMEOUT_MS = 30_000;
const PUSH_TIMEOUT_MS = 120_000;

function tail(r: GitResult, token: string | null): string {
  let out = [r.stdout, r.stderr].filter((s) => s.trim()).join('\n').split('\n').slice(-12).join('\n');
  out = out.replace(/https:\/\/[^@\s/]+@/g, 'https://***@');
  if (token) out = out.split(token).join('***');
  return out;
}

/** The repo's HEAD, when the mockup has a repo of its own. */
export async function repoHead(repoDir: string): Promise<string | null> {
  if (!existsSync(resolve(repoDir, '.git'))) return null;
  const r = await runGit(repoDir, ['rev-parse', 'HEAD'], { timeout: GIT_TIMEOUT_MS });
  return r.code === 0 ? r.stdout.trim() || null : null;
}

/** Save the mockup at rest as its default, with its repo's HEAD as the commit a reset goes back to. */
export async function saveDefaultWithRepo(repoRoot: string, slug: string) {
  return saveMockupDefault(repoRoot, slug, await repoHead(mockupPaths(repoRoot, slug).repoDir));
}

export type ResetResult =
  | { ok: true; pushed: boolean; detail: string }
  | { ok: false; detail: string };

/**
 * Put the mockup back to its default: its site.ts and draft (always), then its repo to the default
 * commit, committed and pushed. A mockup whose default has no commit (saved before its repo
 * existed) gets its files back and nothing pushed, which the result says.
 */
export async function resetMockup(repoRoot: string, slug: string): Promise<ResetResult> {
  const info = readDefaultInfo(repoRoot, slug);
  if (!info) return { ok: false, detail: `The ${slug} mockup has no saved default to go back to.` };
  restoreDefaultFiles(repoRoot, slug);
  writeExportSession(repoRoot, slug, null);
  if (!info.repoCommit) return { ok: true, pushed: false, detail: 'No default commit is recorded, so the live link was not changed.' };

  const repoDir = mockupPaths(repoRoot, slug).repoDir;
  const target = await resolveDeployTarget(repoDir);
  if (!target || target.blocker || !target.hasRemote) {
    return { ok: false, detail: `clients/${slug}/repo can't be pushed (${target?.blocker ?? 'not a git repository'}). Its files were put back.` };
  }
  const token = loadGithubToken();
  const reset = await runGit(repoDir, ['read-tree', '-u', '--reset', info.repoCommit], { timeout: GIT_TIMEOUT_MS });
  if (reset.code !== 0) return { ok: false, detail: `git read-tree failed: ${tail(reset, token)}` };
  const commit = await runGit(repoDir, ['commit', '-m', 'mockup: back to the sample site'], { timeout: GIT_TIMEOUT_MS });
  const nothing = /nothing to commit|working tree clean/i.test(`${commit.stdout}\n${commit.stderr}`);
  if (commit.code !== 0 && !nothing) return { ok: false, detail: `git commit failed: ${tail(commit, token)}` };

  const pre = await readSyncState(repoDir, target);
  if (pre.behind > 0) return { ok: false, detail: `clients/${slug}/repo is behind origin/${target.remoteBranch}; the reset was committed locally but not pushed.` };
  const originUrl = (await runGit(repoDir, ['remote', 'get-url', 'origin'])).stdout.trim();
  const useToken = Boolean(token) && originUrl.startsWith('https://');
  const args = useToken
    ? ['-c', 'credential.helper=', 'push', originUrl.replace('https://', `https://${token}@`), `HEAD:${target.remoteBranch}`]
    : ['push', '-u', 'origin', `HEAD:${target.remoteBranch}`];
  const push = await runGit(repoDir, args, { timeout: PUSH_TIMEOUT_MS });
  if (push.code !== 0) return { ok: false, detail: `The reset is committed locally but the push failed: ${tail(push, token)}` };
  return { ok: true, pushed: true, detail: `Pushed to origin/${target.remoteBranch}.` };
}
