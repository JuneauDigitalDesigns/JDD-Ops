'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashHero — pressure washing hero (Xander approved the mockup 2026-11-18, forms in version 11).
// A full-bleed photograph of a surface mid-clean under a wet-asphalt scrim, drawn whole: the lime
// "clean line" across it went in the visual upgrade (Xander, 2026-11-26: no forced graphics). Copy
// on the left: the eyebrow with its short straight lime bar, the headline (emphasis in lime, set
// larger on desktop), the sub, "Request a Quote" to the contact page and the call button, and the
// licence line when intake supplied one.
//
// THE LEAD FORM (operator decision 2026-11-09: every hero carries one). The white card on the
// right is the SAME @jdd/ui <LeadForm> the final CTA and the contact page mount, with the same
// props: mode from the plan, surface light, submit label hero.cta. Its title is hero.formLabel; an
// EMPTY label switches the card off for a site. The approved hero card has no line under its
// title, so none is drawn. On a phone the card follows the copy.
//
// LCP: the photo is photo 1 of HeroPhotos (priority, AVIF), and the H1 and sub never animate. The
// buttons and the card take the pure-CSS hero-rise fade. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone, ArrowRight } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { OfferRibbon, ResponseTime } from '@/lib/ClientFacts';
import { HeroRating } from '@/lib/HeroRating';
import { isInsured } from '@/lib/insured';
import { LeadForm } from '@/lib/LeadForm';
import { FormReassurance } from '@/lib/FormReassurance';
import { leadModeFor } from '@/lib/leadMode';
import { starterFormHeading } from '@/lib/starterForm';
import { HeroPhotos, heroPhotos } from '@/lib/PhotoCarousel';
import { primaryCity } from '@/lib/serviceLinks';
import { Fit } from '@/lib/fitHeading';

/** A client photo's alt when it came with none: facts only, "{business} in {city}" (never a guess at what it shows). */
const placeAlt = (c: SiteContent) => [c.brand.name, primaryCity(c)].filter(Boolean).join(' in ');

