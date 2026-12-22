'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailHero — "finish only reads against black" hero, premium pass (2026-11-09, approved mockup).
// CENTRED (every other vertical's hero is left-anchored), under a plain top-to-bottom scrim since
// the visual upgrade (Xander, 2026-11-26: the spotlight vignette and the fading gold hairline went;
// the hairline is SOLID accent; the headline is larger; below 640px the content clears the photo
// arrows, the mobile alignment pass, kept word for word). Before it: a radial + linear scrim
// over a desaturated photo, a thin champagne hairline above the headline (emphasis in the accent),
// the sub, the accent phone button + ghost "See packages", and the friction row under a hairline
// divider as uppercase tracked labels. On a phone the hero drops its min-height and both buttons
// go full width.
//
// "See packages →" routes to /services, not /contact (PLAN D16 — the one allowlisted exception
// to the universal CTA-routes-to-/contact rule, EXEC T9.2/cta-routing.test.mjs). It is a browse
// action (pick a package) that feeds into the real conversion action, not a conversion itself.
//
// THE LEAD FORM (operator decision 2026-11-09: every hero carries one): the shared <LeadForm>,
// same props as the final CTA, in a wide row-layout glass card under the reducers so the centred
// composition holds (the row stacks on a phone). Its title is hero.formLabel; an EMPTY label
// switches it off for a site.
//
// LCP: the H1, sub and form card never animate; the buttons and reducers take the pure-CSS
// hero-rise fade. Every colour is a palette token (ink-panel, on-ink, accent, rule). The glass
// card is bg mixed toward ink, which is the slate the mockup draws: this palette's derived
// --ink-panel-2 is accent-tinted (olive) and would swallow the rule around the card.
//
// Own-proof restyle (Xander approved the canvas "Glass template mockup: built on the business's own
// proof", 2026-12-20): no gold bar over the headline, the headline in one colour, no lift or
// shadow on the buttons, no arrow after See packages, the reassurances in sentence case, 8px corners on
// the form card. The photos, See packages to /services, the rating and the form are unchanged.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { OfferRibbon, ResponseTime } from '@/lib/ClientFacts';
import { HeroRating } from '@/lib/HeroRating';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { starterFormHeading } from '@/lib/starterForm';
import { HeroPhotos, heroPhotos } from '@/lib/PhotoCarousel';
import { primaryCity } from '@/lib/serviceLinks';
import { Fit } from '@/lib/fitHeading';

/** A client photo's alt when it came with none: facts only, "{business} in {city}" (never a guess at what it shows). */
const placeAlt = (c: SiteContent) => [c.brand.name, primaryCity(c)].filter(Boolean).join(' in ');

