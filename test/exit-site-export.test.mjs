// The exit copy of a client site (Terms of Service v6.0 §9.1, exit design note §3).
//
// The bug this guards is the one the old teardown shipped: a departing client got nothing, and the
// promise in the sales tool ("we hand over a full export") was never built. The rules each test pins
// are the ones that would hurt if broken silently:
//   - a copy that still posts to /api/contact (or reads our env, or names a private package) would
//     be handed to a client as "static";
//   - a copy that kept @jdd/ui as a dependency would fail `npm install` for anyone outside JDD;
//   - a copy that kept the Twilio number would advertise a number released 30 days later;
//   - an unpaid copy that kept site.ts would hand over the content the Terms hold back.
//
// Hermetic: the fixture repo and its @jdd/ui source are written to a temp folder. The real build
// (npm install + next build on a real client checkout) is scripts/exit-site-check.mjs.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import {
  DEFAULT_TEMPLATE_DIR,
  listFiles,
  placeholderContent,
  prepareExitSite,
  scanForLeaks,
  vendorJddUi,
  codeLines,
} from '../lib/exit/site-export.js';

const MARKER = 'export const CONTENT: SiteContent = ';
const TWILIO = '+14075550100';
const OWNER = '+13215550199';
const SECRET = 'lit_9f8e7d6c5b4a3210';

const CONTENT = {
  brand: {
    name: 'Acme Air',
    phone: '(407) 555-0100',
    phoneHref: `tel:${TWILIO}`,
    email: 'hello@acme-air.test',
    palette: { accent: '#c2410c', bg: '#ffffff', bgSoft: '#f5f5f4', ink: '#1c1917', inkSoft: '#57534e', rule: '#e7e5e4' },
    typography: { fontSans: 'Inter', fontHeading: 'Inter', headingWeight: 700, bodyWeight: 400 },
  },
  hero: { headline: 'Cool homes in Orlando', sub: 'Call 407-555-0100 today.', image: { url: '/img/abc123', alt: 'A technician' } },
  services: {
    items: [
      { n: '01', t: 'AC repair', d: 'Same-day repair.', tag: 'Repair', icon: 'wrench', slug: 'ac-repair' },
      { n: '02', t: 'Installs', d: 'New systems.', tag: 'Install', icon: 'fan', slug: 'installs' },
    ],
  },
  nav: [{ label: 'Services', href: '/services' }, { label: 'Facebook', href: 'https://facebook.com/acme' }],
  testimonials: { items: [{ q: 'Great', a: 'Pat', r: 'Owner', stars: 5 }] },
  _meta: { schema_version: '2.1', is_placeholder: false },
};

function write(root, rel, text) {
  const p = join(root, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, text, 'utf8');
}

