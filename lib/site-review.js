/**
 * lib/site-review.js — the customer review funnel every client site publishes at /review.
 *
 * Pro and above (2026-12-03) — a website-only client (the `website` plan, or the legacy
 * starter + declined shape) gets neither the page nor its /api/review-feedback route, the same
 * `webOnly` gate the voice routes use. Everyone else gets it: the client shares the link, and a
 * QR code, with their customers, and the page sends happy ones to Google and shows unhappy
 * ones the same Google link with a private feedback form that lands in the client's portal Reviews tab. The flow was
 * approved by Xander on 2026-11-30 (memory review-funnel-feature); the Pro+ gate on 2026-12-03.
 * This module is the ONE writer of the page into a client repo, exactly as lib/site-privacy.js
 * writes /privacy:
 *
 *   - onboard.js runs it in step 3b of every provisioning run, guarded on !webOnly;
 *   - the console export runs it on every export, after the home page is wired, guarded the
 *     same way (privacyFlagsForExport's `receptionist` flag, since receptionist === !webOnly).
 *
 * Both write every run for a client that gets it, the way the fonts and the privacy page do:
 * that is how a repo made before the page existed gets it, and how a later change to the funnel
 * reaches every site.
 *
 * The page itself still takes NO per-client content flags — its wording is the same for every
 * tier that gets it, and everything it needs at render time (the logo, the business name, the
 * Google review URL) it reads from the repo's own src/data/site.ts and its env. So
 * writeSiteReview takes no flags object; the page.tsx the generator writes is a constant,
 * byte-identical in every repo that has it. The *whether* is decided by the caller, not by this
 * module.
 *
 * The page is deliberately plain and unbranded (ReviewFunnel.tsx carries its own scoped, neutral
 * styles); the one client mark is the small logo/name top-left that links home.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmdirSync, rmSync, writeFileSync, copyFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export const REVIEW_DIR = 'src/app/review';
/** Copied verbatim from the template: the self-contained client funnel component. */
export const REVIEW_COPIED = [`${REVIEW_DIR}/ReviewFunnel.tsx`];
/** Generated per repo (a constant: it reads the client's facts from CONTENT and env at render). */
export const REVIEW_PAGE = `${REVIEW_DIR}/page.tsx`;

/**
 * The repo's src/app/review/page.tsx. Deterministic and the same for every repo: a server component
 * that reads the logo, the business name and the Google review URL from the repo's own data and env,
 * then hands them to the client funnel.
 *
 * The Google review URL (the 4–5★ target) is sourced, cleanest first:
 *   1. GOOGLE_REVIEW_URL in the env (the operator can set the proper "write a review" deep link
 *      via /manage → Environment, which syncs it to Vercel), else
 *   2. the business's own review link already in site.ts — extensions.reviewBadge.url, else its
 *      Google Business Profile — via the shared profileReviewsLink helper.
 * Neither → '' → the 4–5★ path shows a plain thank-you, never a broken redirect.
 */
export function reviewPageSource() {
  return [
    `// Written by jdd-ops lib/site-review.js on every export and every onboard.js run, so don't edit`,
    `// it here: the next run rewrites it. The funnel itself is ./ReviewFunnel.tsx (approved by Xander`,
    `// on 2026-11-30). Every tier publishes this page; it reads everything it needs from the repo's`,
    `// own data and env, so it is the same in every repo.`,
    `import type { Metadata } from 'next';`,
    `import { CONTENT } from '@/data/site';`,
    `import { businessName, monogramUrl } from '@/lib/brandChrome';`,
    `import { imageAt } from '@/lib/localImage';`,
    `import { profileReviewsLink } from '@/lib/reviewLinks';`,
    `import ReviewFunnel from './ReviewFunnel';`,
    ``,
    `// A review funnel is a utility page shared by link and QR, not a page to rank: never indexed.`,
    `export const metadata: Metadata = {`,
    '  title: `Leave a review | ${CONTENT.brand.name}`,',
    `  robots: { index: false, follow: false },`,
    `};`,
    ``,
    `// The 4–5★ target: an operator-set GOOGLE_REVIEW_URL wins (the proper "write a review" link,`,
    `// synced to Vercel via /manage → Environment); else the business's own review link from site.ts`,
    `// (extensions.reviewBadge / the Google profile). Neither → '' → a plain thank-you, no redirect.`,
    `const resolvedReviewUrl =`,
    `  process.env.GOOGLE_REVIEW_URL?.trim() ||`,
    `  profileReviewsLink((CONTENT as { extensions?: unknown }).extensions) ||`,
    `  '';`,
    `// The value reaches window.location.href and an <a href> in the funnel, so only an http(s) link`,
    `// may through — a stray javascript:/data: scheme (pasted into GOOGLE_REVIEW_URL or sitting in`,
    `// site.ts) is dropped to '' and the 4–5★ path shows the plain thank-you instead of navigating.`,
    `const googleReviewUrl = /^https?:/i.test(resolvedReviewUrl) ? resolvedReviewUrl : '';`,
    ``,
    `const monogram = monogramUrl(CONTENT);`,
    ``,
    `export default function Page() {`,
    `  return (`,
    `    <ReviewFunnel`,
    `      businessName={businessName(CONTENT)}`,
    `      logoSrc={monogram ? imageAt(monogram, 640) : ''}`,
    `      googleReviewUrl={googleReviewUrl}`,
    `    />`,
    `  );`,
    `}`,
    ``,
  ].join('\n');
}

/**
 * Write the funnel component and the page into a repo. Returns the repo-relative paths it wrote
 * (or, with `write: false`, would write).
 */
export function writeSiteReview(repoDir, templateDir, { write = true } = {}) {
  const written = [...REVIEW_COPIED, REVIEW_PAGE];
  if (!write) return { written };
  for (const rel of REVIEW_COPIED) {
    const to = resolve(repoDir, rel);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(resolve(templateDir, rel), to);
  }
  const page = resolve(repoDir, REVIEW_PAGE);
  mkdirSync(dirname(page), { recursive: true });
  writeFileSync(page, reviewPageSource(), 'utf8');
  return { written };
}

/** The feedback route the funnel posts to: written by onboard.js's API_ROUTES / the export's writeOnboardRoutes. */
export const REVIEW_ROUTE = 'src/app/api/review-feedback/route.ts';

/**
 * Take the funnel out of a web-only repo. Skipping the write is not enough: a repo exported before
 * the Pro+ gate still holds the page and the route, and every later deploy kept /review live
 * (_e2e_test_website, 2026-12-04). Removes only the files the writers own, then their folders if
 * that leaves them empty. Returns the repo-relative paths it removed.
 */
export function removeSiteReview(repoDir) {
  const removed = [];
  for (const rel of [...REVIEW_COPIED, REVIEW_PAGE, REVIEW_ROUTE]) {
    const p = resolve(repoDir, rel);
    if (existsSync(p)) {
      rmSync(p);
      removed.push(rel);
    }
  }
  for (const dir of [REVIEW_DIR, dirname(REVIEW_ROUTE)]) {
    const p = resolve(repoDir, dir);
    if (existsSync(p) && readdirSync(p).length === 0) rmdirSync(p);
  }
  return { removed };
}
