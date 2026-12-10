'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailLanesServiceHeader — the header of one per-service page (/services/<slug>) in the Car
// detailing Lanes look (Xander approved the canvas "Car detailing Lanes template mockup" on
// 2026-11-28): the words on the white at left, the service's own photo at right running to the page's
// right edge at the header's full height, nothing printed on it; on a phone the photo follows.
//
// What it says is DetailServiceHeader's, approved word for word (2026-11-10/11): the breadcrumb that
// matches client-seo's BreadcrumbList, the tag as the eyebrow, "{service} in {city}" as the page's
// only H1 (the city in the accent), the generated intro, "Starting at" with the client's price and
// "Ask for a quote" to the closing form already filled with the service (only with a price), the
// phone, and the jump links "Pricing" and "Questions" (each only when its block is drawn below).
// No form here: a service page's only form is the closing band. An unknown slug renders nothing.
// Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';
import { primaryCity, serviceBySlug, servicePhoto, serviceQuestions } from '@/lib/serviceLinks';
import { SERVICE_UPGRADE_WORDS, goToQuoteForm, servicePrice } from '@/lib/servicePage';
import { priceFactors } from '@/lib/townLinks';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'detail-lanes-service-header',
  category: 'pageHeader',
  label: 'Car Detailing Lanes / Service page header',
  consumes: ['services.items', 'brand.address', 'brand.phone', 'brand.phoneHref', 'extensions.serviceArea', 'work.projects', 'extensions.customerQuestions'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/servicePage', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word, 2026-11-10 (DetailServiceHeader's). */
export const SERVICE_HEADER_WORDS = { home: 'Home', services: 'Services', in: 'in', pricing: 'Pricing', questions: 'Questions' } as const;

export default function DetailLanesServiceHeader({ content = CONTENT, serviceSlug }: { content?: SiteContent; serviceSlug?: string }) {
  const s = serviceBySlug(content, serviceSlug);
  if (!s) return null;
  const { brand } = content;
  const W = SERVICE_HEADER_WORDS;
  const U = SERVICE_UPGRADE_WORDS;
  const city = primaryCity(content);
  const photo = servicePhoto(content, s);
  const intro = typeof (s.item.page as { intro?: unknown } | undefined)?.intro === 'string' ? ((s.item.page as { intro: string }).intro.trim()) : '';
  const price = servicePrice(s);
  const hasQuestions = serviceQuestions(content, s).length > 0;
  // "Pricing" (approved 2026-11-10) only when "What affects the price" (id="pricing") is drawn below.
  const hasPricing = priceFactors(s).length > 0;
  const jump = 'font-semibold text-[color:var(--accent-text)] underline decoration-2 underline-offset-4 transition-opacity hover:opacity-80';

  return (
    <section id="top" className={`border-b border-rule bg-bg text-ink ${photo ? 'lg:grid lg:min-h-[600px] lg:grid-cols-2' : ''}`}>
      <div
        className={`flex flex-col justify-center px-5 py-12 sm:px-8 sm:py-16 ${
          photo ? 'lg:py-[88px] lg:pl-[max(48px,calc((100vw-1248px)/2+48px))] lg:pr-16' : 'mx-auto max-w-[1248px] lg:px-12 lg:py-[104px]'
        }`}
      >
        <nav aria-label="Breadcrumb" className="mb-5">
          <ol className="flex flex-wrap items-center gap-2 text-[14px] font-medium text-inkSoft">
            <li><a href="/" className="transition-colors hover:text-ink">{W.home}</a></li>
            <li className="opacity-55" aria-hidden="true">›</li>
            <li><a href="/services" className="transition-colors hover:text-ink">{W.services}</a></li>
            <li className="opacity-55" aria-hidden="true">›</li>
            <li aria-current="page" className="text-ink"><E p={`services.items.${s.index}.t`}>{s.t}</E></li>
          </ol>
        </nav>

        {s.tag && (
          <p className="mb-4 text-[13px] font-semibold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
            <E p={`services.items.${s.index}.tag`}>{s.tag}</E>
          </p>
        )}
        <h1 className="text-balance font-heading text-[38px] font-bold leading-[1.05] tracking-[-0.03em] text-ink sm:text-[clamp(46px,4.6vw,66px)]"><Fit>
          <E p={`services.items.${s.index}.t`}>{s.t}</E>
          {city && (
            <>
              {' '}{W.in} <span className="text-[color:var(--accent-text)]">{city}</span>
            </>
          )}
        </Fit></h1>

        {intro && (
          <p className="mt-5 max-w-[50ch] text-[18px] leading-[1.6] text-inkSoft sm:text-[19px]">
            <E p={`services.items.${s.index}.page.intro`}>{intro}</E>
          </p>
        )}

        {/* Upfront pricing (Xander 2026-11-11): the client's price, in view from the start. No price:
            no line, and nothing about price anywhere on the page. */}
        {price && (
          <p className="mt-7 flex items-baseline gap-3.5">
            <span className="text-[13px] font-semibold uppercase tracking-[0.12em] text-inkSoft">{U.startingAt}</span>
            <b className="font-heading text-[34px] font-bold leading-none tracking-[-0.03em] text-ink">
              <E p={`services.items.${s.index}.priceFrom`}>{price}</E>
            </b>
          </p>
        )}

        <div className="mt-7 flex flex-wrap gap-3">
          {price && (
            <a
              href="#cta"
              onClick={goToQuoteForm}
              className="inline-flex min-h-[56px] w-full items-center justify-center rounded-[4px] bg-accent px-6 text-[17px] font-semibold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-110 sm:w-auto"
            >
              {U.askForQuote}
            </a>
          )}
          {brand.phoneHref && (
            <a
              href={brand.phoneHref}
              className={`inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-[4px] px-6 text-[17px] font-semibold transition-[transform,filter,border-color,color] hover:-translate-y-0.5 sm:w-auto ${
                price ? 'border-2 border-ink text-ink hover:border-accent hover:text-[color:var(--accent-text)]' : 'bg-accent text-accentFg hover:brightness-110'
              }`}
            >
              <Phone size={19} weight="fill" aria-hidden="true" />
              <E p="brand.phone">{brand.phone}</E>
            </a>
          )}
        </div>

        {(hasPricing || hasQuestions) && (
          <ul aria-label="On this page" className="mt-7 flex flex-wrap gap-x-6 gap-y-2 text-[15px]">
            {hasPricing && <li><a href="#pricing" className={jump}>{W.pricing}</a></li>}
            {hasQuestions && <li><a href="#questions" className={jump}>{W.questions}</a></li>}
          </ul>
        )}
      </div>
      {photo && (
        <div className="relative isolate h-[280px] overflow-hidden bg-bgSoft sm:h-[360px] lg:h-auto">
          <CoverImage url={photo.url} alt={photo.alt} sizes="(min-width: 1024px) 50vw, 100vw" priority />
        </div>
      )}
    </section>
  );
}
