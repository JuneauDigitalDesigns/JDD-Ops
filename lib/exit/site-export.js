/**
 * lib/exit/site-export.js — turn a client repo into the static, UI-only Next.js project a
 * departing client takes with them (Terms of Service v6.0 §9.1; exit design note §3).
 *
 * Input is a checkout of the client repo AT ITS LAST PRODUCTION DEPLOYMENT with `npm ci` run
 * (so `node_modules/@jdd/ui/src` is exactly the version the live site was built with). Output is a
 * separate folder; the input is never modified. Nothing here touches the network: the caller
 * clones and installs, then `npm install && npm run build` in the output proves the result stands
 * on its own (scripts/exit-site-check.mjs, and the exit run itself).
 *
 * What the client gets, and why each step exists:
 *
 *   - NO server code. `src/app/api/**` (onboard.js's /api/contact and /api/voice), the bot-blocking
 *     middleware, every `.env*`, the console's `.studio/` ledger and the Google verification file
 *     (its presence keeps JDD a verified Search Console owner, so it must not travel) are dropped.
 *     `output: 'export'` makes Next refuse anything server-side that slipped through, so a passing
 *     build is the proof, not this list.
 *   - NO lead form. Every catalog form goes through the one shim `src/lib/LeadForm.tsx`; it is
 *     replaced by a component with the same props that renders the phone number as a `tel:` link
 *     and the email as a `mailto:` link. One file converts every placement, present and future.
 *   - NO private package. `@jdd/ui` installs from a private GitHub repo the client cannot reach. It
 *     ships TypeScript source, so its modules are copied into `src/vendor/jdd-ui/` (minus the
 *     form, its consent text and Turnstile) and every `@jdd/ui/*` import is rewritten to them. A
 *     plain `npm install` then needs only the public registry. The lockfile goes for the same
 *     reason: it pins `@jdd/ui` to a GitHub URL.
 *   - NO analytics. `@vercel/analytics` / `@vercel/speed-insights` report to JDD's Vercel team.
 *   - The OWNER'S phone number. `brand.phone` is the JDD Twilio number (applyTwilioNumberToSite),
 *     which is released 30 days after the end date unless ported. The copy publishes the owner's
 *     real line (`CLIENT_FORWARD_PHONE`), the reverse of that swap, everywhere the number appears.
 *   - Content only when paid up (Terms §9.7, Xander 2026-11-16). Otherwise `src/data/site.ts` keeps
 *     its types and structure with every piece of copy blanked and `src/data/seo-pages.ts` becomes
 *     the template's empty file. Images still ship (§9.1). The components still build.
 *
 * Everything throws on a surprise rather than shipping a half-converted project: a client must
 * never receive a copy that still posts to our routes, and an operator must never be told it
 * doesn't when it does. `scanForLeaks` is the last line of that.
 */

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { formatPhoneDisplay, toE164 } from '@jdd/schema';
import { extractContentObject } from '../provisioned-fields.js';
import { CONTACT_BLOCK, exitReadme } from './exit-copy.js';

const HERE = dirname(fileURLToPath(import.meta.url));
/** jdd-ops/template — the source of the empty seo-pages.ts. */
export const DEFAULT_TEMPLATE_DIR = resolve(HERE, '..', '..', 'template');

const CONTENT_MARKER = 'export const CONTENT: SiteContent = ';

/* ── 1. Copy ──────────────────────────────────────────────────────────────── */

/** Never copied, anywhere in the tree. */
const SKIP_NAMES = new Set(['.git', 'node_modules', '.next', 'out', '.studio', '.vercel', '.turbo']);
/** Never copied at the repo root. Rebuilt or replaced below. */
const SKIP_ROOT = new Set(['package-lock.json', 'README.md', 'tsconfig.tsbuildinfo', 'next-env.d.ts']);

