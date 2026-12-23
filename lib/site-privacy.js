/**
 * lib/site-privacy.js — the privacy policy page every client site publishes at /privacy.
 *
 * JDD publishes it on every client site (Terms of Service 7.2), so the client doesn't have to
 * supply one. The text was approved word for word by Xander on 2026-11-16 (updated 2026-12-23) and lives in
 * template/src/app/privacy/policy.ts; its renderer is PrivacyPolicy.tsx beside it. This module is
 * the ONE writer of those files into a client repo:
 *
 *   - onboard.js runs it in step 3b of every provisioning run, with the facts from the intake;
 *   - the console export runs it on every export, after wirePages, with the facts beside the repo.
 *
 * Both write all three files every time, the way writeSiteFonts writes the fonts. That is how a
 * repo made before the page existed gets it, and how a later approved change to the text reaches
 * every site: the next run of either. The files live in src/app/privacy/, not src/lib/, so they
 * are not part of the export's "Update shared libraries" confirmation: a policy update is not the
 * operator's to defer site by site.
 *
 * The page wraps the policy in the site's own nav and footer, read from the repo's home page
 * (wirePages writes every page's chrome the same way), so it matches the template it sits in.
 *
 * The facts decide which sections show. A policy that describes recorded calls on a web-only site,
 * or hides the AI callbacks a Growth site places, is a false policy, so they come from what the
 * client was provisioned with, and an unknown errs toward disclosure (and says so, `known: false`).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { planHasReceptionist } from '@jdd/schema';
import { assertKnownPlan, placesCallbacks } from './client-env.js';

export const PRIVACY_DIR = 'src/app/privacy';
/** Copied verbatim from the template: the approved text and its renderer. */
export const PRIVACY_COPIED = [`${PRIVACY_DIR}/policy.ts`, `${PRIVACY_DIR}/PrivacyPolicy.tsx`];
/** Generated per repo: the route, with the repo's own chrome and the client's facts. */
export const PRIVACY_PAGE = `${PRIVACY_DIR}/page.tsx`;

/** Written to the env only for a client with a receptionist (buildClientEnvLines' wantsVoice). */
const VOICE_KEYS = ['RETELL_AGENT_ID', 'TWILIO_NUMBER'];

/**
 * Which sections a site's policy shows.
 *
 * - `env`: the client's .env.local as an object. The voice keys exist (even empty, before the
 *   agent and number are provisioned) exactly when the client has a receptionist, and
 *   LEAD_CALLBACK=on exactly when its agent calls web-form leads back.
 * - `plan` + `webOnly`: what onboard.js provisions from, by the same rules
 *   (`planHasReceptionist`, `isWebOnly`, `placesCallbacks`).
 *
 * The env wins when it says anything, because it is what the site actually runs with (a plan
 * change through /manage rewrites it). Neither known: full disclosure, `known: false`.
 */
export function privacyFlags({ env, plan, webOnly } = {}) {
  if (env && Object.keys(env).some((k) => k === 'LEAD_CALLBACK' || VOICE_KEYS.includes(k))) {
    const receptionist = VOICE_KEYS.some((k) => k in env);
    return { receptionist, callback: receptionist && env.LEAD_CALLBACK === 'on', known: true };
  }
  if (typeof plan === 'string' && plan) {
    // An unknown plan throws rather than reading as "full disclosure": it means a caller handed
    // this a value nothing validated, and a policy built on a guess is worse than no page.
    assertKnownPlan(plan);
    // Both halves, as in buildClientEnvLines: the plan says whether it HAS a receptionist (the
    // website plan has none), `webOnly` covers the legacy starter + declined shape.
    const receptionist = planHasReceptionist(plan) && !webOnly;
    return { receptionist, callback: receptionist && placesCallbacks(plan), known: true };
  }
  return { receptionist: true, callback: true, known: false };
}

/** KEY=value lines; comments and blanks skipped. Values are never logged. */
function parseEnv(text) {
  const env = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^([A-Z][A-Z0-9_]*)=(.*)$/.exec(line.trim());
    if (m) env[m[1]] = m[2].replace(/^"(.*)"$/, '$1');
  }
  return env;
}

