'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnPlanBarTownHeader — the top of a town page (/areas/<town>), a town + service page
// (/areas/<town>/<service>) and the /areas index in Lawn Plan bar (canvas approved 2026-11-28, town
// page board). The town's photo edge to edge with nothing on it, then the title row on white: the
// breadcrumb, "Lawn Care in {Town}" (or "{Service} in {Town}"; the town in the readable accent) and
// the page's intro; beyond a thin line, the phone. No form here: the page's form is its closing band.
//
// The shared TownHeader draws its words over a dark photo, so Plan bar composes the same parts
// itself from lib/townLinks: the same page, photo, intro and words (AREA_WORDS), with the same
// `data-src` mark on the intro.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';
import { AREA_WORDS, areaHref, townHeaderPhoto, townIntro, townPageFor, tradeFor } from '@/lib/townLinks';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'lawn-planbar-town-header',
  category: 'pageHeader',
  label: 'Lawn / Plan bar town page header',
  consumes: ['areaPages', 'areaCopy', 'extensions.serviceArea', 'work.projects', 'services.items', 'servicePages', 'brand.address', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/townLinks', '@/lib/serviceLinks', '@/lib/CoverImage', '@/lib/editable', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** What the business does, for "{Trade} in {Town}". The console's TRADE_LABELS (town-pages.test.mjs). */
export const TRADE = 'Lawn Care';

export default function LawnPlanBarTownHeader({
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
  const phone = page && brand.phoneHref;

  return (
    <section id="top" className="bg-bg">
      {photo && (
        <div className="relative isolate h-[220px] overflow-hidden bg-bgSoft sm:h-[340px] lg:h-[400px]">
          <CoverImage url={photo.url} alt={photo.alt} sizes="100vw" priority position="object-[center_50%]" />
        </div>
      )}
      <div className={`mx-auto grid max-w-[1280px] px-5 sm:px-8 lg:px-12 ${phone ? 'lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]' : ''}`}>
        <div className="min-w-0 pb-8 pt-8 lg:py-14 lg:pr-12">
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
          <h1 className="mt-6 text-balance font-heading text-[44px] font-extrabold leading-[0.96] tracking-[-0.03em] text-ink sm:text-[clamp(54px,6.2vw,92px)] sm:leading-[0.95]"><Fit ch={16}>
            {!page && W.areasWeServe}
            {page && (
              <>
                {page.service ? <E p={`services.items.${page.service.index}.t`}>{page.service.t}</E> : tradeFor(content, TRADE)}
                {' '}{W.in} <span className="text-[color:var(--accent-text)]">{town}</span>
              </>
            )}
          </Fit></h1>
          {intro && (
            <p data-src="intro" className="mt-6 max-w-[52ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[19px]">
              <E p={intro.path}>{intro.text}</E>
            </p>
          )}
        </div>
        {phone && (
          <div className="flex min-w-0 flex-col justify-center pb-10 lg:border-l lg:border-rule lg:py-14 lg:pl-12">
            <a
              href={brand.phoneHref}
              className="inline-flex items-center justify-center gap-2.5 bg-accent px-6 py-4 font-heading text-[20px] font-extrabold tracking-[-0.01em] text-accentFg transition-[filter] hover:brightness-105 max-lg:self-start max-sm:self-stretch"
            >
              <Phone size={20} weight="fill" aria-hidden="true" />
              <E p="brand.phone">{brand.phone}</E>
            </a>
          </div>
        )}
      </div>
    </section>
  );
}
