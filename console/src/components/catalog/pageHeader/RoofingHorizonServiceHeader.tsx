'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingHorizonServiceHeader — the top of one service page (/services/<slug>) in Roofing Horizon
// (canvas approved 2026-11-28, Service page board). The words on white: the breadcrumb, the
// service's tag, "{Service} in {City}" (the city in the readable accent) and the service's own
// intro; beside them the price the client gave ("Starting at"), the phone and "Ask for a quote",
// and the jump links (Pricing only when "What affects the price" is drawn, Questions only when
// there are questions). Then the service's own photo edge to edge with nothing on it. No price
// given: no price, and nothing about price on the page.
//
// No form here, unlike Horizon's other headers: a service page has the lead form at the bottom only
// (Xander, 2026-11-10; catalog-invariants holds it). Its one form is the closing section's, which
// opens with the service named, and "Ask for a quote" jumps there.
//
// The words are RoofingServiceHeader's, approved 2026-11-10 and 2026-11-11.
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
  id: 'roofing-horizon-service-header',
  category: 'pageHeader',
  label: 'Roofing / Horizon service page header',
  consumes: ['services.items', 'brand.address', 'brand.phone', 'brand.phoneHref', 'extensions.serviceArea', 'work.projects', 'extensions.customerQuestions'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/servicePage', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word, 2026-11-10 (RoofingServiceHeader). */
export const SERVICE_HEADER_WORDS = { home: 'Home', services: 'Services', in: 'in', pricing: 'Pricing', questions: 'Questions' } as const;

export default function RoofingHorizonServiceHeader({ content = CONTENT, serviceSlug }: { content?: SiteContent; serviceSlug?: string }) {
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
  const hasPricing = priceFactors(s).length > 0;
  const crumb = 'transition-colors hover:text-ink';
  const jump = 'border-b-2 border-accent pb-0.5 text-[16px] font-bold text-ink transition-colors hover:text-[color:var(--accent-text)]';

  return (
    <section id="top" className="bg-bg">
      <div className="mx-auto max-w-[1280px] px-5 pb-10 pt-8 sm:px-8 lg:px-12 lg:pb-14 lg:pt-14">
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-inkSoft">
            <li><a href="/" className={crumb}>{W.home}</a></li>
            <li className="opacity-55" aria-hidden="true">›</li>
            <li><a href="/services" className={crumb}>{W.services}</a></li>
            <li className="opacity-55" aria-hidden="true">›</li>
            <li aria-current="page" className="text-ink"><E p={`services.items.${s.index}.t`}>{s.t}</E></li>
          </ol>
        </nav>

        <div className="mt-7 grid gap-8 lg:mt-9 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-16">
          <div className="min-w-0">
            {s.tag && (
              <p className="mb-5 flex items-center gap-3 text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
                <span className="h-[2px] w-[22px] shrink-0 bg-accent" aria-hidden="true" />
                <E p={`services.items.${s.index}.tag`}>{s.tag}</E>
              </p>
            )}
            <h1 className="text-balance font-heading text-[44px] font-extrabold leading-[0.94] tracking-[-0.02em] text-ink sm:text-[clamp(52px,6.6vw,96px)] sm:leading-[0.92]"><Fit ch={15}>
              <E p={`services.items.${s.index}.t`}>{s.t}</E>
              {city && <>{' '}{W.in} <span className="text-[color:var(--accent-text)]">{city}</span></>}
            </Fit></h1>
            {intro && (
              <p className="mt-6 max-w-[54ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[19px]">
                <E p={`services.items.${s.index}.page.intro`}>{intro}</E>
              </p>
            )}
          </div>

          <div className="min-w-0 lg:pb-1.5">
            {price && (
              <>
                <span className="block text-[13px] font-bold uppercase tracking-[0.14em] text-inkSoft">{U.startingAt}</span>
                <b className="mt-1.5 block font-heading text-[44px] font-extrabold leading-none tracking-[-0.02em] text-ink lg:text-[52px]">
                  <E p={`services.items.${s.index}.priceFrom`}>{price}</E>
                </b>
              </>
            )}
            <div className={`flex flex-wrap gap-3 ${price ? 'mt-6' : ''}`}>
              <a
                href={brand.phoneHref}
                className="inline-flex items-center justify-center gap-2.5 rounded-[6px] bg-accent px-[26px] py-[15px] text-[17px] font-bold text-accentFg transition-[transform,filter] hover:-translate-y-px hover:brightness-105 active:scale-[0.98] max-sm:w-full"
              >
                <Phone size={19} weight="fill" aria-hidden="true" />
                <E p="brand.phone">{brand.phone}</E>
              </a>
              {price && (
                <a
                  href="#cta"
                  onClick={goToQuoteForm}
                  className="inline-flex items-center justify-center rounded-[6px] border-2 border-ink px-[24px] py-[13px] text-[17px] font-bold text-ink transition-colors hover:border-accent hover:text-[color:var(--accent-text)] max-sm:w-full"
                >
                  {U.askForQuote}
                </a>
              )}
            </div>
            {(hasPricing || hasQuestions) && (
              <ul aria-label="On this page" className="mt-6 flex flex-wrap gap-x-7 gap-y-2">
                {hasPricing && <li><a href="#pricing" className={jump}>{W.pricing}</a></li>}
                {hasQuestions && <li><a href="#questions" className={jump}>{W.questions}</a></li>}
              </ul>
            )}
          </div>
        </div>
      </div>

      {photo && (
        <div className="relative isolate h-[240px] overflow-hidden bg-bgSoft sm:h-[380px] lg:h-[540px]">
          <CoverImage url={photo.url} alt={photo.alt} sizes="100vw" priority position="object-[center_45%]" />
        </div>
      )}

    </section>
  );
}