/**
 * The facts from a client's .env.local (clients/{slug}/.env.local). Takes the path, not the repo,
 * because the export writes to a staged copy of the repo that has no env beside it.
 */
export function privacyFlagsFromEnvFile(path) {
  if (!existsSync(path)) return privacyFlags({});
  return privacyFlags({ env: parseEnv(readFileSync(path, 'utf8')) });
}

/**
 * The nav and footer the home page renders, as `{ name, element }`, or null. The element keeps its
 * own props (a skin), and a nav's `currentPath` points at this page so no home link shows as current.
 */
export function chromeFromHomePage(src) {
  const pick = (category) => {
    const imp = new RegExp(`^import (\\w+) from '@/components/catalog/${category}/\\1';`, 'm').exec(src);
    if (!imp) return null;
    const name = imp[1];
    const el = new RegExp(`<${name}\\b[^>]*?/>`).exec(src);
    const element = (el ? el[0] : `<${name} />`).replace(/currentPath="[^"]*"/, 'currentPath="/privacy"');
    return { name, element };
  };
  return { nav: pick('nav'), footer: pick('footer') };
}

/** The repo's src/app/privacy/page.tsx. Deterministic: the same inputs give the same bytes. */
export function privacyPageSource({ nav, footer, receptionist, callback }) {
  const imports = [
    ...(nav ? [`import ${nav.name} from '@/components/catalog/nav/${nav.name}';`] : []),
    ...(footer ? [`import ${footer.name} from '@/components/catalog/footer/${footer.name}';`] : []),
  ];
  const body = [
    ...(nav ? [`      ${nav.element}`] : []),
    `      <PrivacyPolicy content={CONTENT} receptionist={${Boolean(receptionist)}} callback={${Boolean(callback)}} />`,
    ...(footer ? [`      ${footer.element}`] : []),
  ];
  return [
    `// Written by jdd-ops lib/site-privacy.js on every export and every onboard.js run, so don't`,
    `// edit it here: the next run rewrites it. The policy's words are ./policy.ts, approved word for`,
    `// word on 2026-11-16. Which sections show is decided by the two props below, from the facts the`,
    `// client was provisioned with.`,
    `import type { Metadata } from 'next';`,
    `import { CONTENT } from '@/data/site';`,
    `import * as SEO_DATA from '@/data/seo-pages';`,
    `import PrivacyPolicy from './PrivacyPolicy';`,
    ...imports,
    ``,
    `// A trade mockup holding a lead's site build (written at export, read by name).`,
    `const NOINDEX = (SEO_DATA as Record<string, unknown>).NOINDEX === true;`,
    `const home = CONTENT.seo.canonical?.trim();`,
    `let canonical: string | null = null;`,
    `try {`,
    `  canonical = home ? new URL('/privacy', home).toString() : null;`,
    `} catch {`,
    `  canonical = null;`,
    `}`,
    ``,
    `export const metadata: Metadata = {`,
    '  title: `Privacy Policy | ${CONTENT.brand.name}`,',
    `  alternates: { canonical },`,
    `  robots: NOINDEX ? { index: false, follow: false } : { index: true, follow: true },`,
    `};`,
    ``,
    `export default function Page() {`,
    `  return (`,
    `    <main className="font-sans text-ink">`,
    ...body,
    `    </main>`,
    `  );`,
    `}`,
    ``,
  ].join('\n');
}

/**
 * Write the policy text, its renderer and the page into a repo. Returns the repo-relative paths
 * it wrote (or, with `write: false`, would write).
 */
export function writeSitePrivacy(repoDir, templateDir, flags, { write = true } = {}) {
  const written = [...PRIVACY_COPIED, PRIVACY_PAGE];
  if (!write) return { written };
  for (const rel of PRIVACY_COPIED) {
    const to = resolve(repoDir, rel);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(resolve(templateDir, rel), to);
  }
  const home = resolve(repoDir, 'src', 'app', 'page.tsx');
  const chrome = chromeFromHomePage(existsSync(home) ? readFileSync(home, 'utf8') : '');
  writeFileSync(resolve(repoDir, PRIVACY_PAGE), privacyPageSource({ ...chrome, ...flags }), 'utf8');
  return { written };
}
