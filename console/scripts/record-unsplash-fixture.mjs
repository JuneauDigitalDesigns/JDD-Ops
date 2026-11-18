// Record real Unsplash search responses for the preview's stock photos (test/fixtures/unsplash/),
// with Xander's UNSPLASH_ACCESS_KEY from jdd-ops/.env. First recorded 2026-11-18.
// Read only: one search per trade term, no download events (nothing is "used"). The key is sent in
// the request header only and never written to a file or printed.
//
//   node scripts/record-unsplash-fixture.mjs
//
// It reads the .env one level above console/. A worktree has none there, so pass the key in the
// environment instead (UNSPLASH_ACCESS_KEY), resolved inside the command so it is never echoed.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CONSOLE = fileURLToPath(new URL('..', import.meta.url));
const env = (() => {
  try {
    return Object.fromEntries(
      readFileSync(resolve(CONSOLE, '..', '.env'), 'utf8').split(/\r?\n/)
        .map((l) => l.trim()).filter((l) => l && !l.startsWith('#') && l.includes('='))
        .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^['"]|['"]$/g, '')]),
    );
  } catch { return {}; }
})();
const key = process.env.UNSPLASH_ACCESS_KEY || env.UNSPLASH_ACCESS_KEY;
if (!key) {
  console.error('No UNSPLASH_ACCESS_KEY in jdd-ops/.env: nothing recorded.');
  process.exit(1);
}
for (const term of ['air conditioner repair', 'roof repair', 'plumber', 'lawn mowing', 'car detailing']) {
  const u = new URL('https://api.unsplash.com/search/photos');
  u.searchParams.set('query', term);
  u.searchParams.set('per_page', '12');
  u.searchParams.set('orientation', 'landscape');
  u.searchParams.set('content_filter', 'high');
  const res = await fetch(u, { headers: { Authorization: `Client-ID ${key}`, 'Accept-Version': 'v1' } });
  if (!res.ok) { console.error(`${term}: HTTP ${res.status}`); continue; }
  const body = await res.json();
  const file = join(CONSOLE, 'test/fixtures/unsplash', `search-${term.replace(/\s+/g, '-')}.json`);
  writeFileSync(file, `${JSON.stringify(body, null, 2)}\n`);
  console.log(`${term}: ${body.results?.length ?? 0} results → ${file}`);
}
