// Written by jdd-ops lib/site-review.js on every export and every onboard.js run, so don't edit
// it here: the next run rewrites it. The funnel itself is ./ReviewFunnel.tsx (approved by Xander
// on 2026-11-30). Every tier publishes this page; it reads everything it needs from the repo's
// own data and env, so it is the same in every repo.
import type { Metadata } from 'next';
import { CONTENT } from '@/data/site';
import { businessName, monogramUrl } from '@/lib/brandChrome';
import { imageAt } from '@/lib/localImage';
import { profileReviewsLink } from '@/lib/reviewLinks';
import ReviewFunnel from './ReviewFunnel';

// A review funnel is a utility page shared by link and QR, not a page to rank: never indexed.
export const metadata: Metadata = {
  title: `Leave a review | ${CONTENT.brand.name}`,
  robots: { index: false, follow: false },
};

// The 4–5★ target: an operator-set GOOGLE_REVIEW_URL wins (the proper "write a review" link,
// synced to Vercel via /manage → Environment); else the business's own review link from site.ts
// (extensions.reviewBadge / the Google profile). Neither → '' → a plain thank-you, no redirect.
const resolvedReviewUrl =
  process.env.GOOGLE_REVIEW_URL?.trim() ||
  profileReviewsLink((CONTENT as { extensions?: unknown }).extensions) ||
  '';
// The value reaches window.location.href and an <a href> in the funnel, so only an http(s) link
// may through — a stray javascript:/data: scheme (pasted into GOOGLE_REVIEW_URL or sitting in
// site.ts) is dropped to '' and the 4–5★ path shows the plain thank-you instead of navigating.
const googleReviewUrl = /^https?:/i.test(resolvedReviewUrl) ? resolvedReviewUrl : '';

const monogram = monogramUrl(CONTENT);

export default function Page() {
  return (
    <ReviewFunnel
      businessName={businessName(CONTENT)}
      logoSrc={monogram ? imageAt(monogram, 640) : ''}
      googleReviewUrl={googleReviewUrl}
    />
  );
}
