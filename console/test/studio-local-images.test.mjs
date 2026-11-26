/**
 * The Studio shows a draft's exported photographs.
 *
 * What shipped (found 2026-11-25): `_e2e_test_starter`'s draft carried the export pipeline's
 * `/img/<hash>` bases, so every catalog component asked the console for
 * `/img/<hash>-<width>.webp`. The console served nothing at /img, and the Studio rendered the
 * whole site without a single photograph (the hero showed its alt text). The files were sitting in
 * `clients/<slug>/repo/public/img` all along.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { findLocalImage, isLocalImageFile, slugFromReferer } from '../src/lib/studioLocalImage.ts';
import { LOCAL_IMAGE_WIDTHS } from '../src/lib/localImage.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));

test('only the pipeline\'s own file names are accepted', () => {
  for (const w of LOCAL_IMAGE_WIDTHS) {
    assert.ok(isLocalImageFile(`115cadc254b490fe-${w}.webp`), `${w}.webp`);
    assert.ok(isLocalImageFile(`115cadc254b490fe-${w}.avif`), `${w}.avif`);
  }
  for (const bad of [
    '115cadc254b490fe',              // the base is not a file
    '115cadc254b490fe-800.webp',     // not a pipeline width
    '115cadc254b490fe-640.png',      // not a pipeline format
    '../115cadc254b490fe-640.webp',  // a path
    '..%2f115cadc254b490fe-640.webp',
    'site.ts',
    '.env.local',
  ]) assert.equal(isLocalImageFile(bad), false, bad);
});

test('the asking page\'s client comes from its /c/<slug>/ Referer', () => {
  assert.equal(slugFromReferer('http://127.0.0.1:3040/c/_e2e_test_starter/build'), '_e2e_test_starter');
  assert.equal(slugFromReferer('http://127.0.0.1:3040/c/acme-roofing'), 'acme-roofing');
  assert.equal(slugFromReferer('http://127.0.0.1:3040/leads/abc'), null);
  assert.equal(slugFromReferer('http://127.0.0.1:3040/c/..%2f..%2fetc/build'), null);
  assert.equal(slugFromReferer(null), null);
  assert.equal(slugFromReferer('not a url'), null);
});

test('the file is found in the asking client\'s repo first, then any client\'s', () => {
  const root = mkdtempSync(path.join(tmpdir(), 'studio-img-'));
  try {
    const put = (slug, file) => {
      const dir = path.join(root, 'clients', slug, 'repo', 'public', 'img');
      mkdirSync(dir, { recursive: true });
      writeFileSync(path.join(dir, file), slug);
      return path.join(dir, file);
    };
    const a = put('alpha', 'aaaaaaaaaaaaaaaa-640.webp');
    const b = put('beta', 'aaaaaaaaaaaaaaaa-640.webp');
    const onlyB = put('beta', 'bbbbbbbbbbbbbbbb-1024.avif');
    const slugs = ['alpha', 'beta'];

    assert.equal(findLocalImage(root, 'aaaaaaaaaaaaaaaa-640.webp', 'beta', slugs), b);
    assert.equal(findLocalImage(root, 'aaaaaaaaaaaaaaaa-640.webp', null, slugs), a);
    assert.equal(findLocalImage(root, 'bbbbbbbbbbbbbbbb-1024.avif', 'alpha', slugs), onlyB);
    assert.equal(findLocalImage(root, 'cccccccccccccccc-640.webp', 'alpha', slugs), null);
    assert.equal(findLocalImage(root, '../aaaaaaaaaaaaaaaa-640.webp', 'alpha', slugs), null);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('the console serves /img through that lookup', () => {
  const route = path.join(HERE, '..', 'src', 'app', 'img', '[file]', 'route.ts');
  assert.ok(existsSync(route), 'console/src/app/img/[file]/route.ts');
});
