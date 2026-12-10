'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacServiceHeader — the header of one per-service page (/services/<slug>), blocks 1–3 of
// service-page-spec.md §3, in the approved HVAC language (service-pages mockup v6, Xander
// 2026-11-10): the service's own photo under the home hero's navy wash and scrim, a visible
// breadcrumb that matches client-seo's BreadcrumbList, "{service} in {city}" as the page's only
// H1, the generated answer-first intro, the phone button and, on the same row, jump links to
// "What affects the price" and the questions, each shown only when that block exists below
// (visual upgrade, Xander 2026-11-20; "Pricing" was approved 2026-11-10). Since 2026-11-11 (Xander, "be upfront with
// pricing") the starting price sits here, beside the heading, with "Ask for a quote" taking the
// visitor to the closing form already filled with the service.
//
// No form here: a service page's only form is the closing call to action (Xander 2026-11-10).
// wirePages and the Studio pass `serviceSlug`; an unknown slug renders nothing. Every word below
// that isn't client data was approved word for word on 2026-11-10.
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
  id: 'hvac-service-header',
  category: 'pageHeader',
  label: 'HVAC / Service page header',
  consumes: ['services.items', 'brand.address', 'brand.phone', 'brand.phoneHref', 'extensions.serviceArea', 'work.projects', 'extensions.customerQuestions'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/servicePage', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word, 2026-11-10. */
export const SERVICE_HEADER_WORDS = { home: 'Home', services: 'Services', in: 'in', pricing: 'Pricing', questions: 'Questions' } as const;

export default function HvacServiceHeader({ content = CONTENT, serviceSlug }: { content?: SiteContent; serviceSlug?: string }) {
  const s = serviceBySlug(content, serviceSlug);
  if (!s) return null;
  const { brand } = content;
  const W = SERVICE_HEADER_WORDS;
  const city = primaryCity(content);
  const photo = servicePhoto(content, s);
  const intro = typeof (s.item.page as { intro?: unknown } | undefined)?.intro === 'string' ? ((s.item.page as { intro: string }).intro.trim()) : '';
  const U = SERVICE_UPGRADE_WORDS;
  const price = servicePrice(s);
  const hasQuestions = serviceQuestions(content, s).length > 0;
  // The same test the body uses to draw "What affects the price" (id="pricing").
  const hasPricing = priceFactors(s).length > 0;
  const jump = 'border-b-2 border-ruleInk pb-[3px] text-[15px] font-bold text-onInk transition-colors hover:border-accent hover:text-accent';

  return (
    <section id="top" className="relative isolate overflow-hidden bg-inkPanel text-onInk">
      {photo && (
        <div
          className="absolute inset-0 isolate overflow-hidden"
        >
          <CoverImage url={photo.url} alt={photo.alt} sizes="100vw" priority />
        </div>
      )}
      <div className="absolute inset-0 bg-[color:var(--accent-2)] opacity-55 mix-blend-color" aria-hidden="true" />
      <div
        className="absolute inset-0 lg:hidden"
        aria-hidden="true"
        style={{ background: 'linear-gradient(180deg, color-mix(in srgb, var(--ink-panel) 70%, transparent), color-mix(in srgb, var(--ink-panel) 92%, transparent) 55%)' }}
      />
      <div
        className="absolute inset-0 hidden lg:block"
        aria-hidden="true"
        style={{
          background:
            'linear-gradient(90deg, color-mix(in srgb, var(--ink-panel) 94%, transparent) 0%, color-mix(in srgb, var(--ink-panel) 78%, transparent) 48%, color-mix(in srgb, var(--ink-panel) 30%, transparent) 100%)',
        }}
      />

      <div className={`relative mx-auto max-w-[1120px] px-5 pb-12 pt-7 sm:px-6 lg:pb-24 lg:pt-14 ${price ? 'lg:grid lg:grid-cols-[1fr_280px] lg:items-end lg:gap-12' : ''}`}>
        <div className="max-w-[720px]">
          <nav aria-label="Breadcrumb" className="mb-[22px] lg:mb-[34px]">
            <ol className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-onInkSoft">
              <li><a href="/" className="transition-colors hover:text-onInk">{W.home}</a></li>
              <li className="opacity-55" aria-hidden="true">›</li>
              <li><a href="/services" className="transition-colors hover:text-onInk">{W.services}</a></li>
              <li className="opacity-55" aria-hidden="true">›</li>
              <li aria-current="page" className="text-onInk"><E p={`services.items.${s.index}.t`}>{s.t}</E></li>
            </ol>
          </nav>

          {s.tag && (
            <div className="flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.14em] text-[color:color-mix(in_srgb,var(--accent-2)_45%,var(--on-ink))]">
              <span className="accent-bar !h-[3px] !w-7" aria-hidden="true" />
              <E p={`services.items.${s.index}.tag`}>{s.tag}</E>
            </div>
          )}

          <h1 className="mt-4 font-heading text-[42px] font-semibold leading-[0.98] tracking-[-0.005em] text-onInk [text-shadow:0_3px_18px_rgba(0,0,0,0.35)] [text-wrap:balance] sm:text-[clamp(44px,6.2vw,84px)]"><Fit ch={16}>
            <E p={`services.items.${s.index}.t`}>{s.t}</E>
            {city && (
              <>
                {' '}{W.in} <span className="text-accent">{city}</span>
              </>
            )}
          </Fit></h1>

          {intro && (
            <p className="mt-5 max-w-[50ch] text-[17px] leading-[1.62] text-onInkSoft sm:text-[18px]">
              <E p={`services.items.${s.index}.page.intro`}>{intro}</E>
            </p>
          )}

          <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-4">
            <a
              href={brand.phoneHref}
              className="inline-flex w-full items-center justify-center gap-2.5 rounded-[10px] bg-accent px-[22px] py-[14px] font-heading text-[21px] font-semibold tracking-[0.01em] text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 sm:w-auto"
              style={{ boxShadow: '0 10px 24px -8px color-mix(in srgb, var(--accent) 50%, transparent)' }}
            >
              <Phone size={20} weight="fill" aria-hidden="true" />
              <E p="brand.phone">{brand.phone}</E>
            </a>
            {(hasPricing || hasQuestions) && (
              <ul aria-label="On this page" className="flex flex-wrap gap-x-7 gap-y-2">
                {hasPricing && <li><a href="#pricing" className={jump}>{W.pricing}</a></li>}
                {hasQuestions && <li><a href="#questions" className={jump}>{W.questions}</a></li>}
              </ul>
            )}
          </div>
        </div>

        {/* Upfront pricing (Xander 2026-11-11): the price the client gave, in view from the start.
            No price given: no box, and nothing about price anywhere on the page. */}
        {price && (
          <aside className="relative mt-8 overflow-hidden rounded-[16px] border border-ruleInk bg-[color:color-mix(in_srgb,var(--ink-panel)_84%,transparent)] p-6 backdrop-blur-sm lg:mt-0">
            <span className="accent-bar absolute inset-x-0 top-0 !h-1 !w-auto !rounded-none" aria-hidden="true" />
            <span className="block text-[12px] font-bold uppercase tracking-[0.14em] text-[color:color-mix(in_srgb,var(--accent-2)_45%,var(--on-ink))]">{U.startingAt}</span>
            <b className="mt-2 block font-heading text-[46px] font-semibold leading-none text-onInk lg:text-[52px]">
              <E p={`services.items.${s.index}.priceFrom`}>{price}</E>
            </b>
            <a
              href="#cta"
              onClick={goToQuoteForm}
              className="mt-5 flex w-full items-center justify-center rounded-[10px] bg-accent px-[22px] py-[14px] text-[16px] font-bold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105"
            >
              {U.askForQuote}
            </a>
          </aside>
        )}
      </div>
    </section>
  );
}
