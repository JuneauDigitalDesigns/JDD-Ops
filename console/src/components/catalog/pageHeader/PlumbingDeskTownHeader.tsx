'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingDeskTownHeader — a town page's header in Plumbing Front desk (canvas approved
// 2026-11-28), in the service header's shape: the white panel on the left, overlapping the edge of
// a photo on the right (a job from this town when the client has one, else a work photo; nothing
// printed on it). In the panel the breadcrumb, "Plumbing in {Town}" (or "{Service} in {Town}" on a
// town + service page; "Areas we serve" on /areas), the town in the readable accent, the intro
// written for the page, and the phone. The words are the approved town-page words (lib/townLinks
// AREA_WORDS, T1 to T5). On a phone the photo is a strip above the panel.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';
import { AREA_WORDS, areaHref, townHeaderPhoto, townIntro, townPageFor, tradeFor } from '@/lib/townLinks';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'plumbing-desk-town-header',
  category: 'pageHeader',
  label: 'Plumbing / Front desk town page header',
  consumes: ['areaPages', 'areaCopy', 'extensions.serviceArea', 'work.projects', 'services.items', 'servicePages', 'brand.address', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/townLinks', '@/lib/serviceLinks', '@/lib/CoverImage', '@/lib/editable', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** What the business does, for "{Trade} in {Town}". The console's TRADE_LABELS (town-pages.test.mjs). */
export const TRADE = 'Plumbing';

export default function PlumbingDeskTownHeader({
  content = CONTENT, townSlug, serviceSlug,
}: { content?: SiteContent; townSlug?: string; serviceSlug?: string; data?: unknown }) {
  const W = AREA_WORDS;
  const page = townSlug ? townPageFor(content, townSlug, serviceSlug) : null;
  if (townSlug && !page) return null;
  const { brand } = content;
  const photo = page ? townHeaderPhoto(content, page.area, page.service) : null;
  const intro = page ? townIntro(content, page.area.slug, page.service?.slug) : null;
  const town = page?.area.town ?? '';
  const crumb = 'transition-colors hover:text-ink';
  const sep = <li className="opacity-55" aria-hidden="true">›</li>;

  return (
    <section id="top" className="relative isolate flex flex-col bg-bg lg:block">
      <div className="relative z-[2] mx-auto w-full max-w-[1344px] lg:px-12 lg:py-[72px]">
        <div className={`bg-bg px-5 pb-10 pt-8 sm:px-8 lg:mr-auto lg:max-w-[680px] lg:px-14 lg:pb-12 lg:pt-14 ${photo ? '-mt-[60px] lg:mt-0' : ''}`}>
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
          <h1 className="mt-5 text-balance font-heading text-[34px] font-extrabold leading-[1.04] tracking-[-0.03em] text-ink sm:text-[clamp(40px,4.2vw,60px)]"><Fit ch={16}>
            {!page && W.areasWeServe}
            {page && (
              <>
                {page.service ? <E p={`services.items.${page.service.index}.t`}>{page.service.t}</E> : tradeFor(content, TRADE)}
                {' '}{W.in} <span className="text-[color:var(--accent-text)]">{town}</span>
              </>
            )}
          </Fit></h1>
          {intro && (
            <p data-src="intro" className="mt-4 max-w-[52ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[19px]">
              <E p={intro.path}>{intro.text}</E>
            </p>
          )}
          {page && brand.phoneHref && (
            <a
              href={brand.phoneHref}
              className="mt-6 inline-flex items-center justify-center gap-2.5 rounded-[6px] bg-accent px-[26px] py-[15px] text-[17px] font-bold text-accentFg transition-[transform,filter] hover:-translate-y-px hover:brightness-105 active:scale-[0.98] max-sm:w-full"
            >
              <Phone size={19} weight="fill" aria-hidden="true" />
              <E p="brand.phone">{brand.phone}</E>
            </a>
          )}
        </div>
      </div>

      {photo && (
        <div className="relative order-first h-[260px] overflow-hidden bg-bgSoft sm:h-[380px] lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[66%]">
          <CoverImage url={photo.url} alt={photo.alt} sizes="(min-width: 1024px) 66vw, 100vw" priority position="object-[center_40%]" />
        </div>
      )}
    </section>
  );
}
