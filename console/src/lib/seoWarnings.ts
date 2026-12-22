/**
 * The export's SEO warnings (Xander, 2026-12-22): "Nothing should be blocking any kind of export,
 * but we should warn heavily and allow everything to still export or deploy."
 *
 * The export route used to refuse on any hard scoreSite finding and on a town or service page not
 * approved in Search. Both now ship, and each serious problem is its own step line, so the run log
 * names every one; the smaller findings stay one summary line. Pure, so it is unit-tested
 * (test/seo-warnings.test.mjs).
 */
import type { SiteScore } from '@/lib/scorePage';

/** One step line per serious finding, after a header line, then one line for the smaller ones.
 *  `unapprovedRoutes` are the spoke routes unapprovedSpokeRoutes found, without a leading slash. */
export function seoWarnings(score: Pick<SiteScore, 'hard' | 'soft'>, unapprovedRoutes: string[] = []): string[] {
  const serious = [
    ...score.hard,
    ...unapprovedRoutes.map((r) => `/${r} was not approved in Search.`),
  ];
  const out: string[] = [];
  if (serious.length) {
    out.push(`SEO warning: ${serious.length} serious problem(s), shipped anyway. Fix them in the Studio and export again.`);
    for (const s of serious) out.push(`SEO warning: ${s}`);
  }
  if (score.soft.length) out.push(`SEO check: ${score.soft.length} smaller finding(s) to look at. First: ${score.soft[0]}`);
  return out;
}

