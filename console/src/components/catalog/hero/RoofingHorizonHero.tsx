'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingHorizonHero — Roofing Horizon (canvas "Roofing Horizon template mockup", approved
// 2026-11-28). Roofs need sky, so the words come first on plain white and the photo follows:
// the headline on the left (the emphasis phrase in the readable accent), the sub and the two
// buttons on the right; then the client's photos edge to edge with nothing printed on them; then
// the lead form docked on the photo's lower edge as one row (LeadForm layout "row": name, phone,
// button, with the text line and the AI-call consent box under it, every field it always has).
//
// The form's heading is Roofing's own ("Storm damage?"); on the website plan, whose form takes an
// email, it is the plan's heading, as RoofingHero has it. The kicker under the buttons states only
// the client's own facts (a licence number, their certification badges), hidden when there are none.
//
// No overlay, no gradient, no graphic. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone, ArrowRight } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { isOwnTrade } from '@/lib/townLinks';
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
  id: 'roofing-horizon-hero',
  category: 'hero',
  label: 'Roofing / Horizon hero',
  consumes: ['extensions.offerBadge', 'extensions.responseTime', 'extensions.reviewBadge', 'extensions.profiles', 'hero.formNote', 'hero.formLabel', 'hero.eyebrow',
    'brand.license', 'extensions.trustBadges',
    'hero.headline', 'hero.headlineEmphasis', 'hero.sub', 'hero.cta', 'hero.frictionReducers',
    'brand.phone', 'brand.phoneHref', 'images.hero.slides', 'finalCta.cta'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/fitHeading', '@/lib/PhotoCarousel', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/formNote', '@/lib/starterForm', '@/lib/townLinks', '@/lib/HeroRating', '@/lib/reviewLinks', '@/lib/reviewStars'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** The form's heading on the plans whose form places a call back: Roofing's own words (RoofingHero). */
export const HORIZON_FORM_HEADING = 'Storm damage?';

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

export default function RoofingHorizonHero({ content = CONTENT }: { content?: SiteContent }) {
  const { hero, brand, _meta, extensions } = content;
  const photos = heroPhotos(content, placeAlt(content));
  const kicker = [brand.license?.trim() ? 'Licensed' : '', ...(extensions?.trustBadges ?? [])]
    .map((k) => k?.trim() ?? '')
    .filter(Boolean)
    .slice(0, 3);
  const mode = leadModeFor(_meta?.selectedPlan);
  // Roofing's own form words for a roofing client; the client's own for anyone else.
  const own = isOwnTrade(content, 'Roofing');

  return (
    <section id="top" data-horizon-top="" className="bg-bg">
      <div className="mx-auto grid max-w-[1280px] gap-7 px-5 pb-10 pt-10 sm:px-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-16 lg:px-12 lg:pb-14 lg:pt-[72px]">
        <div className="min-w-0">
          <OfferRibbon content={content} className="mb-5 rounded-[6px]" />
          {hero.eyebrow?.trim() && (
            <p className="mb-5 flex items-center gap-3 text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)] lg:mb-6">
              <span className="h-[2px] w-[22px] shrink-0 bg-accent" aria-hidden="true" />
              <E p="hero.eyebrow">{hero.eyebrow}</E>
            </p>
          )}
          <h1 className="text-balance font-heading text-[52px] font-extrabold leading-[0.92] tracking-[-0.02em] text-ink sm:text-[clamp(60px,8.2vw,124px)] sm:leading-[0.9]">
            <Fit><Headline text={hero.headline} emphasis={hero.headlineEmphasis} /></Fit>
          </h1>
        </div>

        <div className="min-w-0 lg:pb-2">
          {hero.sub && (
            <p className="max-w-[48ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[19px]">
              <E p="hero.sub">{hero.sub}</E>
            </p>
          )}
          <div className="hero-rise mt-7 flex flex-wrap gap-3">
            <a
              href={brand.phoneHref}
              className="inline-flex items-center justify-center gap-2.5 rounded-[6px] bg-accent px-[26px] py-[15px] text-[17px] font-bold text-accentFg transition-[transform,filter] hover:-translate-y-px hover:brightness-105 active:scale-[0.98] max-sm:w-full"
            >
              <Phone size={19} weight="fill" aria-hidden="true" />
              <E p="brand.phone">{brand.phone}</E>
            </a>
            <a
              href="/contact"
              className="inline-flex items-center justify-center gap-2 rounded-[6px] border-2 border-ink px-[24px] py-[13px] text-[17px] font-bold text-ink transition-colors hover:border-accent hover:text-[color:var(--accent-text)] max-sm:w-full"
            >
              <E p="hero.cta">{hero.cta}</E>
              <ArrowRight size={17} weight="bold" aria-hidden="true" />
            </a>
          </div>
          <ResponseTime content={content} tone="onLight" className="mt-4" />
          <HeroRating extensions={extensions} tone="onLight" className="mt-6" />
          {(kicker.length > 0 || hero.frictionReducers.length > 0) && (
            <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-[13px] font-bold uppercase tracking-[0.12em] text-inkSoft">
              {kicker.length > 0 && <li>{kicker.join(' · ')}</li>}
              {hero.frictionReducers.map((f, i) => (
                <li key={f}><E p={`hero.frictionReducers.${i}`}>{f}</E></li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {photos.length > 0 && (
        <div className="relative isolate h-[280px] overflow-hidden bg-bgSoft sm:h-[420px] lg:h-[600px]">
          <HeroPhotos photos={photos} position="object-[center_55%]" controlsClassName="right-4 top-4 lg:right-8 lg:top-8" />
        </div>
      )}

      <div className="mx-auto max-w-[1280px] px-3 sm:px-8 lg:px-12">
        <div
          data-horizon-dock=""
          className={`shadow-brand-3 relative z-[2] rounded-[10px] bg-bg p-5 sm:p-7 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2.5fr)] lg:items-start lg:gap-10 lg:px-8 lg:py-7 ${photos.length ? '-mt-12 sm:-mt-20 lg:-mt-[104px]' : 'border border-rule'}`}
        >
          <div className="mb-5 lg:mb-0 lg:pt-1">
            <p className="font-heading text-[24px] font-extrabold leading-[1.05] tracking-[-0.01em] text-ink sm:text-[27px]">
              {mode === 'email' || !own ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : HORIZON_FORM_HEADING}
            </p>
            <p className="mt-2 text-[15px] leading-[1.5] text-inkSoft">
              <E p="hero.formNote">{formNote(content)}</E>
            </p>
          </div>
          <LeadForm mode={mode} surface="light" layout="row" submitLabel={own ? 'Book an inspection' : <E p="finalCta.cta">{content.finalCta.cta}</E>} />
        </div>
      </div>
    </section>
  );
}