/** Files that must never leave, wherever they sit. */
export function isExcludedFile(relPath) {
  const p = relPath.split(sep).join('/');
  const base = p.split('/').pop();
  if (base.startsWith('.env')) return true;
  if (base.endsWith('.log')) return true;
  // The Search Console verification token (google<hex>.html). JDD's ownership ends when it is gone.
  if (/^public\/google[0-9a-f]+\.html$/i.test(p)) return true;
  return false;
}

function copyTree(srcDir, outDir) {
  const copied = [];
  const walk = (rel) => {
    const from = join(srcDir, rel);
    for (const entry of readdirSync(from, { withFileTypes: true })) {
      if (SKIP_NAMES.has(entry.name)) continue;
      const childRel = rel ? join(rel, entry.name) : entry.name;
      if (!rel && SKIP_ROOT.has(entry.name)) continue;
      if (entry.isSymbolicLink()) continue; // never follow a link out of the checkout
      if (entry.isDirectory()) {
        walk(childRel);
      } else if (entry.isFile()) {
        if (isExcludedFile(childRel)) continue;
        const to = join(outDir, childRel);
        mkdirSync(dirname(to), { recursive: true });
        copyFileSync(join(from, entry.name), to);
        copied.push(childRel.split(sep).join('/'));
      }
    }
  };
  walk('');
  return copied;
}

/** Every file under `dir`, as forward-slash paths relative to it. */
export function listFiles(dir) {
  const out = [];
  const walk = (rel) => {
    for (const entry of readdirSync(join(dir, rel), { withFileTypes: true })) {
      const childRel = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) walk(childRel);
      else if (entry.isFile()) out.push(childRel);
    }
  };
  if (existsSync(dir)) walk('');
  return out;
}

const SOURCE_EXT = /\.(ts|tsx|js|jsx|mjs|cjs|css)$/;

/* ── 2. Server code ───────────────────────────────────────────────────────── */

/** Directories and files that are server-side by definition. */
const SERVER_PATHS = ['src/app/api', 'src/pages/api', 'src/middleware.ts', 'src/middleware.js', 'middleware.ts', 'middleware.js'];

export function removeServerCode(dir) {
  const removed = [];
  for (const rel of SERVER_PATHS) {
    const p = join(dir, rel);
    if (existsSync(p)) {
      rmSync(p, { recursive: true, force: true });
      removed.push(rel);
    }
  }
  return removed;
}

/* ── 3. The lead form ─────────────────────────────────────────────────────── */

export const LEAD_FORM_SHIM = 'src/lib/LeadForm.tsx';

/**
 * The static stand-in for `<LeadForm>`. Same props, so no call site changes; it ignores the ones
 * that only meant something to a form. Reads the number and address from CONTENT, so a client
 * who edits site.ts later sees the block follow.
 */
export function staticLeadFormSource({ callLabel = CONTACT_BLOCK.callLabel, emailLabel = CONTACT_BLOCK.emailLabel } = {}) {
  return `// Exit copy: the contact form that posted to our systems is replaced by your phone number and
// email address. Same props as the form it replaces, so every page that used it is unchanged.
import type { ReactNode } from 'react';
import { CONTENT } from '@/data/site';

export type LeadMode = 'phone' | 'email';
export type LeadConsentMode = 'notice' | 'checkbox';

export function LeadForm({
  surface = 'light',
  layout = 'stack',
  className = '',
}: {
  mode?: LeadMode;
  submitLabel?: ReactNode;
  withMessage?: boolean;
  initialMessage?: string;
  consentMode?: LeadConsentMode;
  surface?: 'light' | 'dark';
  layout?: 'row' | 'stack';
  className?: string;
}) {
  const brand = CONTENT.brand;
  const phone = (brand.phone ?? '').trim();
  const phoneHref = (brand.phoneHref ?? '').trim() || (phone ? \`tel:\${phone.replace(/[^+\\d]/g, '')}\` : '');
  const email = (brand.email ?? '').trim();
  if (!phone && !email) return null;

  const dir = layout === 'row' ? 'flex flex-col gap-3 sm:flex-row' : 'flex flex-col gap-3';
  const primary =
    'inline-flex items-center justify-center rounded-md px-5 py-3 font-semibold bg-accent text-accentFg';
  const secondary =
    surface === 'dark'
      ? 'inline-flex items-center justify-center rounded-md px-5 py-3 font-semibold border border-onInk/40 text-onInk'
      : 'inline-flex items-center justify-center rounded-md px-5 py-3 font-semibold border border-rule text-ink';

  return (
    <div className={\`\${dir} \${className}\`.trim()}>
      {phone ? (
        <a href={phoneHref} className={primary}>
          ${jsxText(callLabel)} {phone}
        </a>
      ) : null}
      {email ? (
        <a href={\`mailto:\${email}\`} className={phone ? secondary : primary}>
          ${jsxText(emailLabel)} {email}
        </a>
      ) : null}
    </div>
  );
}
`;
}

