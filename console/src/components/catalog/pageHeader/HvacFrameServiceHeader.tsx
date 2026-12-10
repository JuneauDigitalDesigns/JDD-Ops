'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFrameServiceHeader — the header of one service page (/services/<slug>) in the HVAC Full frame
// look (Xander approved the canvas "HVAC Full frame template mockup" on 2026-11-28). The service's own
// photo edge to edge; on the solid block: the breadcrumb, the service's tag, "{Service} in {City}"
// (the city in accent2), the intro, the starting price when the client gave one, the phone, and the
// jump links (Pricing only when "What affects the price" is on the page, Questions only with
// questions). It mounts the form rail (lib/FrameRail.tsx). The words are the shared service header's,
// approved word for word on 2026-11-10. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';
import { FrameRail } from '@/lib/FrameRail';
import { primaryCity, serviceBySlug, servicePhoto, serviceQuestions } from '@/lib/serviceLinks';
import { SERVICE_UPGRADE_WORDS, servicePrice } from '@/lib/servicePage';
import { priceFactors } from '@/lib/townLinks';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'hvac-frame-service-header',
  category: 'pageHeader',
  label: 'HVAC Full frame / Service page header',
  consumes: ['services.items', 'brand.address', 'brand.phone', 'brand.phoneHref', 'extensions.serviceArea', 'work.projects', 'extensions.customerQuestions', 'hero.formLabel', 'hero.cta', 'hero.formNote', 'hero.eyebrow', 'about.pillars', 'extensions.reviewBadge', 'extensions.profiles'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/FrameRail', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/servicePage', '@/lib/townLinks', '@/lib/LeadForm', '@/lib/starterForm', '@/lib/formNote', '@/lib/ReviewCardLink', '@/lib/reviewLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word, 2026-11-10 (the same words as every trade's service header). */
export const SERVICE_HEADER_WORDS = { home: 'Home', services: 'Services', in: 'in', pricing: 'Pricing', questions: 'Questions' } as const;

export default function HvacFrameServiceHeader({ content = CONTENT, serviceSlug }: { content?: SiteContent; serviceSlug?: string }) {
  const s = serviceBySlug(content, serviceSlug);
  if (!s) return null;
  const { brand } = content;
  const W = SERVICE_HEADER_WORDS;
  const city = primaryCity(content);
  const photo = servicePhoto(content, s);
  const intro = typeof (s.item.page as { intro?: unknown } | undefined)?.intro === 'string' ? ((s.item.page as { intro: string }).intro.trim()) : '';
  const price = servicePrice(s);
  const hasQuestions = serviceQuestions(content, s).length > 0;
  const hasPricing = priceFactors(s).length > 0;
  const jump = 'text-[14px] font-semibold text-onInk underline decoration-[color:color-mix(in_srgb,var(--on-ink)_40%,transparent)] underline-offset-4 transition-colors hover:text-[color:var(--accent-2)]';

  return (
    <section id="top" data-frame-top="" data-frame-panel="hero" className={`relative isolate flex flex-col bg-inkPanel text-onInk xl:z-30 ${photo ? 'lg:block lg:min-h-[720px]' : 'pt-[96px]'}`}>
      {photo && (
        <div className="relative h-[340px] overflow-hidden sm:h-[440px] lg:absolute lg:inset-0 lg:h-auto">
          <CoverImage url={photo.url} alt={photo.alt} sizes="100vw" priority />
        </div>
      )}
      <div className={`relative z-[2] bg-inkPanel px-5 py-10 sm:px-8 ${photo ? 'lg:absolute lg:bottom-12 lg:left-12 lg:max-w-[min(660px,calc(100%-96px))] lg:rounded-[6px] lg:p-11 xl:max-w-[min(660px,calc(100%-516px))]' : 'mx-auto w-full max-w-[1280px] xl:px-12 xl:pr-[468px]'}`}>
        <nav aria-label="Breadcrumb">
          <ol className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-onInkSoft">
            <li><a href="/" className="transition-colors hover:text-onInk">{W.home}</a></li>
            <li className="opacity-55" aria-hidden="true">›</li>
            <li><a href="/services" className="transition-colors hover:text-onInk">{W.services}</a></li>
            <li className="opacity-55" aria-hidden="true">›</li>
            <li aria-current="page" className="text-onInk"><E p={`services.items.${s.index}.t`}>{s.t}</E></li>
          </ol>
        </nav>
        {s.tag && (
          <span className="mt-5 inline-block rounded-[6px] bg-accent px-3 py-1.5 text-[13px] font-semibold text-accentFg">
            <E p={`services.items.${s.index}.tag`}>{s.tag}</E>
          </span>
        )}
        <h1 className="mt-4 font-heading text-[40px] font-bold leading-[1.0] tracking-[-0.03em] text-onInk sm:text-[clamp(40px,4.4vw,64px)]"><Fit>
          <E p={`services.items.${s.index}.t`}>{s.t}</E>
          {city && <>{' '}{W.in} <span className="text-[color:var(--accent-2)]">{city}</span></>}
        </Fit></h1>
        {intro && <p className="mt-4 max-w-[52ch] text-[17px] leading-[1.6] text-onInkSoft"><E p={`services.items.${s.index}.page.intro`}>{intro}</E></p>}
        <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-4">
          {price && (
            <p>
              <span className="text-[13px] text-onInkSoft">{SERVICE_UPGRADE_WORDS.startingAt}</span>{' '}
              <b className="font-heading text-[30px] font-bold tracking-[-0.02em]"><E p={`services.items.${s.index}.priceFrom`}>{price}</E></b>
            </p>
          )}
          {brand.phoneHref && (
            <a
              href={brand.phoneHref}
              className="inline-flex min-h-[50px] items-center max-sm:w-full max-sm:justify-center gap-2.5 rounded-[12px] border-[1.5px] border-[color:color-mix(in_srgb,var(--on-ink)_70%,transparent)] px-5 text-[16px] font-semibold text-onInk transition-colors hover:border-onInk"
            >
              <Phone size={18} weight="fill" aria-hidden="true" />
              <E p="brand.phone">{brand.phone}</E>
            </a>
          )}
        </div>
        {(hasPricing || hasQuestions) && (
          <ul aria-label="On this page" className="mt-6 flex flex-wrap gap-x-6 gap-y-2 border-t border-ruleInk pt-4">
            {hasPricing && <li><a href="#pricing" className={jump}>{W.pricing}</a></li>}
            {hasQuestions && <li><a href="#questions" className={jump}>{W.questions}</a></li>}
          </ul>
        )}
      </div>
      <FrameRail content={content} />
    </section>
  );
}