export const meta = {
  id: 'detail-hero',
  category: 'hero',
  label: 'Car Detailing / Centred vignette hero',
  consumes: ['extensions.offerBadge', 'extensions.responseTime', 'extensions.reviewBadge', 'extensions.profiles', 'hero.headline', 'hero.sub', 'hero.cta', 'hero.formLabel', 'hero.frictionReducers', 'brand.phone', 'brand.phoneHref', 'images.hero.slides'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/fitHeading', '@/lib/PhotoCarousel', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/starterForm', '@/lib/HeroRating', '@/lib/reviewLinks', '@/lib/reviewStars'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** The headline, in one colour (own-proof restyle, 2026-12-20). */
function Headline({ text }: { text: string }) {
  return <>{text}</>;
}

/** The near-black panel at a given opacity, for the vignette scrim. */
const panel = (pct: number) => `color-mix(in srgb, var(--ink-panel) ${pct}%, transparent)`;

export default function DetailHero({ content = CONTENT }: { content?: SiteContent }) {
  const { hero, brand, images, _meta, extensions } = content;
  const slide = images.hero?.slides?.[0]?.url ?? images.hero?.portrait;
  // Every general work photo, photo 1 first (Xander 2026-11-11: more than one goes in a carousel).
  const photos = heroPhotos(content, placeAlt(content));
  // The hero lead form (operator decision 2026-11-09): the shared <LeadForm>, same props as the
  // final CTA, in a wide row-layout card under the reducers so the centred composition holds.
  // An empty hero.formLabel switches it off for a site.
  const mode = leadModeFor(_meta?.selectedPlan);
  // On Starter the heading defaults to "Tell us what you need" and stays editable (lib/starterForm.ts).
  const formLabel = mode === 'email' ? starterFormHeading(content) : hero.formLabel?.trim();

  return (
    <header className="relative isolate flex items-center overflow-hidden bg-inkPanel text-center text-onInk sm:min-h-[700px]">
      {slide && (
        <HeroPhotos photos={photos} controlsClassName="bottom-4 left-1/2 -translate-x-1/2" layerStyle={{ filter: 'saturate(.82) contrast(1.06)' }} />
      )}
      <div
        className="absolute inset-0"
        aria-hidden="true"
        style={{
          background: `linear-gradient(180deg, ${panel(66)}, ${panel(52)} 42%, ${panel(94)})`,
        }}
      />

      <div className="relative mx-auto w-full max-w-[900px] px-5 pb-12 pt-16 sm:px-6 sm:py-[104px] max-sm:pb-[80px]">
        <OfferRibbon content={content} className="mx-auto mb-6 rounded-[8px]" />
        <h1 className="text-balance font-heading text-[44px] font-extrabold leading-[0.96] tracking-[-0.018em] text-onInk sm:text-[clamp(52px,6.8vw,98px)]">
          <Fit><Headline text={hero.headline} /></Fit>
        </h1>

        {hero.sub && (
          <p className="mx-auto mt-5 max-w-[52ch] text-[17px] leading-[1.62] text-onInkSoft sm:text-[18.5px]">
            <E p="hero.sub">{hero.sub}</E>
          </p>
        )}

        <div className="hero-rise mt-8 flex flex-wrap justify-center gap-[13px]">
          <a
            href={brand.phoneHref}
            className="inline-flex w-full items-center justify-center gap-[10px] rounded-[8px] bg-accent px-[22px] py-[14px] font-heading text-[16px] font-extrabold text-accentFg transition-[filter] hover:brightness-105 sm:w-auto"
          >
            <Phone size={18} weight="fill" aria-hidden="true" />
            <E p="brand.phone">{brand.phone}</E>
          </a>
          <a
            href="/services"
            className="inline-flex w-full items-center justify-center gap-2 rounded-[8px] border-2 border-[color:color-mix(in_srgb,var(--on-ink)_22%,transparent)] px-[22px] py-[14px] text-[16px] font-bold text-onInk transition-[color,border-color] hover:border-accent hover:text-accent sm:w-auto"
          >
            See packages
          </a>
        </div>
        <ResponseTime content={content} tone="onInk" className="mx-auto mt-5" />
        <HeroRating extensions={extensions} tone="onInk" className="hero-rise mt-6 justify-center" />

        {hero.frictionReducers.length > 0 && (
          <div
            className="hero-rise mx-auto mt-[34px] flex max-w-[620px] flex-wrap justify-center gap-x-[34px] gap-y-2 border-t border-[color:color-mix(in_srgb,var(--on-ink)_14%,transparent)] pt-6"
            style={{ animationDelay: '.08s' }}
          >
            {hero.frictionReducers.map((f, i) => (
              <span key={f} className="text-[14px] font-semibold leading-none text-onInkSoft">
                <E p={`hero.frictionReducers.${i}`}>{f}</E>
              </span>
            ))}
          </div>
        )}

        {formLabel && (
          <div
            className="relative z-[1] mx-auto mt-10 max-w-[860px] rounded-[8px] border border-rule p-[18px] text-left sm:px-6 sm:py-[22px]"
            style={{
              background: 'color-mix(in srgb, color-mix(in srgb, var(--bg) 93%, var(--ink)) 85%, transparent)',
              backdropFilter: 'blur(10px)',
            }}
          >
            <h2 className="font-heading text-[19px] font-extrabold tracking-[-0.016em] text-onInk">
              <E p="hero.formLabel">{formLabel}</E>
            </h2>
            <LeadForm
              mode={mode}
              surface="dark"
              layout="row"
              className="mt-3.5"
              submitLabel={<E p="hero.cta">{hero.cta}</E>}
            />
          </div>
        )}
      </div>
    </header>
  );
}
