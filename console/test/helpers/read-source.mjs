// Reading a source file to assert its SHAPE, on any checkout.
//
// The three tests this helper was written for (console-ui-round2.test.mjs twice,
// site-builds-board.test.mjs once) match regexes that span lines — `/<SiteBuildsStrip\n\s+layout="slim"/`
// and friends — against the file as it sits on disk. The repo stores LF, but `core.autocrlf=true`
// is the default on a Windows install of Git, so a Windows checkout holds CRLF: the literal `\n`
// in the regex has a `\r` in front of it and never matches. The three tests then failed reporting
// drift they had not found, on a tree byte-identical to the one CI passes — the same "a check that
// cries wolf is worse than no check" lesson `.gitattributes` already records for the dry-run
// recordings and the JSON fixtures.
//
// Normalizing the line endings on read is not a weaker assertion: it is the committed shape (LF,
// what the index holds and what every other machine checks out) being compared, instead of one
// checkout's end-of-line convention. Use this, not a bare readFileSync, wherever a test matches
// source text.
import { readFileSync } from 'node:fs';

/** A source file's text with its line endings normalized to LF. */
export function readSource(file) {
  return readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
}

/**
 * A file this test needs from an install, not from the repo.
 *
 * The same session found eight console tests failing on a worktree whose `npm ci` had not run (or
 * had not finished): they read the installed @jdd/ui, @jdd/schema or Next font data, and an ENOENT
 * on a path deep inside node_modules reads like the drift they were written to catch. Say what is
 * missing and what fixes it, so a missing install can never be mistaken for a finding. Never skip
 * — `test/fixtures/dry-run` already taught the suite what a skipped guard costs.
 */
export function readInstalled(file, pkg) {
  try {
    return readSource(file);
  } catch (e) {
    if (e?.code !== 'ENOENT') throw e;
    throw new Error(
      `${file} is missing: ${pkg} is not installed in console/node_modules. This is not drift — ` +
      'run `npm ci` in console/ (every worktree installs its own; node_modules is never linked). ' +
      `Original: ${e.message}`,
    );
  }
}
