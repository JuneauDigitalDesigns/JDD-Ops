// Every client site publishes a privacy policy at /privacy (Terms of Service 7.2; text approved
// word for word by Xander, 2026-11-16). lib/site-privacy.js is the one writer: onboard.js runs it
// on every provisioning run and the console export on every export, so a repo made before the
// page existed gets it from whichever runs next.
//
// What it must never do is describe a site wrongly. The policy has sections that only a site with
// an AI receptionist, or one that places AI callbacks, may show; a web-only site that claims to
// record calls, or a Growth site that hides its callbacks, is a false privacy policy. So the
// facts come from what the client was actually provisioned with, and an unknown errs toward
// disclosure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  PRIVACY_COPIED,
  PRIVACY_PAGE,
  privacyFlags,
  privacyFlagsFromEnvFile,
  chromeFromHomePage,
  privacyPageSource,
  writeSitePrivacy,
} from '../lib/site-privacy.js';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const TEMPLATE = resolve(ROOT, 'template');

test('flags from the client env: the voice keys mean a receptionist, LEAD_CALLBACK=on a callback', () => {
  // buildClientEnvLines writes the voice keys (empty until provisioned) only when !webOnly.
  assert.deepEqual(privacyFlags({ env: { LEAD_CALLBACK: 'on', RETELL_AGENT_ID: 'agent_x', TWILIO_NUMBER: '+14075550100' } }),
    { receptionist: true, callback: true, known: true });
  assert.deepEqual(privacyFlags({ env: { LEAD_CALLBACK: 'off', RETELL_AGENT_ID: '', TWILIO_NUMBER: '' } }),
    { receptionist: true, callback: false, known: true });
  assert.deepEqual(privacyFlags({ env: { LEAD_DELIVERY_MODE: 'portal', LEAD_CALLBACK: 'off' } }),
    { receptionist: false, callback: false, known: true });
});

test('flags from the plan: the same rules onboard.js provisions with', () => {
  assert.deepEqual(privacyFlags({ plan: 'starter', webOnly: true }), { receptionist: false, callback: false, known: true });
  assert.deepEqual(privacyFlags({ plan: 'starter', webOnly: false }), { receptionist: true, callback: false, known: true });
  assert.deepEqual(privacyFlags({ plan: 'growth', webOnly: false }), { receptionist: true, callback: true, known: true });
  assert.deepEqual(privacyFlags({ plan: 'enterprise', webOnly: false }), { receptionist: true, callback: true, known: true });
});

test('unknown facts err toward disclosure, and say so', () => {
  assert.deepEqual(privacyFlags({}), { receptionist: true, callback: true, known: false });
  assert.deepEqual(privacyFlags({ env: {} }), { receptionist: true, callback: true, known: false });
});

