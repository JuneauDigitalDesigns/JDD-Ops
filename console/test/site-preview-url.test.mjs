/**
 * The onboarding "Review the site" step previews a host that exists.
 *
 * Shipped bug (found 2026-11-18): `vercelAppHost` from @jdd/schema returns the DNS label
 * (`e2etestgrowth`), not the host, and SiteHero built `https://${vercelAppHost(slug)}` from it. The
 * preview iframe, Open site and Copy all went to `https://e2etestgrowth`, which no resolver can
 * find ("server IP address could not be found"), while the display text re-added `.vercel.app`
 * and looked right. Reload preview reloaded the same nonexistent host.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { vercelAppHost } from '@jdd/schema';
import { sitePreviewUrl } from '../src/lib/liveUrl.ts';

const CONSOLE = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const HERO = readFileSync(resolve(CONSOLE, 'src/components/onboard/SiteHero.tsx'), 'utf8');

test('vercelAppHost is a label, so the preview must add .vercel.app', () => {
  // Pins the package contract the fix depends on: if it ever returns a full host, the helper
  // must not double the suffix (covered below), and this assertion says why it changed.
  assert.equal(vercelAppHost('_e2e_test_growth'), 'e2etestgrowth');
});

test('the derived preview URL is the host Vercel serves', () => {
  for (const [slug, host] of [
    ['_e2e_test_growth', 'e2etestgrowth.vercel.app'],
    ['e2e_test_growth', 'e2etestgrowth.vercel.app'],
    ['juneau-digital-designs', 'juneau-digital-designs.vercel.app'],
    ['acme-roofing-2', 'acme-roofing-2.vercel.app'],
  ]) {
    const got = sitePreviewUrl(vercelAppHost(slug));
    assert.equal(new URL(got.url).hostname, host, slug);
    assert.equal(got.source, 'derived');
  }
  assert.equal(sitePreviewUrl('acme.vercel.app').host, 'acme.vercel.app', 'never doubles the suffix');
});

test('the alias Vercel reports wins over the derived one', () => {
  const reported = [
    { name: 'acme.com', verified: true, redirect: null },
    { name: 'www.acme.com', verified: true, redirect: 'acme.com' },
    { name: 'acme-k3j9x.vercel.app', verified: true, redirect: null },
  ];
  const got = sitePreviewUrl('acme', reported);
  assert.equal(got.url, 'https://acme-k3j9x.vercel.app');
  assert.equal(got.source, 'vercel-alias');
  // A redirecting alias is not where the site lives.
  const redirecting = [{ name: 'old.vercel.app', verified: true, redirect: 'acme.com' }];
  assert.equal(sitePreviewUrl('acme', redirecting).url, 'https://acme.vercel.app');
});

test('SiteHero takes every URL from sitePreviewUrl', () => {
  assert.match(HERO, /sitePreviewUrl\(vercelAppHost\(site\.slug\), reported\)/);
  assert.match(HERO, /src=\{url\}/, 'the iframe loads the helper URL');
  assert.match(HERO, /<a href=\{url\}/, 'Open site uses the helper URL');
  assert.match(HERO, /<CopyButton value=\{url\}/, 'Copy uses the helper URL');
  // The old construction: a scheme glued straight onto the label.
  assert.doesNotMatch(HERO, /`https:\/\/\$\{host\}`/);
  assert.doesNotMatch(HERO, /https:\/\/\$\{vercelAppHost/);
});
