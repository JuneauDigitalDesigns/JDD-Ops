import type { MetadataRoute } from 'next';
import { CONTENT } from '@/data/site';
import { PAGE_SEO } from '@/data/seo-pages';
import * as SEO_DATA from '@/data/seo-pages';

/** A trade mockup holding a lead's site build lists no pages (written at export, read by name). */
const NOINDEX = (SEO_DATA as Record<string, unknown>).NOINDEX === true;

// Next 14 file convention: serves /sitemap.xml.
//
// Every page the site has (SEO plan D9, 2026-11-10): home, the core pages, the optional page, and
// each service that earned its own page. A service without one has no URL and is not listed. The
// list comes from src/data/seo-pages.ts, which the console writes on every export from the page
// composition, so the sitemap can never name a page that doesn't exist. It used to list home only.
//
// The console's export rewrites THIS file on every export too (lib/export.ts writePageSeo), since
// app/ files are not refreshed for existing repos any other way.
//
// Every site also has /privacy (src/app/privacy, written by jdd-ops lib/site-privacy.js on every
// export and onboard run, 2026-11-16). It is not part of the page composition, so it is added here,
// on the same origin as home.
export default function sitemap(): MetadataRoute.Sitemap {
  if (NOINDEX) return [];
  const lastModified = new Date(CONTENT._meta?.generated_at || Date.now());
  const urls = Object.values(PAGE_SEO).map((p) => p.canonical).filter((u) => /^https?:\/\//i.test(u));
  if (urls.length) {
    return [
      ...urls.map((url) => ({ url, lastModified, changeFrequency: 'monthly' as const, priority: url === urls[0] ? 1 : 0.8 })),
      ...privacyEntry(urls[0], urls, lastModified),
    ];
  }
  // Before an export has written seo-pages.ts: home only, as before.
  const canonical = CONTENT.seo.canonical?.trim();
  if (!canonical) return [];
  try {
    const home = new URL(canonical).toString();
    return [{ url: home, lastModified, changeFrequency: 'monthly', priority: 1 }, ...privacyEntry(home, [home], lastModified)];
  } catch {
    return []; // malformed canonical: emit nothing rather than an invalid sitemap
  }
}

function privacyEntry(home: string, listed: string[], lastModified: Date): MetadataRoute.Sitemap {
  try {
    const url = new URL('/privacy', home).toString();
    return listed.includes(url) ? [] : [{ url, lastModified, changeFrequency: 'yearly', priority: 0.3 }];
  } catch {
    return [];
  }
}