export const meta = {
  id: 'wash-hero',
  category: 'hero',
  label: 'Pressure Washing / Hero',
  consumes: ['extensions.offerBadge', 'extensions.responseTime', 'extensions.reviewBadge', 'extensions.profiles', 
    'hero.eyebrow', 'hero.headline', 'hero.headlineEmphasis', 'hero.sub', 'hero.cta', 'hero.formLabel', 'hero.frictionReducers',
    'brand.phone', 'brand.phoneHref', 'brand.license', 'extensions.insured', 'images.hero.slides',
  ],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/fitHeading', '@/lib/PhotoCarousel', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/FormReassurance', '@/lib/starterForm', '@/lib/insured', '@/lib/HeroRating', '@/lib/reviewLinks', '@/lib/reviewStars'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Headline with the emphasised phrase in the palette lime (accent2), legible on the dark scrim. */
function Headline({ text, emphasis }: { text: string; emphasis: string | null }) {
  if (!emphasis) return <>{text}</>;
  const i = text.indexOf(emphasis);
  if (i === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <span className="text-[color:var(--accent-2)]">{emphasis}</span>
      {text.slice(i + emphasis.length)}
    </>
  );
}

export default function WashHero({ content = CONTENT }: { content?: SiteContent }) {
  const { hero, brand, images, _meta, extensions } = content;
  const slide = images.hero?.slides?.[0]?.url ?? images.hero?.portrait;
  // Every general work photo, photo 1 first (Xander 2026-11-11: more than one goes in a carousel).
  const photos = heroPhotos(content, placeAlt(content));
  const mode = leadModeFor(_meta?.selectedPlan);
  // On Starter the heading defaults to "Tell us what you need" and stays editable (lib/starterForm.ts).
  const formLabel = mode === 'email' ? starterFormHeading(content) : hero.formLabel?.trim();
  const license = brand.license?.trim();

  return (
    <section id="top" className="relative isolate flex min-h-[560px] items-center overflow-hidden bg-inkPanel text-onInk lg:min-h-[660px]">
      {slide && (
        <HeroPhotos photos={photos} position="object-[60%_50%]" controlsClassName="bottom-3 left-5 sm:left-6 lg:bottom-6 max-sm:left-1/2 max-sm:-translate-x-1/2" />
      )}
      {/* Wet-asphalt scrim: heavy over the copy, lighter over the photo. On a phone it climbs from the bottom. */}
      <div
        className="absolute inset-0 lg:hidden"
        aria-hidden="true"
        style={{ background: 'linear-gradient(180deg, color-mix(in srgb, var(--ink-panel) 62%, transparent), color-mix(in srgb, var(--ink-panel) 94%, transparent) 58%)' }}
      />
      <div
        className="absolute inset-0 hidden lg:block"
        aria-hidden="true"
        style={{
          background:
            'linear-gradient(90deg, color-mix(in srgb, var(--ink-panel) 92%, transparent) 0%, color-mix(in srgb, var(--ink-panel) 74%, transparent) 46%, color-mix(in srgb, var(--ink-panel) 40%, transparent) 100%)',
        }}
      />

      <div
        className={`relative mx-auto grid w-full max-w-[1120px] items-center gap-9 px-5 py-14 max-sm:pb-[76px] sm:px-6 lg:gap-12 lg:py-[96px] ${
          formLabel ? 'lg:grid-cols-[1.05fr_0.95fr]' : ''
        }`}
      >
        <div className="max-w-[640px]">
          <OfferRibbon content={content} className="mb-5 rounded-[8px]" />
          {hero.eyebrow && (
            <p className="flex items-center gap-3 text-[13px] font-bold uppercase tracking-[0.14em] text-[color:var(--accent-2)]">
              <span className="h-[3px] w-[26px] shrink-0 bg-[color:var(--accent-2)]" aria-hidden="true" />
              <E p="hero.eyebrow">{hero.eyebrow}</E>
            </p>
          )}

          <h1 className="mt-5 font-heading text-[42px] font-bold leading-[1.0] tracking-[-0.022em] text-onInk [text-shadow:0_3px_18px_rgba(0,0,0,0.3)] sm:text-[clamp(44px,6.4vw,92px)]">
            <Fit><Headline text={hero.headline} emphasis={hero.headlineEmphasis} /></Fit>
          </h1>

          {hero.sub && (
            <p className="mt-5 max-w-[46ch] text-[17px] leading-[1.6] text-onInkSoft sm:text-[19px]">
              <E p="hero.sub">{hero.sub}</E>
            </p>
          )}

          <div className="hero-rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: '.08s' }}>
            <a
              href="/contact"
              className="inline-flex w-full items-center justify-center gap-2 rounded-[8px] bg-accent px-6 py-[15px] text-[16px] font-semibold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98] sm:w-auto"
              style={{ boxShadow: '0 10px 24px -8px color-mix(in srgb, var(--accent) 55%, transparent)' }}
            >
              <E p="hero.cta">{hero.cta}</E>
              <ArrowRight size={16} weight="bold" aria-hidden="true" />
            </a>
            <a
              href={brand.phoneHref}
              className="inline-flex w-full items-center justify-center gap-2.5 rounded-[8px] bg-bg px-6 py-[15px] text-[16px] font-semibold text-ink transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98] sm:w-auto"
            >
              <Phone size={18} weight="fill" className="text-accent" aria-hidden="true" />
              Call <E p="brand.phone">{brand.phone}</E>
            </a>
          </div>
          <ResponseTime content={content} tone="onInk" className="mt-4" />
          <HeroRating extensions={extensions} tone="onInk" className="mt-6" />

          {license && (
            <p className="mt-5 text-[13px] font-medium tracking-[0.02em] text-onInkSoft">
              {/* "& insured" only for a client marked insured (lib/insured.ts, 2026-11-14). */}
              {isInsured(content) ? 'Licensed & insured' : 'Licensed'} · <E p="brand.license">{license}</E>
            </p>
          )}
        </div>

        {/* The lead form: the shared <LeadForm>, same props as the final CTA. Empty formLabel = off. */}
        {formLabel && (
          <div className="hero-rise shadow-brand-3 relative z-[1] w-full rounded-[14px] bg-bg p-6 text-ink sm:p-7 lg:max-w-[460px] lg:justify-self-end" style={{ animationDelay: '.16s' }}>
            <h2 className="font-heading text-[21px] font-bold leading-[1.15] tracking-[-0.016em] text-ink">
              <E p="hero.formLabel">{formLabel}</E>
            </h2>
            <LeadForm
              mode={mode}
              surface="light"
              className="mt-3.5"
              submitLabel={<E p="hero.cta">{hero.cta}</E>}
            />
            <FormReassurance items={hero.frictionReducers} path="hero.frictionReducers" className="mt-3.5 border-t border-rule pt-3" />
          </div>
        )}
      </div>
    </section>
  );
}