test("the export reads the client's .env.local", () => {
  const dir = mkdtempSync(join(tmpdir(), 'privacy-env-'));
  try {
    const env = join(dir, '.env.local');
    assert.equal(privacyFlagsFromEnvFile(env).known, false, 'no env file is unknown');
    writeFileSync(env, '# comment\nLEAD_DELIVERY_MODE=portal\nLEAD_CALLBACK=off\nRETELL_AGENT_ID=\nTWILIO_NUMBER=\n', 'utf8');
    assert.deepEqual(privacyFlagsFromEnvFile(env), { receptionist: true, callback: false, known: true });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

const HOME = `import { CONTENT } from '@/data/site';
import PageJsonLd from '@/lib/PageJsonLd';
import HvacNav from '@/components/catalog/nav/HvacNav';
import HvacHero from '@/components/catalog/hero/HvacHero';
import HvacFooter from '@/components/catalog/footer/HvacFooter';

export { generateMetadata } from '@/components/catalog/seo/SeoLocalBusiness';

export default function Page() {
  return (
    <main className="font-sans text-ink">
      <PageJsonLd route={""} />
      {/* @studio:body:start */}
      <HvacNav currentPath="/" />
      <HvacHero />
      <div className="rhythm-tight">
        <HvacFooter />
      </div>
      {/* @studio:body:end */}
    </main>
  );
}
`;

test("the privacy page takes the home page's own nav and footer, marked as the privacy page", () => {
  assert.deepEqual(chromeFromHomePage(HOME), {
    nav: { name: 'HvacNav', element: '<HvacNav currentPath="/privacy" />' },
    footer: { name: 'HvacFooter', element: '<HvacFooter />' },
  });
  const generic = HOME.replaceAll('HvacNav', 'NavMinimal').replaceAll('HvacFooter', 'FooterColumns')
    .replace('<NavMinimal currentPath="/" />', '<NavMinimal skin="inverted" />')
    .replace('<FooterColumns />', '<FooterColumns skin="inverted" />');
  assert.deepEqual(chromeFromHomePage(generic), {
    nav: { name: 'NavMinimal', element: '<NavMinimal skin="inverted" />' },
    footer: { name: 'FooterColumns', element: '<FooterColumns skin="inverted" />' },
  });
  assert.deepEqual(chromeFromHomePage(''), { nav: null, footer: null });
});

test('the page source renders the policy between the chrome, with the facts baked in', () => {
  const src = privacyPageSource({ ...chromeFromHomePage(HOME), receptionist: true, callback: false });
  assert.match(src, /import HvacNav from '@\/components\/catalog\/nav\/HvacNav';/);
  assert.match(src, /import HvacFooter from '@\/components\/catalog\/footer\/HvacFooter';/);
  assert.match(src, /import PrivacyPolicy from '\.\/PrivacyPolicy';/);
  assert.match(src, /<PrivacyPolicy content=\{CONTENT\} receptionist=\{true\} callback=\{false\} \/>/);
  assert.ok(src.indexOf('<HvacNav') < src.indexOf('<PrivacyPolicy') && src.indexOf('<PrivacyPolicy') < src.indexOf('<HvacFooter'));
  assert.match(src, /title: `Privacy Policy \| \$\{CONTENT\.brand\.name\}`/);

  const bare = privacyPageSource({ nav: null, footer: null, receptionist: false, callback: false });
  assert.doesNotMatch(bare, /components\/catalog/);
  assert.match(bare, /receptionist=\{false\} callback=\{false\}/);
});

test("the template's own privacy page is the generator's output, so the template builds and lists it", () => {
  // The template has no chrome of its own and no client facts: full disclosure until a run rewrites it.
  const expected = privacyPageSource({ nav: null, footer: null, receptionist: true, callback: true });
  assert.equal(readFileSync(resolve(TEMPLATE, PRIVACY_PAGE), 'utf8').replace(/\r\n/g, '\n'), expected);
});

test('writeSitePrivacy copies the policy text and component and writes the page, every run', () => {
  const repo = mkdtempSync(join(tmpdir(), 'privacy-repo-'));
  try {
    mkdirSync(join(repo, 'src', 'app'), { recursive: true });
    writeFileSync(join(repo, 'src', 'app', 'page.tsx'), HOME, 'utf8');
    const flags = { receptionist: true, callback: true, known: true };
    const { written } = writeSitePrivacy(repo, TEMPLATE, flags);
    assert.deepEqual(written.sort(), [...PRIVACY_COPIED, PRIVACY_PAGE].sort());
    for (const rel of PRIVACY_COPIED) {
      assert.equal(readFileSync(join(repo, rel), 'utf8'), readFileSync(join(TEMPLATE, rel), 'utf8'), `${rel} is the template's copy`);
    }
    assert.match(readFileSync(join(repo, PRIVACY_PAGE), 'utf8'), /<HvacNav currentPath="\/privacy" \/>/);

    // A stale copy (an older policy text) is replaced, not kept.
    writeFileSync(join(repo, PRIVACY_COPIED[0]), '// old text\n', 'utf8');
    writeSitePrivacy(repo, TEMPLATE, { receptionist: false, callback: false, known: true });
    assert.equal(readFileSync(join(repo, PRIVACY_COPIED[0]), 'utf8'), readFileSync(join(TEMPLATE, PRIVACY_COPIED[0]), 'utf8'));
    assert.match(readFileSync(join(repo, PRIVACY_PAGE), 'utf8'), /receptionist=\{false\} callback=\{false\}/);

    // Preview mode writes nothing.
    rmSync(join(repo, 'src', 'app', 'privacy'), { recursive: true, force: true });
    assert.deepEqual(writeSitePrivacy(repo, TEMPLATE, flags, { write: false }).written.sort(), [...PRIVACY_COPIED, PRIVACY_PAGE].sort());
    assert.ok(!existsSync(join(repo, PRIVACY_PAGE)));
  } finally {
    rmSync(repo, { recursive: true, force: true });
  }
});

test('onboard.js writes the privacy page into every repo before it builds it, from the plan', () => {
  // onboard.js is a script, not a module, so this reads the source (as template-fonts.test does).
  const src = readFileSync(resolve(ROOT, 'onboard.js'), 'utf8');
  const loop = src.slice(src.indexOf('installClientSchema(repoDir, site);'), src.indexOf('buildClientRepo(repoDir);'));
  assert.ok(loop.includes('writePrivacyPage(repoDir'), 'onboard.js never writes the privacy page in the per-site loop');
  assert.match(src, /privacyFlags\(\{\s*plan: intake\.plan,\s*webOnly\s*\}\)/, 'the flags must come from the intake plan and web-only rule');
});