/** A client checkout shaped like a real one, small enough to read. */
function fixtureRepo() {
  const root = mkdtempSync(join(tmpdir(), 'exit-repo-'));
  write(root, 'package.json', JSON.stringify({
    name: 'business-site-template',
    private: true,
    scripts: { dev: 'next dev', build: 'next build', start: 'next start' },
    dependencies: {
      '@jdd/ui': 'github:JuneauDigitalDesigns/jdd-ui#v1.6.0',
      '@vercel/analytics': '^2.0.1',
      '@vercel/speed-insights': '^2.0.0',
      next: '14.2.35',
      react: '18.3.1',
    },
    devDependencies: { typescript: '^5.6.0' },
  }, null, 2));
  write(root, 'package-lock.json', '{"packages":{"node_modules/@jdd/ui":{"resolved":"git+ssh://git@github.com/JuneauDigitalDesigns/jdd-ui.git"}}}');
  write(root, 'next.config.js', "module.exports = { transpilePackages: ['@jdd/ui'], async redirects() { return []; } };\n");
  write(root, 'vercel.json', JSON.stringify({ redirects: [{ source: '/old', destination: '/new', permanent: true }], crons: [{ path: '/api/x', schedule: '* * * * *' }] }));
  write(root, '.env.local', `RETELL_API_KEY=${SECRET}\n`);
  write(root, 'README.md', '# business-site-template\n');
  write(root, '.studio/published-routes.json', '[]');
  write(root, '.git/HEAD', 'ref: refs/heads/main\n');
  write(root, 'public/google592bd3dd36f20226.html', 'google-site-verification: google592bd3dd36f20226.html');
  write(root, 'public/img/abc123-640.webp', 'webp');
  write(root, 'public/images/photo.jpg', 'jpg');
  write(root, 'public/favicon.ico', 'ico');
  write(root, 'src/app/api/contact/route.ts', "export async function POST() { return fetch(process.env.LEAD_INGEST_URL!); }\n");
  write(root, 'src/app/api/voice/route.ts', 'export async function POST() {}\n');
  write(root, 'src/middleware.ts', "export function middleware() {}\n");
  write(root, 'src/app/layout.tsx', [
    "import type { Metadata } from 'next';",
    "import { Analytics } from '@vercel/analytics/next';",
    "import { SpeedInsights } from '@vercel/speed-insights/next';",
    "import { CONTENT } from '@/data/site';",
    'export default function RootLayout({ children }: { children: React.ReactNode }) {',
    '  return (',
    '    <html lang="en">',
    '      <body>',
    '        {children}',
    '        <Analytics />',
    '        <SpeedInsights />',
    '      </body>',
    '    </html>',
    '  );',
    '}',
    '',
  ].join('\n'));
  write(root, 'src/lib/LeadForm.tsx', "'use client';\nexport * from '@jdd/ui/LeadForm';\n");
  write(root, 'src/lib/color.ts', "export * from '@jdd/ui/color';\n");
  write(root, 'src/lib/palette.ts', "export { paletteVars } from \"@jdd/ui/palette\";\n");
  write(root, 'src/components/Hero.tsx', [
    "import { LeadForm } from '@/lib/LeadForm';",
    '// The shared @jdd/ui <LeadForm> owns the POST to /api/contact.',
    'export default function Hero() {',
    '  return <section>{/* white capture card, posts to /api/contact */}<LeadForm submitLabel="Get a quote" /></section>;',
    '}',
    '',
  ].join('\n'));
  write(root, 'src/data/site.ts', `export type SiteContent = Record<string, any>;\n\n${MARKER}${JSON.stringify(CONTENT, null, 2)};\n`);
  write(root, 'src/data/seo-pages.ts', "export const PAGE_SEO = { '/': { title: 'Acme Air | AC repair in Orlando' } };\nexport const BUSINESS_JSONLD = { telephone: '+14075550100' };\n");

  const ui = 'node_modules/@jdd/ui/src';
  write(root, `${ui}/color.ts`, 'export const shade = (c: string) => c;\n');
  write(root, `${ui}/palette.ts`, "import { shade } from './color';\nexport const paletteVars = (b: unknown) => ({ b, shade });\n");
  write(root, `${ui}/LeadForm.tsx`, "import { useTurnstile } from './turnstile';\nexport function LeadForm() { return fetch('/api/contact'); }\n");
  write(root, `${ui}/turnstile.ts`, "export const useTurnstile = () => 'https://challenges.cloudflare.com/turnstile';\n");
  write(root, `${ui}/lead-consent-text.ts`, 'export const T = 1;\n');
  write(root, `${ui}/index.ts`, "export * from './color';\nexport * from './LeadForm';\n");
  return root;
}

function treeHash(dir) {
  const h = createHash('sha256');
  for (const f of listFiles(dir).sort()) h.update(f).update(readFileSync(join(dir, f)));
  return h.digest('hex');
}

function run(opts = {}) {
  const repoDir = fixtureRepo();
  const outDir = join(mkdtempSync(join(tmpdir(), 'exit-out-')), 'site');
  const before = treeHash(repoDir);
  const report = prepareExitSite({
    repoDir,
    outDir,
    slug: 'acme_air',
    businessName: 'Acme Air',
    paid: true,
    phone: { published: TWILIO, owner: OWNER },
    secrets: [SECRET],
    ...opts,
  });
  return { repoDir, outDir, report, before, read: (rel) => readFileSync(join(outDir, rel), 'utf8'), has: (rel) => existsSync(join(outDir, rel)) };
}

