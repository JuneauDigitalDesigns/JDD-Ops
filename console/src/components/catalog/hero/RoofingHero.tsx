'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingHero — "structural / weatherproof" hero, premium pass (2026-11-09, approved mockup).
// A full-bleed photograph under a scrim that climbs from the BOTTOM (not left-to-right like
// HVAC's) so the sky stays legible — a roof needs sky. Copy sits bottom-left: the hardcoded
// kicker on a frosted panel with the emphasis-colour bar, an Archivo 800 headline up to 78px with
// the emphasis word in accent2, the sub, the accent phone button + a ghost link to /contact, and
// the squared uppercase reducer tags.
//
// The right column is the storm-damage card: the one urgent object on the page, and the hero's
// lead form (D9), so no second form is added. It is the real @jdd/ui <LeadForm> (not the
// mockup's illustrative inputs), mode plan-derived (D11) so the Retell callback keeps working.
// The card now carries the premium shadow and 6px lower corners. Buttons and tags take
// the pure-CSS hero-rise (reduced-motion → none); the H1, sub and the form card never animate.
//
// Colours: every one is a palette token — the ground is ink-panel-2, the scrim mixes ink-panel,
// the amber that used to be hardcoded is var(--accent-2) (the editable accent2 slot), greys on
// dark are on-ink-soft. The only literal rgba is the card's shadow alpha, via shadow-brand-3.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone, ArrowRight } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { isOwnTrade } from '@/lib/townLinks';
import { E } from '@/lib/editable';
import { HeroRating } from '@/lib/HeroRating';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { formNote } from '@/lib/formNote';
import { starterFormHeading } from '@/lib/starterForm';
import { HeroPhotos, heroPhotos } from '@/lib/PhotoCarousel';
import { primaryCity } from '@/lib/serviceLinks';
import { Fit } from '@/lib/fitHeading';

/** A client photo's alt when it came with none: facts only, "{business} in {city}" (never a guess at what it shows). */
const placeAlt = (c: SiteContent) => [c.brand.name, primaryCity(c)].filter(Boolean).join(' in ');

