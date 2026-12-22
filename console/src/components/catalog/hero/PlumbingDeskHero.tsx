'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingDeskHero — Plumbing Front desk (canvas "Plumbing Front desk template mockup", approved
// 2026-11-28). The form is the front desk: the client's photos on the left with nothing printed on
// them (the hero carousel every template has), and one solid white panel on the right, overlapping
// the photo's edge, holding every word: the headline (the emphasis phrase in the readable accent),
// the sub, Plumbing Standard's intake form ("What's going on?", the form line, "Get a callback now")
// on the soft surface, and "Or call" with the number set large. No word sits on a photo.
//
// On a phone the photo is a strip at the top and the panel rises over its foot. On the website plan
// the form takes an email under the plan's own heading, as PlumbingHero has it.
//
// No overlay, no gradient, no graphic. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { OfferRibbon, ResponseTime } from '@/lib/ClientFacts';
import { HeroRating } from '@/lib/HeroRating';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { formNote } from '@/lib/formNote';
import { starterFormHeading } from '@/lib/starterForm';
import { HeroPhotos, heroPhotos } from '@/lib/PhotoCarousel';
import { primaryCity } from '@/lib/serviceLinks';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'plumbing-desk-hero',
  category: 'hero',
  label: 'Plumbing / Front desk hero',
  consumes: ['extensions.offerBadge', 'extensions.responseTime', 'extensions.reviewBadge', 'extensions.profiles', 'hero.formNote', 'hero.formLabel', 'hero.headline', 'hero.headlineEmphasis', 'hero.sub', 'hero.frictionReducers', 'brand.phone', 'brand.phoneHref', 'images.hero.slides'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/fitHeading', '@/lib/PhotoCarousel', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/formNote', '@/lib/starterForm', '@/lib/HeroRating', '@/lib/reviewLinks', '@/lib/reviewStars'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Plumbing Standard's form heading and button (PlumbingHero), word for word. */
export const DESK_FORM_HEADING = "What's going on?";
export const DESK_SUBMIT = 'Get a callback now';

/** A client photo's alt when it came with none: facts only, "{business} in {city}". */
const placeAlt = (c: SiteContent) => [c.brand.name, primaryCity(c)].filter(Boolean).join(' in ');

function Headline({ text, emphasis }: { text: string; emphasis: string | null }) {
  if (!emphasis) return <>{text}</>;
  const i = text.indexOf(emphasis);
  if (i === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <span className="text-[color:var(--accent-text)]">{emphasis}</span>
      {text.slice(i + emphasis.length)}
    </>
  );
}

export default function PlumbingDeskHero({ content = CONTENT }: { content?: SiteContent }) {
  const { hero, brand, _meta, extensions } = content;
  const photos = heroPhotos(content, placeAlt(content));
  const mode = leadModeFor(_meta?.selectedPlan);

  return (
    <section id="top" className="relative isolate bg-bg">
      {photos.length > 0 && (
        <div className="relative h-[260px] overflow-hidden bg-bgSoft sm:h-[380px] lg:absolute lg:inset-y-0 lg:left-0 lg:h-auto lg:w-[66%]">
          <HeroPhotos photos={photos} position="object-[center_45%]" controlsClassName="right-3 top-3 lg:bottom-6 lg:left-7 lg:right-auto lg:top-auto" />
        </div>
      )}

      <div className="relative z-[2] mx-auto max-w-[1344px] lg:px-12 lg:py-[72px]">
        <div
          data-desk-panel=""
          className={`bg-bg px-5 pb-10 pt-8 sm:px-8 lg:ml-auto lg:max-w-[680px] lg:px-14 lg:pb-12 lg:pt-14 ${photos.length ? '-mt-[60px] lg:mt-0' : ''}`}
        >
          <OfferRibbon content={content} className="mb-4 rounded-[6px]" />
          <HeroRating extensions={extensions} tone="onLight" className="mb-4" />
          <h1 className="text-balance font-heading text-[38px] font-extrabold leading-[1.02] tracking-[-0.03em] text-ink sm:text-[clamp(44px,4.6vw,58px)]">
            <Fit><Headline text={hero.headline} emphasis={hero.headlineEmphasis} /></Fit>
          </h1>
          {hero.sub && (
            <p className="mt-5 max-w-[52ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[19px]">
              <E p="hero.sub">{hero.sub}</E>
            </p>
          )}
          {hero.frictionReducers.length > 0 && (
            <ul className="hero-rise mt-5 flex flex-wrap gap-x-5 gap-y-2 text-[14px] font-bold text-ink">
              {hero.frictionReducers.map((f, i) => (
                <li key={f}><E p={`hero.frictionReducers.${i}`}>{f}</E></li>
              ))}
            </ul>
          )}

          <div className="mt-7 rounded-[6px] bg-bgSoft p-5 sm:p-8">
            <p className="font-heading text-[22px] font-extrabold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[24px]">
              {mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : DESK_FORM_HEADING}
            </p>
            <p className="mt-1.5 text-[15px] leading-[1.5] text-inkSoft">
              <E p="hero.formNote">{formNote(content)}</E>
            </p>
            <LeadForm mode={mode} surface="light" className="mt-4" submitLabel={DESK_SUBMIT} />
          </div>

          {brand.phoneHref && brand.phone && (
            <a
              href={brand.phoneHref}
              className="mt-6 inline-flex items-center gap-3 font-heading text-[23px] font-extrabold tracking-[-0.02em] text-ink transition-colors hover:text-[color:var(--accent-text)] sm:text-[28px]"
            >
              <Phone size={24} weight="fill" className="text-accent" aria-hidden="true" />
              <span>Or call <E p="brand.phone">{brand.phone}</E></span>
            </a>
          )}
          <ResponseTime content={content} tone="onLight" className="mt-3" />
        </div>
      </div>
    </section>
  );
}