test('paid copy: no server code, no form, no private package, no analytics, no secrets', () => {
  const { repoDir, outDir, report, before, read, has } = run();
  try {
    assert.deepEqual(report.leaks, [], `leaks: ${JSON.stringify(report.leaks)}`);
    assert.equal(treeHash(repoDir), before, 'the client checkout must not be modified');

    // Server code and private files.
    for (const gone of ['src/app/api', 'src/middleware.ts', '.env.local', 'package-lock.json', '.studio', '.git', 'public/google592bd3dd36f20226.html']) {
      assert.ok(!has(gone), `${gone} must not be in the copy`);
    }
    // The form.
    const form = read('src/lib/LeadForm.tsx');
    assert.ok(!form.includes('@jdd/ui'), 'the LeadForm shim must not re-export @jdd/ui');
    assert.ok(!form.includes('fetch') && !form.includes('/api/'), 'the stand-in must not post anywhere');
    assert.match(form, /mailto:/);
    assert.match(form, /export function LeadForm/);
    assert.match(form, /export type LeadMode/);
    // Vendored UI: kept modules in, form/consent/Turnstile out, imports rewritten.
    assert.deepEqual(report.vendor.vendored, ['color', 'palette']);
    assert.ok(has('src/vendor/jdd-ui/palette.ts') && has('src/vendor/jdd-ui/index.ts'));
    for (const f of ['LeadForm.tsx', 'turnstile.ts', 'lead-consent-text.ts']) assert.ok(!has(`src/vendor/jdd-ui/${f}`), `${f} must not be vendored`);
    assert.equal(read('src/lib/color.ts'), "export * from '@/vendor/jdd-ui/color';\n");
    assert.match(read('src/lib/palette.ts'), /from "@\/vendor\/jdd-ui\/palette"/);
    // Analytics.
    const layout = read('src/app/layout.tsx');
    assert.ok(!/Analytics|SpeedInsights|@vercel/.test(layout), layout);
    assert.match(layout, /\{children\}/);
    // Project files.
    const pkg = JSON.parse(read('package.json'));
    assert.equal(pkg.name, 'acme-air-website');
    assert.deepEqual(Object.keys(pkg.dependencies).sort(), ['next', 'react']);
    assert.deepEqual(pkg.scripts, { dev: 'next dev', build: 'next build' });
    assert.match(read('next.config.js'), /output: 'export'/);
    assert.ok(!read('next.config.js').includes('@jdd/ui'));
    assert.deepEqual(JSON.parse(read('vercel.json')), { redirects: [{ source: '/old', destination: '/new', permanent: true }] });
    assert.deepEqual(report.droppedNextConfig, ['redirects']);
    // The owner's number, in every format it was written.
    const site = read('src/data/site.ts');
    assert.ok(!site.includes('407') , 'no trace of the Twilio number may remain');
    assert.match(site, /"phone": "\(321\) 555-0199"/);
    assert.match(site, /"phoneHref": "tel:\+13215550199"/);
    assert.match(site, /Call 321-555-0199 today/);
    assert.match(read('src/data/seo-pages.ts'), /\+13215550199/);
    // Content and images ship.
    assert.match(site, /Cool homes in Orlando/);
    assert.ok(has('public/img/abc123-640.webp') && has('public/images/photo.jpg') && has('public/favicon.ico'));
    assert.match(read('README.md'), /finished copy of the site is already in the `out` folder/);
  } finally {
    rmSync(repoDir, { recursive: true, force: true });
    rmSync(dirname(outDir), { recursive: true, force: true });
  }
});

test('unpaid copy: copy blanked, structure and design kept, SEO emptied, images held when asked', () => {
  const { repoDir, outDir, report, read, has } = run({ paid: false, holdImages: true });
  try {
    assert.deepEqual(report.leaks, []);
    const site = read('src/data/site.ts');
    assert.ok(site.startsWith('export type SiteContent'), 'the types above CONTENT stay');
    for (const copy of ['Cool homes in Orlando', 'AC repair', 'Same-day repair', 'Acme Air', 'hello@acme-air.test', 'facebook.com', '/img/abc123', 'Great']) {
      assert.ok(!site.includes(copy), `"${copy}" must not ship while content is withheld`);
    }
    const content = JSON.parse(site.slice(site.indexOf(MARKER) + MARKER.length).replace(/;\s*$/, ''));
    assert.equal(content.brand.palette.accent, '#c2410c', 'design is not content');
    assert.equal(content.brand.typography.headingWeight, 700);
    assert.equal(content.services.items.length, 2, 'array lengths stay so the layout renders');
    assert.equal(content.services.items[0].slug, 'ac-repair');
    assert.equal(content.services.items[0].icon, 'wrench');
    assert.equal(content.nav[0].href, '/services', 'internal links stay');
    assert.equal(content.nav[1].href, '', 'external links go');
    assert.equal(content.testimonials.items[0].stars, 0, 'a rating is content too');
    assert.equal(content._meta.is_placeholder, true);
    assert.equal(read('src/data/seo-pages.ts'), readFileSync(join(DEFAULT_TEMPLATE_DIR, 'src/data/seo-pages.ts'), 'utf8'));
    assert.ok(!has('public/img') && !has('public/images'), 'images are held with the content');
    assert.ok(has('public/favicon.ico'));
    assert.equal(report.heldImages, 2);
    const readme = read('README.md');
    assert.match(readme, /placeholders/);
    assert.ok(!/already in the `out` folder/.test(readme));
  } finally {
    rmSync(repoDir, { recursive: true, force: true });
    rmSync(dirname(outDir), { recursive: true, force: true });
  }
});