export const meta = {
  id: 'roofing-hero',
  category: 'hero',
  label: 'Roofing / Standard hero',
  consumes: ['extensions.reviewBadge', 'extensions.profiles', 'hero.formNote', 
    'brand.license', 'extensions.trustBadges',
    'hero.headline', 'hero.headlineEmphasis', 'hero.sub', 'hero.cta', 'hero.frictionReducers',
    'brand.phone', 'brand.phoneHref', 'images.hero.slides', 'finalCta.cta'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/PhotoCarousel', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/formNote', '@/lib/starterForm', '@/lib/townLinks', '@/lib/HeroRating', '@/lib/reviewLinks', '@/lib/reviewStars'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Headline with the emphasised phrase in accent2 (editable), matching `.rf-hero h1 .em`. */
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

export default function RoofingHero({ content = CONTENT }: { content?: SiteContent }) {
  const { hero, brand, images, _meta, extensions } = content;
  const slide = images.hero?.slides?.[0]?.url ?? images.hero?.portrait;
  // Every general work photo, photo 1 first (Xander 2026-11-11: more than one goes in a carousel).
  const photos = heroPhotos(content, placeAlt(content));
  // The kicker states only the client's own facts (Xander 2026-11-10, wording file section D
  // row 1): "Licensed" only with a license number, then the client's certification badges.
  // Hidden when there are none. It used to say "Licensed · Bonded · GAF Certified" to every roofer.
  const kicker = [brand.license?.trim() ? 'Licensed' : '', ...(extensions?.trustBadges ?? [])]
    .map((k) => k?.trim() ?? '')
    .filter(Boolean)
    .slice(0, 3);
  const mode = leadModeFor(_meta?.selectedPlan);
  // Roofing's own form words for a roofing client; the client's own for anyone else.
  const own = isOwnTrade(content, 'Roofing');

  return (
    <section className="relative isolate flex items-end overflow-hidden bg-inkPanel2 text-onInk lg:min-h-[660px]">
      {slide && (
        <HeroPhotos photos={photos} position="object-[center_30%]" controlsClassName="bottom-4 right-4 lg:bottom-7 lg:right-8" />
      )}
      {/* The photo controls sit bottom right (2026-12-10), so the copy and card start 88px from
          the top on desktop, the same as the bottom, and 32px on phones, instead of leaving room above. */}
      {/* Scrim climbs from the BOTTOM — sky stays visible, unlike HVAC's left-to-right scrim. */}
      <div
        className="absolute inset-0"
        aria-hidden="true"
        style={{
          background:
            'linear-gradient(180deg, color-mix(in srgb, var(--ink-panel) 22%, transparent) 0%, color-mix(in srgb, var(--ink-panel) 6%, transparent) 32%, ' +
            'color-mix(in srgb, var(--ink-panel) 84%, transparent) 74%, color-mix(in srgb, var(--ink-panel) 96%, transparent) 100%)',
        }}
      />

      <div className="relative mx-auto grid w-full max-w-[1120px] grid-cols-1 gap-8 px-5 pb-12 pt-8 max-lg:pb-[76px] sm:px-6 lg:grid-cols-[1fr_360px] lg:items-end lg:gap-12 lg:pb-[88px] lg:pt-[88px]">
        <div className="min-w-0 max-w-[680px]">
          {kicker.length > 0 && (
            <span className="inline-flex items-center border-l-[3px] border-[color:var(--accent-2)] py-2 pl-[11px] pr-3 text-[12px] font-bold uppercase tracking-[0.2em] text-[color:var(--accent-2)] backdrop-blur-[6px]" style={{ background: 'color-mix(in srgb, var(--ink-panel) 55%, transparent)' }}>
              {kicker.join(' · ')}
            </span>
          )}

          <h1 className="mt-[22px] text-balance font-heading text-[46px] font-extrabold leading-[0.94] tracking-[-0.026em] text-onInk sm:text-[clamp(52px,7.6vw,108px)]"><Fit ch={12}>
            <Headline text={hero.headline} emphasis={hero.headlineEmphasis} />
          </Fit></h1>

          {hero.sub && (
            <p className="mt-5 max-w-[48ch] text-[17px] leading-[1.6] text-onInkSoft sm:text-[19px]">
              <E p="hero.sub">{hero.sub}</E>
            </p>
          )}

          <div className="hero-rise mt-[30px] flex flex-wrap gap-3">
            <a
              href={brand.phoneHref}
              className="inline-flex items-center gap-[10px] max-sm:w-full max-sm:justify-center rounded-[4px] bg-accent px-[22px] py-[14px] font-heading text-[18px] font-extrabold tracking-[-0.01em] text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98]"
              style={{ boxShadow: '0 10px 24px -8px color-mix(in srgb, var(--accent) 55%, transparent)' }}
            >
              <Phone size={20} weight="fill" aria-hidden="true" />
              <E p="brand.phone">{brand.phone}</E>
            </a>
            <a
              href="/contact"
              className="inline-flex items-center gap-2 max-sm:w-full max-sm:justify-center rounded-[4px] border-2 border-[color:color-mix(in_srgb,var(--on-ink)_40%,transparent)] px-[22px] py-[14px] text-[16px] font-bold text-onInk transition-[color,border-color,transform] hover:-translate-y-0.5 hover:border-accent hover:text-accent active:scale-[0.98]"
            >
              <E p="hero.cta">{hero.cta}</E>
              <ArrowRight size={16} weight="bold" aria-hidden="true" />
            </a>
          </div>

          <HeroRating extensions={extensions} tone="onInk" className="hero-rise mt-6" />

          {hero.frictionReducers.length > 0 && (
            <div className="hero-rise mt-[26px] flex flex-wrap gap-2" style={{ animationDelay: '.08s' }}>
              {hero.frictionReducers.map((f, i) => (
                <span
                  key={f}
                  className="border border-[color:color-mix(in_srgb,var(--on-ink)_22%,transparent)] px-3 py-[7px] text-[12.5px] font-bold uppercase tracking-[0.08em] text-onInkSoft"
                >
                  <E p={`hero.frictionReducers.${i}`}>{f}</E>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Storm-damage card — the one urgent object on the page, and the hero's lead form. */}
        <div
          className="shadow-brand-3 relative z-[1] rounded-b-[6px] border-t-4 border-[color:var(--accent-2)] bg-bg p-[22px] text-ink sm:p-[26px]"
        >
          <div className="font-heading text-[20px] font-extrabold tracking-[-0.024em] text-ink sm:text-[22px]">{mode === 'email' || !own ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : <>Storm damage?</>}</div>
          <p className="mt-[9px] text-[14px] leading-[1.55] text-inkSoft">
            <E p="hero.formNote">{formNote(content)}</E>
          </p>
          <LeadForm
            mode={mode}
            surface="light"
            layout="stack"
            className="mt-4 border-t border-rule pt-4"
            submitLabel={own ? 'Book an inspection' : <E p="finalCta.cta">{content.finalCta.cta}</E>}
          />
        </div>
      </div>
    </section>
  );
}
