'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingDeskServiceHeader — a service page's header in Plumbing Front desk (canvas approved
// 2026-11-28): the home hero turned round. The white panel on the left, overlapping the edge of the
// service's own photo on the right (nothing printed on it): the breadcrumb, the tag, "{Service} in
// {City}" (the city in the readable accent), the intro written for the page, "Starting at" and the
// price with "Ask for a quote" (to the closing form, filled with the service) when the client gave
// a price, the phone, and the jump links for the sections drawn below. No form in the header: a
// service page has the lead form at the bottom only (Xander, 2026-11-10). On a phone the photo is a
// strip above the panel.
//
// The words are PlumbingServiceHeader's, approved 2026-11-10 and 2026-11-11.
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
  id: 'plumbing-desk-service-header',
  category: 'pageHeader',
  label: 'Plumbing / Front desk service page header',
  consumes: ['services.items', 'brand.address', 'brand.phone', 'brand.phoneHref', 'extensions.serviceArea', 'work.projects', 'extensions.customerQuestions'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/servicePage', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word, 2026-11-10 (PlumbingServiceHeader). */
export const SERVICE_HEADER_WORDS = { home: 'Home', services: 'Services', in: 'in', pricing: 'Pricing', questions: 'Questions' } as const;

export default function PlumbingDeskServiceHeader({ content = CONTENT, serviceSlug }: { content?: SiteContent; serviceSlug?: string }) {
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
  const jump = 'border-b-2 border-accent pb-0.5 text-[15px] font-bold text-ink transition-colors hover:text-[color:var(--accent-text)]';

  return (
    <section id="top" className="relative isolate flex flex-col bg-bg lg:block">
      <div className="relative z-[2] mx-auto w-full max-w-[1344px] lg:px-12 lg:py-[72px]">
        <div className={`bg-bg px-5 pb-10 pt-8 sm:px-8 lg:mr-auto lg:max-w-[680px] lg:px-14 lg:pb-12 lg:pt-14 ${photo ? '-mt-[60px] lg:mt-0' : ''}`}>
          <nav aria-label="Breadcrumb">
            <ol className="flex flex-wrap items-center gap-2 text-[14px] font-semibold text-inkSoft">
              <li><a href="/" className={crumb}>{W.home}</a></li>
              <li className="opacity-55" aria-hidden="true">›</li>
              <li><a href="/services" className={crumb}>{W.services}</a></li>
              <li className="opacity-55" aria-hidden="true">›</li>
              <li aria-current="page" className="text-ink"><E p={`services.items.${s.index}.t`}>{s.t}</E></li>
            </ol>
          </nav>
          {s.tag && (
            <span className="mt-5 inline-flex rounded-[4px] bg-bgSoft px-2.5 py-1 text-[12.5px] font-bold tracking-[0.04em] text-ink">
              <E p={`services.items.${s.index}.tag`}>{s.tag}</E>
            </span>
          )}
          <h1 className="mt-4 text-balance font-heading text-[34px] font-extrabold leading-[1.04] tracking-[-0.03em] text-ink sm:text-[clamp(38px,3.8vw,54px)]"><Fit ch={16}>
            <E p={`services.items.${s.index}.t`}>{s.t}</E>
            {city && <>{' '}{W.in} <span className="text-[color:var(--accent-text)]">{city}</span></>}
          </Fit></h1>
          {intro && (
            <p className="mt-4 max-w-[52ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[19px]">
              <E p={`services.items.${s.index}.page.intro`}>{intro}</E>
            </p>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-4">
            {price && (
              <div>
                <span className="block text-[13px] font-bold uppercase tracking-[0.14em] text-inkSoft">{U.startingAt}</span>
                <b className="mt-1 block font-heading text-[36px] font-extrabold leading-none tracking-[-0.025em] text-ink lg:text-[40px]">
                  <E p={`services.items.${s.index}.priceFrom`}>{price}</E>
                </b>
              </div>
            )}
            {price && (
              <a
                href="#cta"
                onClick={goToQuoteForm}
                className="inline-flex items-center justify-center rounded-[6px] border-2 border-ink px-[24px] py-[13px] text-[17px] font-bold text-ink transition-colors hover:border-accent hover:text-[color:var(--accent-text)] max-sm:w-full"
              >
                {U.askForQuote}
              </a>
            )}
            <a
              href={brand.phoneHref}
              className="inline-flex items-center justify-center gap-2.5 rounded-[6px] bg-accent px-[26px] py-[15px] text-[17px] font-bold text-accentFg transition-[transform,filter] hover:-translate-y-px hover:brightness-105 active:scale-[0.98] max-sm:w-full"
            >
              <Phone size={19} weight="fill" aria-hidden="true" />
              <E p="brand.phone">{brand.phone}</E>
            </a>
          </div>
          {(hasPricing || hasQuestions) && (
            <ul aria-label="On this page" className="mt-6 flex flex-wrap gap-x-7 gap-y-2 border-t border-rule pt-5">
              {hasPricing && <li><a href="#pricing" className={jump}>{W.pricing}</a></li>}
              {hasQuestions && <li><a href="#questions" className={jump}>{W.questions}</a></li>}
            </ul>
          )}
        </div>
      </div>

      {photo && (
        <div className="relative order-first h-[260px] overflow-hidden bg-bgSoft sm:h-[380px] lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[66%]">
          <CoverImage url={photo.url} alt={photo.alt} sizes="(min-width: 1024px) 66vw, 100vw" priority position="object-[center_45%]" />
        </div>
      )}
    </section>
  );
}
