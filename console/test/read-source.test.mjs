// The helper the suite reads source text through, and why it exists.
//
// On 2026-12-01 three console tests failed on a clean `master` for no reason but the checkout's
// line endings: `core.autocrlf=true` (Git's Windows default) puts CRLF in the working tree while
// the index holds LF, and a regex matching across lines — `/<SiteBuildsStrip\n\s+layout="slim"/` —
// cannot match `\r\n`. They reported drift in code that had not drifted. readSource compares the
// committed shape instead.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { readSource } from './helpers/read-source.mjs';

test('readSource reads a CRLF file as the LF the repo stores', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'read-source-'));
  try {
    const crlf = path.join(dir, 'crlf.tsx');
    const lf = path.join(dir, 'lf.tsx');
    const body = '<SiteBuildsStrip\n  layout="slim"\n/>\n';
    writeFileSync(crlf, body.replace(/\n/g, '\r\n'));
    writeFileSync(lf, body);
    // The assertion the three tests make, against both checkouts of the same file.
    for (const [name, file] of [['CRLF', crlf], ['LF', lf]]) {
      assert.match(readSource(file), /<SiteBuildsStrip\n\s+layout="slim"/, name);
    }
    assert.equal(readSource(crlf), readSource(lf), 'the two checkouts read identically');
    assert.ok(!readSource(crlf).includes('\r'), 'no carriage return survives');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('the tests that match across lines read through it, not readFileSync', () => {
  // Both files failed this way; a reader put back would fail here rather than on a Windows machine
  // only. Read through the helper itself, so the guard holds on either checkout.
  for (const f of ['console-ui-round2.test.mjs', 'site-builds-board.test.mjs']) {
    const src = readSource(fileURLToPath(new URL(f, import.meta.url)));
    assert.match(src, /import \{ readSource \} from '\.\/helpers\/read-source\.mjs';/, f);
    assert.ok(!/readFileSync\(/.test(src), `${f} reads source with readFileSync again`);
  }
});
