'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashServiceHeader — the header of one per-service page (/services/<slug>), blocks 1 to 3 of
// service-page-spec.md §3, in the approved pressure washing look (Xander 2026-11-18): the
// service's own photo under the wet-asphalt scrim (no clean line across it since 2026-11-26), the visible breadcrumb
// (matches client-seo's BreadcrumbList), the surface tag as a lime pill, "{service} in {city}" as
// the page's only H1, the generated answer-first intro, and the call button. The starting price
// sits beside the heading only when the client gave one (Xander 2026-11-11, "be upfront with
// pricing"), with "Ask for a quote" taking the visitor to the closing form filled with the service.
//
// No form here: a service page's only form is the closing call to action (Xander 2026-11-10).
// wirePages and the Studio pass `serviceSlug`; an unknown slug renders nothing. Every word below
// that isn't client data is the shared service page wording, approved word for word on 2026-11-10.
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
  id: 'wash-service-header',
  category: 'pageHeader',
  label: 'Pressure Washing / Service page header',
  consumes: ['services.items', 'brand.address', 'brand.phone', 'brand.phoneHref', 'extensions.serviceArea', 'work.projects', 'extensions.customerQuestions'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/servicePage', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word, 2026-11-10 (the same words as every trade's service header). */
export const SERVICE_HEADER_WORDS = { home: 'Home', services: 'Services', in: 'in', pricing: 'Pricing', questions: 'Questions' } as const;

export default function WashServiceHeader({ content = CONTENT, serviceSlug }: { content?: SiteContent; serviceSlug?: string }) {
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
  const jump = 'border-b border-ruleInk pb-[3px] text-[14px] font-semibold text-onInk transition-colors hover:border-[color:var(--accent-2)] hover:text-[color:var(--accent-2)]';

  return (
    <section id="top" className="relative isolate overflow-hidden bg-inkPanel text-onInk">
      {photo && (
        <div className="absolute inset-0 isolate overflow-hidden">
          <CoverImage url={photo.url} alt={photo.alt} sizes="100vw" priority />
        </div>
      )}
      <div
        className="absolute inset-0 lg:hidden"
        aria-hidden="true"
        style={{ background: 'linear-gradient(180deg, color-mix(in srgb, var(--ink-panel) 66%, transparent), color-mix(in srgb, var(--ink-panel) 94%, transparent) 55%)' }}
      />
      <div
        className="absolute inset-0 hidden lg:block"
        aria-hidden="true"
        style={{
          background:
            'linear-gradient(90deg, color-mix(in srgb, var(--ink-panel) 94%, transparent) 0%, color-mix(in srgb, var(--ink-panel) 78%, transparent) 50%, color-mix(in srgb, var(--ink-panel) 40%, transparent) 100%)',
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
            <span className="inline-block rounded-full bg-[color:var(--accent-2)] px-3 py-1.5 text-[13px] font-bold text-[color:var(--accent-2-fg)]">
              <E p={`services.items.${s.index}.tag`}>{s.tag}</E>
            </span>
          )}

          <h1 className="mt-4 font-heading text-[40px] font-bold leading-[1.0] tracking-[-0.022em] text-onInk [text-shadow:0_3px_18px_rgba(0,0,0,0.3)] sm:text-[clamp(40px,5.4vw,68px)]"><Fit ch={16}>
            <E p={`services.items.${s.index}.t`}>{s.t}</E>
            {city && (
              <>
                {' '}{W.in} <span className="text-[color:var(--accent-2)]">{city}</span>
              </>
            )}
          </Fit></h1>

          {intro && (
            <p className="mt-5 max-w-[52ch] text-[17px] leading-[1.62] text-onInkSoft sm:text-[18px]">
              <E p={`services.items.${s.index}.page.intro`}>{intro}</E>
            </p>
          )}

          <div className="mt-7">
            <a
              href={brand.phoneHref}
              className="inline-flex w-full items-center justify-center gap-2.5 rounded-[8px] bg-accent px-6 py-[14px] text-[17px] font-semibold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 sm:w-auto"
              style={{ boxShadow: '0 10px 24px -8px color-mix(in srgb, var(--accent) 55%, transparent)' }}
            >
              <Phone size={19} weight="fill" aria-hidden="true" />
              <E p="brand.phone">{brand.phone}</E>
            </a>
          </div>

          {(hasPricing || hasQuestions) && (
            <ul aria-label="On this page" className="mt-7 flex max-w-[50ch] flex-wrap gap-x-[22px] gap-y-2 border-t border-ruleInk pt-5">
              {hasPricing && <li><a href="#pricing" className={jump}>{W.pricing}</a></li>}
              {hasQuestions && <li><a href="#questions" className={jump}>{W.questions}</a></li>}
            </ul>
          )}
        </div>

        {/* Upfront pricing (Xander 2026-11-11): the price the client gave, in view from the start.
            No price given: no box, and nothing about price anywhere on the page. */}
        {price && (
          <aside className="relative mt-8 overflow-hidden rounded-[14px] border border-ruleInk bg-[color:color-mix(in_srgb,var(--ink-panel)_84%,transparent)] p-6 backdrop-blur-sm lg:mt-0">
            <span className="absolute inset-x-0 top-0 h-1 bg-[color:var(--accent-2)]" aria-hidden="true" />
            <span className="block text-[12px] font-bold uppercase tracking-[0.14em] text-[color:var(--accent-2)]">{U.startingAt}</span>
            <b className="mt-2 block font-heading text-[46px] font-bold leading-none tracking-[-0.02em] text-onInk lg:text-[52px]">
              <E p={`services.items.${s.index}.priceFrom`}>{price}</E>
            </b>
            <a
              href="#cta"
              onClick={goToQuoteForm}
              className="mt-5 flex w-full items-center justify-center rounded-[8px] bg-accent px-6 py-[14px] text-[16px] font-semibold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105"
            >
              {U.askForQuote}
            </a>
          </aside>
        )}
      </div>
    </section>
  );
}
