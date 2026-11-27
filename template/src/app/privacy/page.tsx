// Written by jdd-ops lib/site-privacy.js on every export and every onboard.js run, so don't
// edit it here: the next run rewrites it. The policy's words are ./policy.ts, approved word for
// word on 2026-11-16. Which sections show is decided by the two props below, from the facts the
// client was provisioned with.
import type { Metadata } from 'next';
import { CONTENT } from '@/data/site';
import * as SEO_DATA from '@/data/seo-pages';
import PrivacyPolicy from './PrivacyPolicy';

// A trade mockup holding a lead's site build (written at export, read by name).
const NOINDEX = (SEO_DATA as Record<string, unknown>).NOINDEX === true;
const home = CONTENT.seo.canonical?.trim();
let canonical: string | null = null;
try {
  canonical = home ? new URL('/privacy', home).toString() : null;
} catch {
  canonical = null;
}

export const metadata: Metadata = {
  title: `Privacy Policy | ${CONTENT.brand.name}`,
  alternates: { canonical },
  robots: NOINDEX ? { index: false, follow: false } : { index: true, follow: true },
};

export default function Page() {
  return (
    <main className="font-sans text-ink">
      <PrivacyPolicy content={CONTENT} receptionist={true} callback={true} />
    </main>
  );
}
