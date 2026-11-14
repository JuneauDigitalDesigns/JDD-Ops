// The client's Google account (label W8 "Client's Google account", help W124 "Added as an owner when
// you set up Search Console."), approved 2026-11-14. It is an email, so it is NEVER written to
// site.ts or the draft: site.ts is exported into the client's public repo. It lives in the
// console-local clients/<slug>/search-console.json (git-ignored), which /manage › Search reads to
// pre-fill its owner field. Written atomically; an empty field removes the key.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { writeGoogleAccount, readGoogleAccount } from '../src/lib/search-console-settings.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('the Google account is saved to search-console.json, trimmed, other keys kept', () => {
  const dir = mkdtempSync(join(tmpdir(), 'scs-'));
  writeFileSync(join(dir, 'search-console.json'), JSON.stringify({ other: 1 }));
  writeGoogleAccount(dir, '  dana.owner@gmail.com ');
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'search-console.json'), 'utf8')), { other: 1, googleAccount: 'dana.owner@gmail.com' });
  assert.equal(readGoogleAccount(dir), 'dana.owner@gmail.com');
  assert.deepEqual(readdirSync(dir), ['search-console.json'], 'no temp file left behind');
});

test('an empty field removes the key, and the file is created only when there is something to keep', () => {
  const dir = mkdtempSync(join(tmpdir(), 'scs-'));
  writeGoogleAccount(dir, '');
  assert.equal(existsSync(join(dir, 'search-console.json')), false);
  writeGoogleAccount(dir, 'a@b.co');
  writeGoogleAccount(dir, '   ');
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'search-console.json'), 'utf8')), {});
  assert.equal(readGoogleAccount(dir), '');
});

test('the intake field is labelled as approved and never writes site.ts or the draft', () => {
  const area = readFileSync(path.join(ROOT, 'src/components/wizard/intake/AreaStep.tsx'), 'utf8');
  assert.ok(area.includes("Client’s Google account") || area.includes("Client's Google account") || area.includes('Client&apos;s Google account'));
  assert.ok(area.includes('Added as an owner when you set up Search Console.'));
  assert.match(area, /\/api\/build\/search-console-settings/);
  assert.doesNotMatch(area, /setField\([^)]*google/i);
});