test('unpaid copy keeps the images by default (Terms §9.1 ships them; §9.7 holds only the content file)', () => {
  const { repoDir, outDir, read, has } = run({ paid: false });
  try {
    assert.ok(has('public/img/abc123-640.webp'));
    assert.match(read('src/data/site.ts'), /"\/img\/abc123"/);
  } finally {
    rmSync(repoDir, { recursive: true, force: true });
    rmSync(dirname(outDir), { recursive: true, force: true });
  }
});

test('leak scan: code that reaches our systems is caught; comments are not; secrets are caught anywhere', () => {
  const dir = mkdtempSync(join(tmpdir(), 'exit-scan-'));
  try {
    write(dir, 'src/a.tsx', "// posts to /api/contact and Retell\nexport const go = () => fetch('/api/contact');\n");
    write(dir, 'src/b.ts', `/* old key ${SECRET} */\nexport const x = 1;\n`);
    write(dir, 'src/c.ts', "export const env = process.env.RETELL_API_KEY;\nexport const n = process.env.NODE_ENV;\n");
    write(dir, 'src/d.ts', "export const u = 'https://example.com//path';\n");
    write(dir, 'out/index.html', '<script src="https://challenges.cloudflare.com/turnstile/v0/api.js"></script>');
    const findings = scanForLeaks(dir, { secrets: [SECRET] });
    const rules = findings.map((f) => `${f.file}:${f.line}:${f.rule}`).sort();
    assert.deepEqual(rules, [
      'out/index.html:1:turnstile-host',
      'src/a.tsx:2:api-route',
      'src/b.ts:1:secret',
      'src/c.ts:1:env-read',
      'src/c.ts:1:retell',
    ]);
    assert.ok(!JSON.stringify(findings).includes(SECRET), 'a finding never echoes the secret');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('codeLines strips line, block and JSX comments but not URLs', () => {
  const lines = codeLines("a // b\n/* c\nd */ e\n{/* f */}g\nh('http://x')");
  assert.deepEqual(lines, ['a ', '', ' e', '{}g', "h('http://x')"]);
});

test('vendoring refuses a second way to post a lead', () => {
  const repoDir = fixtureRepo();
  try {
    write(repoDir, 'src/components/Sneaky.tsx', "import { LeadForm } from '@jdd/ui/LeadForm';\n");
    assert.throws(() => vendorJddUi(repoDir, join(repoDir, 'node_modules/@jdd/ui/src')), /Sneaky\.tsx imports @jdd\/ui\/LeadForm/);
  } finally {
    rmSync(repoDir, { recursive: true, force: true });
  }
});

test('a dependency only JDD can install is refused', () => {
  const repoDir = fixtureRepo();
  const outDir = join(mkdtempSync(join(tmpdir(), 'exit-out-')), 'site');
  try {
    const pkg = JSON.parse(readFileSync(join(repoDir, 'package.json'), 'utf8'));
    pkg.dependencies['@jdd/other'] = 'github:JuneauDigitalDesigns/other';
    writeFileSync(join(repoDir, 'package.json'), JSON.stringify(pkg));
    assert.throws(
      () => prepareExitSite({ repoDir, outDir, slug: 'a', businessName: 'A', paid: true }),
      /@jdd\/other installs from "github:/,
    );
  } finally {
    rmSync(repoDir, { recursive: true, force: true });
    rmSync(dirname(outDir), { recursive: true, force: true });
  }
});

test('refuses to write into a folder that already has files', () => {
  const repoDir = fixtureRepo();
  const outDir = mkdtempSync(join(tmpdir(), 'exit-out-'));
  try {
    writeFileSync(join(outDir, 'x'), 'x');
    assert.throws(() => prepareExitSite({ repoDir, outDir, slug: 'a', businessName: 'A', paid: true }), /not empty/);
  } finally {
    rmSync(repoDir, { recursive: true, force: true });
    rmSync(outDir, { recursive: true, force: true });
  }
});

test('placeholderContent keeps every key and type', () => {
  const out = placeholderContent(CONTENT);
  const shape = (v) => (Array.isArray(v) ? v.map(shape) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)])) : typeof v);
  const expected = shape(CONTENT);
  assert.deepEqual(shape(out), expected);
});

test('secrets for the scan: the owner phone and public values are not secrets; the Twilio number is', async () => {
  const { exitSecretsFromEnv } = await import('../lib/exit/site-export.js');
  const got = exitSecretsFromEnv({
    RETELL_API_KEY: SECRET,
    TWILIO_NUMBER: TWILIO,
    CLIENT_FORWARD_PHONE: OWNER,
    PORTAL_ACCOUNT_EMAIL: 'owner@acme-air.test',
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: '0x4AAAAAAAAAAAAAAA',
    LEAD_CALLBACK: 'on',
  });
  assert.deepEqual(got.sort(), [TWILIO, SECRET].sort());
});
