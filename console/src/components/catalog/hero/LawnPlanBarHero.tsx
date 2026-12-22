'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnPlanBarHero — Lawn Plan bar (canvas "Lawn Plan bar template mockup", approved 2026-11-28).
// The client's photos open the page edge to edge, square ended, with nothing printed on them. Under
// them, on white: the review pill, the headline (the emphasis phrase in the readable accent), the
// sub, the phone, and Lawn's plan picker set large as one bar of three square segments split by
// thin lines, the chosen plan solid; under the bar the first service's price "/ visit" and
// "See my price →". On the right, the lead form in a soft square panel.
//
// The picker behaves exactly as LawnHero's (D8): real state, the chosen plan shown on the form
// ("Plan: …") and carried in its message ("Mowing frequency: …"), and "See my price" goes to
// /contact?frequency=<plan>, which LawnContact turns into its message. An empty hero.formLabel
// switches the form off, as on LawnHero. On the website plan the form takes an email under the
// plan's own heading.
//
// No overlay, no gradient, no rounded corners, no graphic. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { useState } from 'react';
import { Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { OfferRibbon, ResponseTime } from '@/lib/ClientFacts';
import { RatingLink, heroRating } from '@/lib/HeroRating';
import { LeadForm } from '@/lib/LeadForm';
import { FormReassurance } from '@/lib/FormReassurance';
import { leadModeFor } from '@/lib/leadMode';
import { formNote } from '@/lib/formNote';
import { starterFormHeading } from '@/lib/starterForm';
import { HeroPhotos, heroPhotos } from '@/lib/PhotoCarousel';
import { primaryCity } from '@/lib/serviceLinks';
import { isOwnTrade } from '@/lib/townLinks';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'lawn-planbar-hero',
  category: 'hero',
  label: 'Lawn / Plan bar hero',
  consumes: ['extensions.offerBadge', 'extensions.responseTime', 'extensions.profiles', 'hero.headline', 'hero.headlineEmphasis', 'hero.sub', 'hero.cta', 'hero.formLabel', 'hero.formNote', 'hero.frictionReducers',
    'extensions.reviewBadge', 'services.items', 'brand.phone', 'brand.phoneHref', 'images.hero.slides', 'images.hero.portrait'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/fitHeading', '@/lib/PhotoCarousel', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/FormReassurance', '@/lib/formNote', '@/lib/starterForm', '@/lib/townLinks', '@/lib/HeroRating', '@/lib/reviewLinks', '@/lib/reviewStars'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** The plans alone, as LawnHero has them (Xander, 2026-11-27). */
export const FREQUENCIES = [
  { key: 'weekly', label: 'Weekly' },
  { key: 'biweekly', label: 'Bi-weekly' },
  { key: 'onetime', label: 'One-time' },
] as const;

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

export default function LawnPlanBarHero({ content = CONTENT }: { content?: SiteContent }) {
  const { hero, brand, extensions, services, _meta } = content;
  const [selected, setSelected] = useState<(typeof FREQUENCIES)[number]['key']>('weekly');
  const plan = FREQUENCIES.find((f) => f.key === selected) ?? FREQUENCIES[0];
  const own = isOwnTrade(content, 'Lawn Care');
  const mode = leadModeFor(_meta?.selectedPlan);
  // On Starter the heading defaults to "Tell us what you need" and stays editable (lib/starterForm.ts).
  const formLabel = mode === 'email' ? starterFormHeading(content) : hero.formLabel?.trim();
  const photos = heroPhotos(content, placeAlt(content));
  const rating = heroRating(extensions); // the real rating, or null: no pill (lib/HeroRating.tsx)
  // items[0], not a find(): the <E> edit path has to name a FIXED index (LawnHero). Unpriced → no price.
  const priceFrom = services.items[0]?.priceFrom;

  return (
    <section id="top" className="bg-bg">
      {photos.length > 0 && (
        <div className="relative isolate h-[240px] overflow-hidden bg-bgSoft sm:h-[380px] lg:h-[460px]">
          <HeroPhotos photos={photos} position="object-[center_58%]" controlsClassName="right-4 top-4 lg:right-8 lg:top-8 !rounded-none [&_*]:!rounded-none" />
        </div>
      )}

      <div
        className={`mx-auto grid max-w-[1280px] gap-10 px-5 pb-14 pt-8 sm:px-8 lg:items-start lg:gap-16 lg:px-12 lg:pb-[88px] lg:pt-14 ${
          formLabel ? 'lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]' : ''
        }`}
      >
        <div className="min-w-0">
          <OfferRibbon content={content} className="mb-5" />
          {/* The rating (lib/HeroRating.tsx): only with a real rating, and the link to the business's
              reviews when there is one. */}
          {rating && (
            <p className="mb-5">
              {/* American spelling, as every other client-facing word (Xander's Q3, 2026-11-21). */}
              <RatingLink extensions={extensions} className="inline-flex items-center gap-1.5 bg-bgSoft px-3 py-[7px] text-[14px] font-bold text-ink transition-colors hover:bg-rule">
                ★ {rating.rating}{rating.count !== null && <> from {rating.count}+ neighbors</>}
              </RatingLink>
            </p>
          )}
          <h1 className="text-balance font-heading text-[46px] font-extrabold leading-[0.96] tracking-[-0.03em] text-ink sm:text-[clamp(56px,6.2vw,92px)] sm:leading-[0.95]">
            <Fit><Headline text={hero.headline} emphasis={hero.headlineEmphasis} /></Fit>
          </h1>
          {hero.sub && (
            <p className="mt-6 max-w-[50ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[19px]">
              <E p="hero.sub">{hero.sub}</E>
            </p>
          )}
          <a
            href={brand.phoneHref}
            className="mt-6 inline-flex items-center gap-2.5 font-heading text-[26px] font-extrabold tracking-[-0.015em] text-ink transition-colors hover:text-[color:var(--accent-text)] sm:text-[30px]"
          >
            <Phone size={24} weight="fill" aria-hidden="true" />
            <E p="brand.phone">{brand.phone}</E>
          </a>

          <ResponseTime content={content} tone="onLight" className="mt-3" />

          {/* The plan bar: Lawn's picker (D8) set large. Real state, not chrome. Lawn care's alone. */}
          {own && (
          <div className="hero-rise mt-9 max-w-[640px]">
            <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-inkSoft">How often?</p>
            <div role="group" aria-label="How often?" className="mt-3 grid grid-cols-3 border border-rule">
              {FREQUENCIES.map((f) => {
                const on = selected === f.key;
                return (
                  <button
                    key={f.key}
                    type="button"
                    onClick={() => setSelected(f.key)}
                    aria-pressed={on}
                    className={`min-h-[56px] min-w-0 border-l border-rule px-2 font-heading text-[17px] font-extrabold tracking-[-0.01em] transition-colors first:border-l-0 sm:min-h-[64px] sm:text-[21px] ${
                      on ? 'bg-accent text-accentFg' : 'bg-bg text-ink hover:bg-bgSoft'
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-4 border border-t-0 border-rule px-4 py-3.5 sm:px-5">
              {priceFrom ? (
                <p className="font-heading text-[20px] font-extrabold leading-none tracking-[-0.015em] text-ink">
                  <E p="services.items.0.priceFrom">{priceFrom}</E>{' '}
                  <small className="font-sans text-[14px] font-semibold tracking-normal text-inkSoft">/ visit</small>
                </p>
              ) : (
                <span className="max-sm:hidden" />
              )}
              <a
                href={`/contact?frequency=${selected}`}
                className="inline-flex shrink-0 items-center justify-center whitespace-nowrap bg-accent px-[18px] py-3 text-[15px] font-bold text-accentFg transition-[filter] hover:brightness-105 max-sm:flex-1"
              >
                See my price →
              </a>
            </div>
          </div>
          )}
        </div>

        {formLabel && (
          <div className="min-w-0 bg-bgSoft p-5 text-ink sm:p-9 [&_button]:rounded-none [&_input]:rounded-none [&_textarea]:rounded-none">
            <h2 className="font-heading text-[22px] font-extrabold leading-[1.12] tracking-[-0.02em] text-ink sm:text-[25px]">
              <E p="hero.formLabel">{formLabel}</E>
            </h2>
            <p className="mt-1.5 text-[15px] text-inkSoft"><E p="hero.formNote">{formNote(content)}</E></p>
            {own && <span className="mt-3 inline-flex bg-bg px-3 py-1.5 text-[13px] font-bold text-[color:var(--accent-text)]">Plan: {plan.label}</span>}
            <LeadForm
              key={own ? selected : 'form'}
              mode={mode}
              withMessage
              initialMessage={own ? `Mowing frequency: ${plan.label}` : undefined}
              surface="light"
              className="mt-4"
              submitLabel={<E p="hero.cta">{hero.cta}</E>}
            />
            <FormReassurance items={hero.frictionReducers} path="hero.frictionReducers" className="mt-3.5 border-t border-rule pt-3" />
          </div>
        )}
      </div>
    </section>
  );
}
