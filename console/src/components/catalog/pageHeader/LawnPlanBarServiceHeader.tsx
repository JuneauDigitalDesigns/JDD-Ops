'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnPlanBarServiceHeader — the top of one service page (/services/<slug>) in Lawn Plan bar
// (canvas approved 2026-11-28, service page board). The service's own photo edge to edge with
// nothing on it, then the title row on white: the breadcrumb, the service's tag, "{Service} in
// {City}" (the city in the readable accent), the service's own intro, the phone and the jump links
// (Pricing only when "What affects the price" is drawn, Questions only when there are questions);
// beyond a thin line, the price the client gave ("Starting at", "/ visit") and "Ask for a quote".
// No price given: no price column, and nothing about price on the page.
//
// No form here: a service page has the lead form at the bottom only (Xander, 2026-11-10). Its one
// form is the closing band's, which opens with the service named, and "Ask for a quote" jumps there.
//
// The words are LawnServiceHeader's, approved 2026-11-10 and 2026-11-11.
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
  id: 'lawn-planbar-service-header',
  category: 'pageHeader',
  label: 'Lawn / Plan bar service page header',
  consumes: ['services.items', 'brand.address', 'brand.phone', 'brand.phoneHref', 'extensions.serviceArea', 'work.projects', 'extensions.customerQuestions'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/servicePage', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word, 2026-11-10 (LawnServiceHeader). "/ visit" is the Lawn template's own price suffix. */
export const SERVICE_HEADER_WORDS = { home: 'Home', services: 'Services', in: 'in', pricing: 'Pricing', questions: 'Questions', perVisit: '/ visit' } as const;

export default function LawnPlanBarServiceHeader({ content = CONTENT, serviceSlug }: { content?: SiteContent; serviceSlug?: string }) {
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
  const jump = 'border-b-2 border-rule pb-0.5 text-[15px] font-bold text-ink transition-colors hover:border-accent hover:text-[color:var(--accent-text)]';

  return (
    <section id="top" className="bg-bg">
      {photo && (
        <div className="relative isolate h-[220px] overflow-hidden bg-bgSoft sm:h-[340px] lg:h-[400px]">
          <CoverImage url={photo.url} alt={photo.alt} sizes="100vw" priority position="object-[center_55%]" />
        </div>
      )}
      <div className={`mx-auto grid max-w-[1280px] px-5 sm:px-8 lg:px-12 ${price ? 'lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]' : ''}`}>
        <div className="min-w-0 pb-10 pt-8 lg:py-14 lg:pr-12">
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
            <p className="mt-6">
              <span className="inline-flex bg-bgSoft px-3 py-1.5 text-[13px] font-bold uppercase tracking-[0.08em] text-ink">
                <E p={`services.items.${s.index}.tag`}>{s.tag}</E>
              </span>
            </p>
          )}
          <h1 className="mt-5 text-balance font-heading text-[42px] font-extrabold leading-[0.96] tracking-[-0.03em] text-ink sm:text-[clamp(50px,5.6vw,84px)]"><Fit ch={16}>
            <E p={`services.items.${s.index}.t`}>{s.t}</E>
            {city && <>{' '}{W.in} <span className="text-[color:var(--accent-text)]">{city}</span></>}
          </Fit></h1>
          {intro && (
            <p className="mt-6 max-w-[54ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[19px]">
              <E p={`services.items.${s.index}.page.intro`}>{intro}</E>
            </p>
          )}
          <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-4">
            <a
              href={brand.phoneHref}
              className="inline-flex items-center justify-center gap-2.5 bg-accent px-6 py-4 font-heading text-[20px] font-extrabold tracking-[-0.01em] text-accentFg transition-[filter] hover:brightness-105 max-sm:w-full"
            >
              <Phone size={20} weight="fill" aria-hidden="true" />
              <E p="brand.phone">{brand.phone}</E>
            </a>
            {(hasPricing || hasQuestions) && (
              <ul aria-label="On this page" className="flex flex-wrap gap-x-6 gap-y-2">
                {hasPricing && <li><a href="#pricing" className={jump}>{W.pricing}</a></li>}
                {hasQuestions && <li><a href="#questions" className={jump}>{W.questions}</a></li>}
              </ul>
            )}
          </div>
        </div>
        {price && (
          <aside className="flex min-w-0 flex-col justify-center pb-10 max-lg:border-t max-lg:border-rule max-lg:pt-8 lg:border-l lg:border-rule lg:py-14 lg:pl-12">
            <span className="block text-[13px] font-bold uppercase tracking-[0.14em] text-inkSoft">{U.startingAt}</span>
            <b className="mt-2 flex flex-wrap items-baseline gap-2 font-heading text-[48px] font-extrabold leading-none tracking-[-0.035em] text-ink lg:text-[60px]">
              <E p={`services.items.${s.index}.priceFrom`}>{price}</E>
              <small className="font-sans text-[16px] font-semibold tracking-normal text-inkSoft">{W.perVisit}</small>
            </b>
            <a
              href="#cta"
              onClick={goToQuoteForm}
              className="mt-6 flex w-full items-center justify-center bg-accent px-6 py-4 text-[17px] font-bold text-accentFg transition-[filter] hover:brightness-105"
            >
              {U.askForQuote}
            </a>
          </aside>
        )}
      </div>
    </section>
  );
}
