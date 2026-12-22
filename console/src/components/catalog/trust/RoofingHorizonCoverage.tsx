'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingHorizonCoverage — Roofing Horizon (canvas approved 2026-11-28). A second wide photo edge to
// edge with nothing on it (the third hero photo, else the About photo; none, no photo), then the
// coverage: Roofing's own heading and the phone on the left, the towns set large on the right, each
// a link to its town page when the site has one. Reads extensions.serviceArea; empty, nothing drawn.
// The words are RoofingTrust's, already approved.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { TravelDistance } from '@/lib/ClientFacts';
import { CoverImage } from '@/lib/CoverImage';
import { areaRefs, areaHref } from '@/lib/townLinks';

export const meta = {
  id: 'roofing-horizon-coverage',
  category: 'trust',
  label: 'Roofing / Horizon coverage',
  consumes: ['extensions.serviceRadiusMiles', 'extensions.serviceArea', 'areaPages', 'brand.phone', 'brand.phoneHref', 'images.hero.slides', 'images.about.feature', 'images.crew.photo'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/CoverImage', '@/lib/editable', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export const COVERAGE_WORDS = { eyebrow: 'Coverage', title: 'Where our crews work.', notListed: 'Outside the list? Call and ask.' } as const;

export default function RoofingHorizonCoverage({ content = CONTENT }: { content?: SiteContent }) {
  const towns = content.extensions.serviceArea ?? [];
  if (!towns.length) return null;
  const { brand } = content;
  const pages = areaRefs(content);
  const pageFor = (town: string) => pages.find((a) => a.town.trim().toLowerCase() === town.trim().toLowerCase());
  const slide = content.images?.hero?.slides?.[2];
  // 2026-12-20: with no About photo, the crew or truck photo takes its place (never stock).
  const feature = (content.images?.about?.feature || content.images?.crew?.photo || '').trim();
  const photo = slide?.url ? { url: slide.url, alt: slide.alt || brand.name } : feature ? { url: feature, alt: brand.name } : null;

  return (
    <section className="bg-bg">
      {photo && (
        <div className="relative isolate h-[240px] overflow-hidden bg-bgSoft sm:h-[360px] lg:h-[480px]">
          <CoverImage url={photo.url} alt={photo.alt} sizes="100vw" position="object-[center_35%]" />
        </div>
      )}
      <div className="mx-auto grid max-w-[1280px] gap-10 px-5 py-16 sm:px-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16 lg:px-12 lg:py-[120px]">
        <div>
          <p className="flex items-center gap-3 text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
            <span className="h-[2px] w-[22px] shrink-0 bg-accent" aria-hidden="true" />
            {COVERAGE_WORDS.eyebrow}
          </p>
          <h2 className="mt-4 font-heading text-[clamp(36px,4vw,56px)] font-extrabold leading-[0.98] tracking-[-0.015em] text-ink">
            {COVERAGE_WORDS.title}
          </h2>
          <TravelDistance content={content} className="mt-6" />
          <p className="mt-6 text-[17px] leading-[1.6] text-inkSoft sm:text-[18px]">{COVERAGE_WORDS.notListed}</p>
          {brand.phoneHref && (
            <a href={brand.phoneHref} className="mt-1 inline-block font-heading text-[30px] font-extrabold tracking-[-0.015em] text-[color:var(--accent-text)] lg:text-[34px]">
              <E p="brand.phone">{brand.phone}</E>
            </a>
          )}
        </div>
        <ul className="grid grid-cols-2 content-start gap-x-6 gap-y-5 sm:grid-cols-3 lg:gap-x-8 lg:gap-y-6 lg:pt-1.5">
          {towns.map((town, i) => {
            const page = pageFor(town);
            const cls = 'block font-heading text-[21px] font-bold leading-[1.2] text-ink lg:text-[26px]';
            return (
              <li key={town} className="min-w-0">
                {page ? (
                  <a href={areaHref(page.slug)} className={`${cls} transition-colors hover:text-[color:var(--accent-text)]`}>
                    <E p={`extensions.serviceArea.${i}`}>{town}</E>
                  </a>
                ) : (
                  <span className={cls}><E p={`extensions.serviceArea.${i}`}>{town}</E></span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
