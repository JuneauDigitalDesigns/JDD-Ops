'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingHorizonTownHeader — the top of a town page (/areas/<town>), a town + service page
// (/areas/<town>/<service>) and the /areas index in Roofing Horizon (canvas approved 2026-11-28,
// Town page board). The words on white: the breadcrumb, "Roofing in {Town}" (or "{Service} in
// {Town}"; the town in the readable accent), the page's intro and the phone; then the town's photo
// edge to edge with nothing on it, then the lead form docked on its edge.
//
// The shared TownHeader draws its words over a dark photo (its breadcrumb hovers to the on-ink
// white), so Horizon composes the same parts itself from lib/townLinks: the same page, photo, intro
// and words (AREA_WORDS), in the same order, with the same `data-src` mark on the intro.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { formNote } from '@/lib/formNote';
import { starterFormHeading } from '@/lib/starterForm';
import { AREA_WORDS, areaHref, townHeaderPhoto, townIntro, townPageFor, tradeFor } from '@/lib/townLinks';

export const meta = {
  id: 'roofing-horizon-town-header',
  category: 'pageHeader',
  label: 'Roofing / Horizon town page header',
  consumes: ['areaPages', 'areaCopy', 'extensions.serviceArea', 'work.projects', 'services.items', 'servicePages', 'brand.address', 'brand.phone', 'brand.phoneHref', 'hero.formNote', 'hero.formLabel'],
  sharedDeps: ['@/lib/townLinks', '@/lib/serviceLinks', '@/lib/CoverImage', '@/lib/editable', '@phosphor-icons/react', '@/lib/LeadForm', '@/lib/formNote', '@/lib/starterForm'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** What the business does, for "{Trade} in {Town}". The console's TRADE_LABELS (town-pages.test.mjs). */
export const TRADE = 'Roofing';

export default function RoofingHorizonTownHeader({
  content = CONTENT, townSlug, serviceSlug,
}: { content?: SiteContent; townSlug?: string; serviceSlug?: string; data?: unknown }) {
  const W = AREA_WORDS;
  const page = townSlug ? townPageFor(content, townSlug, serviceSlug) : null;
  if (townSlug && !page) return null;
  const { brand } = content;
  const photo = page ? townHeaderPhoto(content, page.area, page.service) : null;
  const intro = page ? townIntro(content, page.area.slug, page.service?.slug) : null;
  const town = page?.area.town ?? '';
  const mode = leadModeFor(content._meta?.selectedPlan);
  const crumb = 'transition-colors hover:text-ink';
  const sep = <li className="opacity-55" aria-hidden="true">›</li>;

  return (
    <section id="top" className="bg-bg">
      <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-8 sm:px-8 lg:px-12 lg:pb-14 lg:pt-14">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-inkSoft">
            <li><a href="/" className={crumb}>{W.home}</a></li>
            {sep}
            {page ? <li><a href="/areas" className={crumb}>{W.areas}</a></li> : <li aria-current="page" className="text-ink">{W.areas}</li>}
            {page && sep}
            {page && !page.service && <li aria-current="page" className="text-ink">{town}</li>}
            {page?.service && (
              <>
                <li><a href={areaHref(page.area.slug)} className={crumb}>{town}</a></li>
                {sep}
                <li aria-current="page" className="text-ink"><E p={`services.items.${page.service.index}.t`}>{page.service.t}</E></li>
              </>
            )}
          </ol>
        </nav>

        <div className="mt-7 grid gap-8 lg:mt-9 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-16">
          <h1 className="max-w-[15ch] text-balance font-heading text-[46px] font-extrabold leading-[0.94] tracking-[-0.02em] text-ink sm:text-[clamp(56px,7.4vw,108px)] sm:leading-[0.92]">
            {!page && W.areasWeServe}
            {page && (
              <>
                {page.service ? <E p={`services.items.${page.service.index}.t`}>{page.service.t}</E> : tradeFor(content, TRADE)}
                {' '}{W.in} <span className="text-[color:var(--accent-text)]">{town}</span>
              </>
            )}
          </h1>
          {(intro || (page && brand.phoneHref)) && (
            <div className="min-w-0 lg:pb-1.5">
              {intro && (
                <p data-src="intro" className="max-w-[48ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[19px]">
                  <E p={intro.path}>{intro.text}</E>
                </p>
              )}
              {page && brand.phoneHref && (
                <a
                  href={brand.phoneHref}
                  className={`inline-flex items-center justify-center gap-2.5 rounded-[6px] bg-accent px-[26px] py-[15px] text-[17px] font-bold text-accentFg transition-[transform,filter] hover:-translate-y-px hover:brightness-105 active:scale-[0.98] max-sm:w-full ${intro ? 'mt-6' : ''}`}
                >
                  <Phone size={19} weight="fill" aria-hidden="true" />
                  <E p="brand.phone">{brand.phone}</E>
                </a>
              )}
            </div>
          )}
        </div>
      </div>

      {photo && (
        <div className="relative isolate h-[240px] overflow-hidden bg-bgSoft sm:h-[380px] lg:h-[540px]">
          <CoverImage url={photo.url} alt={photo.alt} sizes="100vw" priority position="object-[center_40%]" />
        </div>
      )}

      <div data-horizon-dock="" className="mx-auto max-w-[1280px] px-3 sm:px-8 lg:px-12">
        <div className={`shadow-brand-3 relative z-[2] rounded-[10px] bg-bg p-5 sm:p-7 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2.5fr)] lg:items-start lg:gap-10 lg:px-8 lg:py-7 ${photo ? '-mt-12 sm:-mt-20 lg:-mt-[104px]' : 'border border-rule'}`}>
          <div className="mb-5 lg:mb-0 lg:pt-1">
            <p className="font-heading text-[24px] font-extrabold leading-[1.05] tracking-[-0.01em] text-ink sm:text-[27px]">
              {mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : 'Storm damage?'}
            </p>
            <p className="mt-2 text-[15px] leading-[1.5] text-inkSoft">
              <E p="hero.formNote">{formNote(content)}</E>
            </p>
          </div>
          <LeadForm mode={mode} surface="light" layout="row" submitLabel="Book an inspection" />
        </div>
      </div>
    </section>
  );
}
