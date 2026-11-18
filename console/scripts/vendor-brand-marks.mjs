// Vendor the social brand marks the footers use (Xander, 2026-11-18) from Simple Icons, CC0, at a
// pinned version, into console/vendor/simple-icons-<version>/: each mark's SVG unmodified, the
// licence, and a manifest of each brand's title, colour, source and guidelines as Simple Icons
// records them. lib/brandMarks.tsx carries the same path data inline (client repos get that file,
// not these), and test/brand-marks.test.mjs holds the two equal.
//
//   node scripts/vendor-brand-marks.mjs
//
// Network: one `npm pack` of the pinned version. Nothing at build or run time.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const SIMPLE_ICONS_VERSION = '16.36.0';
/** Simple Icons slug → its title there. Only brands Simple Icons carries: LinkedIn, BBB and Angi
 *  aren't in it. Google is left out on purpose: it allows its G only in full colour, never
 *  recoloured, and this G is one colour. Nextdoor's is its
 *  wordmark, unreadable at footer size (lib/brandMarks.tsx). */
export const SLUGS = {
  facebook: 'Facebook',
  instagram: 'Instagram',
  yelp: 'Yelp',
  youtube: 'YouTube',
  tiktok: 'TikTok',
  x: 'X',
};

/**
 * Runs only when this file is run (`node scripts/vendor-brand-marks.mjs`), never when imported.
 * test/brand-marks.test.mjs imports the constants above, and until 2026-11-18 importing ran the
 * whole thing: every `npm test` packed Simple Icons over the network and rewrote vendor/, which a
 * Windows checkout then showed as changed (LF written over its CRLF copies).
 */
const isMain = Boolean(process.argv[1]) && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) vendor();

function vendor() {
const CONSOLE = fileURLToPath(new URL('..', import.meta.url));
const out = join(CONSOLE, 'vendor', `simple-icons-${SIMPLE_ICONS_VERSION}`);
const tmp = mkdtempSync(join(tmpdir(), 'simple-icons-'));
try {
  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  execFileSync(npm, ['pack', `simple-icons@${SIMPLE_ICONS_VERSION}`, '--silent'], { cwd: tmp, shell: process.platform === 'win32' });
  execFileSync('tar', ['-xzf', `simple-icons-${SIMPLE_ICONS_VERSION}.tgz`], { cwd: tmp });
  const pkg = join(tmp, 'package');
  const data = JSON.parse(readFileSync(join(pkg, 'data', 'simple-icons.json'), 'utf8'));
  const icons = Array.isArray(data) ? data : data.icons;
  mkdirSync(out, { recursive: true });
  const manifest = { package: 'simple-icons', version: SIMPLE_ICONS_VERSION, license: 'CC0-1.0', marks: {} };
  for (const [slug, title] of Object.entries(SLUGS)) {
    const meta = icons.find((i) => i.title === title);
    if (!meta) throw new Error(`simple-icons@${SIMPLE_ICONS_VERSION} has no "${title}"`);
    copyFileSync(join(pkg, 'icons', `${slug}.svg`), join(out, `${slug}.svg`));
    manifest.marks[slug] = { title, hex: meta.hex, source: meta.source, guidelines: meta.guidelines ?? null };
  }
  copyFileSync(join(pkg, 'LICENSE.md'), join(out, 'LICENSE.md'));
  copyFileSync(join(pkg, 'DISCLAIMER.md'), join(out, 'DISCLAIMER.md'));
  writeFileSync(join(out, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`vendored ${Object.keys(SLUGS).length} marks from simple-icons@${SIMPLE_ICONS_VERSION} → ${out}`);
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
}