/** A label as JSX text. Labels are plain words; anything JSX would read as code is refused. */
function jsxText(label) {
  if (/[{}<>]/.test(label)) throw new Error(`Contact label "${label}" contains a character JSX would read as code.`);
  return label;
}

export function replaceLeadForm(dir) {
  const p = join(dir, LEAD_FORM_SHIM);
  if (!existsSync(p)) return false;
  writeFileSync(p, staticLeadFormSource(), 'utf8');
  return true;
}

/* ── 4. Vendor @jdd/ui ────────────────────────────────────────────────────── */

/** @jdd/ui modules that exist only to post a lead to us. Never vendored. */
export const UI_EXCLUDED = new Set(['LeadForm.tsx', 'turnstile.ts', 'lead-consent-text.ts', 'index.ts']);
const UI_EXCLUDED_IDS = new Set(['LeadForm', 'turnstile', 'lead-consent-text']);
export const VENDOR_DIR = 'src/vendor/jdd-ui';

const UI_SPECIFIER = /(['"])@jdd\/ui(?:\/([\w.-]+))?\1/g;

/**
 * Copy @jdd/ui's source into the project and point every import at the copy.
 *
 * Throws when anything other than the LeadForm shim imports the form, its consent text or
 * Turnstile: that would be a second way to post a lead, and the copy must have none.
 */
export function vendorJddUi(dir, uiSrcDir) {
  if (!uiSrcDir || !existsSync(uiSrcDir)) {
    throw new Error(`@jdd/ui source not found at ${uiSrcDir} — run npm ci in the client checkout first.`);
  }
  const target = join(dir, VENDOR_DIR);
  mkdirSync(target, { recursive: true });
  const vendored = [];
  for (const name of readdirSync(uiSrcDir)) {
    if (UI_EXCLUDED.has(name) || !/\.(ts|tsx)$/.test(name)) continue;
    const src = readFileSync(join(uiSrcDir, name), 'utf8');
    for (const m of src.matchAll(/from\s+['"]\.\/([\w.-]+)['"]/g)) {
      if (UI_EXCLUDED_IDS.has(m[1])) throw new Error(`@jdd/ui/${name} imports ./${m[1]}, which the exit copy must not carry.`);
    }
    writeFileSync(join(target, name), src, 'utf8');
    vendored.push(name.replace(/\.(ts|tsx)$/, ''));
  }
  // A bare `@jdd/ui` import gets an index of what was kept.
  writeFileSync(
    join(target, 'index.ts'),
    vendored.sort().map((m) => `export * from './${m}';`).join('\n') + '\n',
    'utf8',
  );

  const rewritten = [];
  for (const rel of listFiles(join(dir, 'src'))) {
    if (!SOURCE_EXT.test(rel)) continue;
    const p = join(dir, 'src', rel);
    const src = readFileSync(p, 'utf8');
    if (!src.includes('@jdd/ui')) continue;
    let touched = false;
    const next = src.replace(UI_SPECIFIER, (whole, q, mod) => {
      if (mod && UI_EXCLUDED_IDS.has(mod)) {
        const relPath = `src/${rel}`;
        if (relPath === LEAD_FORM_SHIM) return whole; // replaced wholesale by replaceLeadForm
        throw new Error(`${relPath} imports @jdd/ui/${mod}; only ${LEAD_FORM_SHIM} may, and it is replaced.`);
      }
      if (mod && !vendored.includes(mod)) throw new Error(`src/${rel} imports @jdd/ui/${mod}, which this @jdd/ui version doesn't have.`);
      touched = true;
      return `${q}@/vendor/jdd-ui${mod ? `/${mod}` : ''}${q}`;
    });
    if (touched) {
      writeFileSync(p, next, 'utf8');
      rewritten.push(`src/${rel}`);
    }
  }
  return { vendored: vendored.sort(), rewritten };
}

/* ── 5. Analytics ─────────────────────────────────────────────────────────── */

const ANALYTICS = [
  { pkg: '@vercel/analytics', component: 'Analytics' },
  { pkg: '@vercel/speed-insights', component: 'SpeedInsights' },
];

/** Drop the import lines and the JSX element, anywhere under src/. */
export function removeAnalytics(dir) {
  const changed = [];
  for (const rel of listFiles(join(dir, 'src'))) {
    if (!/\.(tsx|ts|jsx|js)$/.test(rel)) continue;
    const p = join(dir, 'src', rel);
    let src = readFileSync(p, 'utf8');
    if (!ANALYTICS.some((a) => src.includes(a.pkg))) continue;
    for (const { pkg, component } of ANALYTICS) {
      const importRe = new RegExp(`^\\s*import\\s+\\{\\s*${component}\\s*\\}\\s+from\\s+['"]${pkg.replace('/', '\\/')}(?:\\/[\\w-]+)?['"];?\\s*\\n`, 'm');
      src = src.replace(importRe, '');
      src = src.replace(new RegExp(`^\\s*<${component}(\\s[^>]*)?\\s*/>\\s*\\n`, 'm'), '');
    }
    if (ANALYTICS.some((a) => src.includes(a.pkg))) {
      throw new Error(`src/${rel} still references Vercel analytics after removal; convert it by hand and add the case here.`);
    }
    writeFileSync(p, src, 'utf8');
    changed.push(`src/${rel}`);
  }
  return changed;
}

/* ── 6. Project files ─────────────────────────────────────────────────────── */

const DROPPED_DEPS = ['@jdd/ui', '@jdd/schema', '@vercel/analytics', '@vercel/speed-insights'];

export function rewritePackageJson(dir, { slug }) {
  const p = join(dir, 'package.json');
  const pkg = JSON.parse(readFileSync(p, 'utf8'));
  const dropped = [];
  for (const field of ['dependencies', 'devDependencies']) {
    for (const dep of DROPPED_DEPS) {
      if (pkg[field]?.[dep]) {
        delete pkg[field][dep];
        dropped.push(dep);
      }
    }
    for (const [name, spec] of Object.entries(pkg[field] ?? {})) {
      if (/^(github:|git\+|git:|https?:|file:)/.test(String(spec))) {
        throw new Error(`package.json ${field}.${name} installs from "${spec}", which a client can't reach.`);
      }
    }
  }
  const name = String(slug || 'website').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'website';
  const out = {
    name: `${name}-website`,
    version: '1.0.0',
    private: true,
    scripts: { dev: 'next dev', build: 'next build' },
    dependencies: pkg.dependencies ?? {},
    devDependencies: pkg.devDependencies ?? {},
  };
  writeFileSync(p, JSON.stringify(out, null, 2) + '\n', 'utf8');
  return dropped;
}

export const STATIC_NEXT_CONFIG = `/** @type {import('next').NextConfig} */
// A static export: \`npm run build\` writes the finished site to ./out, which any static host serves.
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  reactStrictMode: true,
};

module.exports = nextConfig;
`;

/** Replace next.config with the static one. Reports server-only settings it couldn't carry. */
export function writeStaticNextConfig(dir) {
  const dropped = [];
  for (const name of ['next.config.js', 'next.config.mjs', 'next.config.ts']) {
    const p = join(dir, name);
    if (!existsSync(p)) continue;
    const src = readFileSync(p, 'utf8');
    for (const key of ['redirects', 'rewrites', 'headers']) if (new RegExp(`\\b${key}\\s*[:(]`).test(src)) dropped.push(key);
    rmSync(p);
  }
  writeFileSync(join(dir, 'next.config.js'), STATIC_NEXT_CONFIG, 'utf8');
  return dropped;
}

/** Keep only the redirects from vercel.json (the console writes the site's 308s there). */
export function trimVercelJson(dir) {
  const p = join(dir, 'vercel.json');
  if (!existsSync(p)) return 0;
  const json = JSON.parse(readFileSync(p, 'utf8'));
  const redirects = Array.isArray(json.redirects) ? json.redirects : [];
  if (redirects.length === 0) {
    rmSync(p);
    return 0;
  }
  writeFileSync(p, JSON.stringify({ redirects }, null, 2) + '\n', 'utf8');
  return redirects.length;
}

/* ── 7. Phone number ──────────────────────────────────────────────────────── */

/** Every way a US number is written in site copy, keyed by format, for one E.164 number. */
export function phoneForms(e164) {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164 ?? '');
  if (!m) return null;
  const [, a, b, c] = m;
  return {
    e164,
    paren: `(${a}) ${b}-${c}`,
    dashed: `${a}-${b}-${c}`,
    dotted: `${a}.${b}.${c}`,
    spaced: `${a} ${b} ${c}`,
    plusSpaced: `+1 ${a} ${b} ${c}`,
    oneDashed: `1-${a}-${b}-${c}`,
    bare: `${a}${b}${c}`,
    display: formatPhoneDisplay(e164),
  };
}

/**
 * Replace the published (Twilio) number with the owner's line in every source file, in the same
 * format it was written in. Returns the number of replacements; 0 with a published number is a
 * reason to look, not an error (a site may print the number nowhere but brand.phone).
 */
export function swapPublishedPhone(dir, { published, owner }) {
  const fromE164 = toE164(published ?? '');
  const toE = toE164(owner ?? '');
  if (!fromE164 || !toE || fromE164 === toE) return 0;
  const from = phoneForms(fromE164);
  const to = phoneForms(toE);
  if (!from || !to) throw new Error(`Can't rewrite non-US numbers (${fromE164} → ${toE}); swap them by hand.`);
  const pairs = Object.keys(from)
    .map((k) => [from[k], to[k]])
    .filter(([a]) => a)
    .sort((x, y) => y[0].length - x[0].length);
  let count = 0;
  for (const rel of listFiles(join(dir, 'src'))) {
    if (!SOURCE_EXT.test(rel)) continue;
    const p = join(dir, 'src', rel);
    let src = readFileSync(p, 'utf8');
    let changed = false;
    for (const [a, b] of pairs) {
      if (!src.includes(a)) continue;
      const parts = src.split(a);
      count += parts.length - 1;
      src = parts.join(b);
      changed = true;
    }
    if (changed) writeFileSync(p, src, 'utf8');
  }
  return count;
}

/* ── 8. Content withheld ──────────────────────────────────────────────────── */

/** Design, not copy: kept whole. */
const KEEP_SUBTREES = new Set(['brand.palette', 'brand.typography', '_meta']);
/** Identifiers the components key on (icons, slugs, enums). Kept so pages still resolve. */
const KEEP_KEYS = new Set(['k', 'icon', 'slug', 'service', 'source', 'id', 'key', 'variant', 'skin', 'mode', 'layout', 'style', 'kind', 'type', 'rhythm']);
const IMAGE_PATH = /^\/(img|images)\//;

/**
 * The client's own CONTENT with every piece of copy blanked: same keys, same array lengths, same
 * types, so it satisfies the repo's own `SiteContent` and every page still renders, empty.
 * Numbers become 0: a rating, a review count or a year founded is the client's content too (the
 * first unpaid build still showed "4.9 from 340+ verified reviews"). Design numbers (font weights,
 * line heights) sit in KEEP_SUBTREES and stay. Booleans and nulls stay. Internal links stay;
 * external ones go. Image paths stay unless the images are held.
 */
export function placeholderContent(content, { holdImages = false } = {}) {
  const blank = (value, path, key) => {
    if (KEEP_SUBTREES.has(path)) return value;
    if (typeof value === 'number') return 0;
    if (typeof value === 'string') {
      if (KEEP_KEYS.has(key)) return value;
      if (key === 'href' && /^[/#]/.test(value) && !IMAGE_PATH.test(value)) return value;
      if (!holdImages && IMAGE_PATH.test(value)) return value;
      return '';
    }
    if (Array.isArray(value)) return value.map((v, i) => blank(v, `${path}[]`, key));
    if (value && typeof value === 'object') {
      const out = {};
      for (const [k, v] of Object.entries(value)) out[k] = blank(v, path ? `${path}.${k}` : k, k);
      return out;
    }
    return value;
  };
  const out = blank(content, '', '');
  out._meta = { ...(out._meta ?? {}), is_placeholder: true };
  return out;
}

/**
 * Swap the content files for placeholders. Throws if site.ts can't be read as content, because
 * shipping it as-is would hand over the content the client hasn't paid for.
 */
export function withholdContent(dir, { templateDir = DEFAULT_TEMPLATE_DIR, holdImages = false } = {}) {
  const siteFile = join(dir, 'src/data/site.ts');
  const src = readFileSync(siteFile, 'utf8');
  const content = extractContentObject(src);
  const idx = src.indexOf(CONTENT_MARKER);
  if (!content || idx === -1) throw new Error('src/data/site.ts could not be read as content; refusing to ship it while content is withheld.');
  const placeholder = placeholderContent(content, { holdImages });
  writeFileSync(siteFile, `${src.slice(0, idx)}${CONTENT_MARKER}${JSON.stringify(placeholder, null, 2)};\n`, 'utf8');

  const seoTemplate = join(templateDir, 'src/data/seo-pages.ts');
  const seoFile = join(dir, 'src/data/seo-pages.ts');
  if (existsSync(seoFile)) {
    if (!existsSync(seoTemplate)) throw new Error(`No empty seo-pages.ts at ${seoTemplate}.`);
    copyFileSync(seoTemplate, seoFile);
  }

  const heldImages = [];
  if (holdImages) {
    for (const folder of ['public/img', 'public/images']) {
      const p = join(dir, folder);
      if (existsSync(p)) {
        heldImages.push(...listFiles(p).map((f) => `${folder}/${f}`));
        rmSync(p, { recursive: true, force: true });
      }
    }
  }
  return { heldImages };
}

/* ── 9. Leak scan ─────────────────────────────────────────────────────────── */

/**
 * What must not appear in the copy's CODE. Checked outside comments, because the catalog's
 * comments name the systems they used to talk to, and a comment connects to nothing.
 */
export const CODE_LEAKS = [
  { id: 'api-route', re: /['"`]\/api\// },
  { id: 'env-read', re: /process\.env\.(?!NODE_ENV\b)/ },
  { id: 'jdd-package', re: /['"]@jdd\// },
  { id: 'turnstile', re: /turnstile/i },
  { id: 'retell', re: /retell/i },
  { id: 'twilio', re: /twilio/i },
  { id: 'airtable', re: /airtable/i },
  { id: 'make', re: /hook\.[a-z0-9]+\.make\.com|make\.com\/api/i },
  { id: 'lead-ingest', re: /LEAD_INGEST|\/api\/ingest/ },
  { id: 'agency-api', re: /juneaudigitaldesigns\.com\/api/i },
  { id: 'clerk', re: /@clerk\/|clerk\.com/i },
];

/** What must not appear ANYWHERE, comments and built output included. */
export const HOST_LEAKS = [
  { id: 'agency-api', re: /juneaudigitaldesigns\.com\/api/i },
  { id: 'retell-host', re: /retellai\.com/i },
  { id: 'twilio-host', re: /api\.twilio\.com/i },
  { id: 'airtable-host', re: /api\.airtable\.com/i },
  { id: 'make-hook', re: /hook\.[a-z0-9]+\.make\.com/i },
  { id: 'turnstile-host', re: /challenges\.cloudflare\.com/i },
  { id: 'lead-ingest', re: /LEAD_INGEST|\/api\/ingest/ },
];

const TEXT_EXT = /\.(ts|tsx|js|jsx|mjs|cjs|json|css|html|txt|md|xml|webmanifest|svg)$/i;

/**
 * The .env.local values that must not appear in the copy, for scanForLeaks.
 *
 * Everything except values the site is meant to show or that are public anyway: the owner's
 * phone (the copy publishes it), the portal email (often the site's own contact address),
 * the public Turnstile key (it never leaves via the copy's code, but is not a secret), and
 * settings that are short words. TWILIO_NUMBER stays IN: after the phone swap, the published
 * number appearing anywhere means the swap missed it.
 */
const NOT_SECRET = /^(CLIENT_FORWARD_PHONE|BUSINESS_PHONE|PORTAL_ACCOUNT_EMAIL|NEXT_PUBLIC_.*|CLIENT_FORWARD_RING_SECONDS|LEAD_CALLBACK|LEAD_DELIVERY_MODE|RETELL_SIP_DOMAIN|VERCEL_PROJECT_NAME)$/;
export function exitSecretsFromEnv(env) {
  return Object.entries(env ?? {})
    .filter(([k, v]) => !NOT_SECRET.test(k) && typeof v === 'string' && v.length >= 8)
    .map(([, v]) => v);
}

/** Source lines with comments removed (line comments, block comments, JSX comments). */
export function codeLines(src) {
  const lines = src.split(/\r?\n/);
  const out = [];
  let inBlock = false;
  for (const raw of lines) {
    let line = raw;
    let code = '';
    let i = 0;
    while (i < line.length) {
      if (inBlock) {
        const end = line.indexOf('*/', i);
        if (end === -1) { i = line.length; break; }
        inBlock = false;
        i = end + 2;
        continue;
      }
      const start = line.indexOf('/*', i);
      const lineComment = findLineComment(line, i);
      if (lineComment !== -1 && (start === -1 || lineComment < start)) {
        code += line.slice(i, lineComment);
        i = line.length;
        break;
      }
      if (start === -1) { code += line.slice(i); break; }
      code += line.slice(i, start);
      inBlock = true;
      i = start + 2;
    }
    out.push(code);
  }
  return out;
}

/** Index of a `//` that starts a comment (not one inside `http://`), or -1. */
function findLineComment(line, from) {
  let idx = line.indexOf('//', from);
  while (idx !== -1) {
    if (idx === 0 || line[idx - 1] !== ':') return idx;
    idx = line.indexOf('//', idx + 2);
  }
  return -1;
}

/**
 * Scan a folder for anything that connects the copy to our systems, plus any secret value of this
 * client. `secrets` are matched verbatim everywhere and never echoed: a finding names the file and
 * the rule only.
 *
 * @returns {Array<{file: string, line: number, rule: string}>}
 */
export function scanForLeaks(dir, { secrets = [], built = false } = {}) {
  const findings = [];
  const realSecrets = secrets.filter((s) => typeof s === 'string' && s.length >= 8);
  for (const rel of listFiles(dir)) {
    if (!TEXT_EXT.test(rel)) continue;
    const src = readFileSync(join(dir, rel), 'utf8');
    const lines = src.split(/\r?\n/);
    lines.forEach((line, i) => {
      for (const s of realSecrets) if (line.includes(s)) findings.push({ file: rel, line: i + 1, rule: 'secret' });
      for (const { id, re } of HOST_LEAKS) if (re.test(line)) findings.push({ file: rel, line: i + 1, rule: id });
    });
    if (!built && /\.(ts|tsx|js|jsx|mjs|cjs)$/.test(rel)) {
      codeLines(src).forEach((line, i) => {
        for (const { id, re } of CODE_LEAKS) if (re.test(line)) findings.push({ file: rel, line: i + 1, rule: id });
      });
    }
    if (!built && rel === 'package.json') {
      if (/@jdd\/|github:|git\+/.test(src)) findings.push({ file: rel, line: 1, rule: 'private-dependency' });
    }
  }
  // One finding per file, line and rule.
  const seen = new Set();
  return findings.filter((f) => {
    const k = `${f.file}:${f.line}:${f.rule}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/* ── The whole conversion ─────────────────────────────────────────────────── */

/**
 * Build the exit copy of one site in `outDir` (which must not exist or be empty).
 *
 * @param {object} p
 * @param {string} p.repoDir      client checkout at its last production deployment, after npm ci
 * @param {string} p.outDir
 * @param {string} p.slug
 * @param {string} p.businessName
 * @param {boolean} p.paid        every fee paid: ship the content
 * @param {boolean} [p.holdImages] when content is withheld, hold the images too. Default false: Terms
 *   §9.1 ships "your pages, design, styles, fonts and images" and §9.7 holds back only the content file.
 * @param {{published?: string|null, owner?: string|null}} [p.phone]
 * @param {string[]} [p.secrets]  this client's env values, for the leak scan
 * @param {string} [p.uiSrcDir]   defaults to repoDir/node_modules/@jdd/ui/src
 * @param {string} [p.templateDir]
 */
export function prepareExitSite(p) {
  const { repoDir, outDir, slug, businessName, paid } = p;
  const holdImages = !paid && p.holdImages === true;
  if (!existsSync(join(repoDir, 'package.json'))) throw new Error(`${repoDir} is not a client checkout (no package.json).`);
  if (existsSync(outDir) && readdirSync(outDir).length > 0) throw new Error(`${outDir} is not empty.`);
  mkdirSync(outDir, { recursive: true });

  const uiSrcDir = p.uiSrcDir ?? join(repoDir, 'node_modules', '@jdd', 'ui', 'src');
  const report = { slug, paid, holdImages, warnings: [] };

  report.copied = copyTree(repoDir, outDir).length;
  report.removedServerCode = removeServerCode(outDir);
  report.leadFormReplaced = replaceLeadForm(outDir);
  if (!report.leadFormReplaced) report.warnings.push(`${LEAD_FORM_SHIM} not found; no form was converted.`);
  report.vendor = vendorJddUi(outDir, uiSrcDir);
  report.analyticsRemoved = removeAnalytics(outDir);
  report.droppedDependencies = rewritePackageJson(outDir, { slug });
  report.droppedNextConfig = writeStaticNextConfig(outDir);
  if (report.droppedNextConfig.length) report.warnings.push(`next.config ${report.droppedNextConfig.join(', ')} can't run in a static export and were dropped.`);
  report.redirects = trimVercelJson(outDir);
  report.phoneSwaps = swapPublishedPhone(outDir, p.phone ?? {});
  if (p.phone?.published && p.phone?.owner && report.phoneSwaps === 0 && paid) {
    report.warnings.push('The published number appears nowhere in the source; check brand.phone by hand.');
  }
  if (!paid) {
    const held = withholdContent(outDir, { templateDir: p.templateDir, holdImages });
    report.heldImages = held.heldImages.length;
  }
  writeFileSync(
    join(outDir, 'README.md'),
    exitReadme({ businessName, withContent: paid, withImages: !holdImages, hasRedirects: report.redirects > 0 }),
    'utf8',
  );

  report.leaks = scanForLeaks(outDir, { secrets: p.secrets ?? [] });
  return report;
}

