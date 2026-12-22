'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingHero — "a plumbing emergency is a dispatch problem" hero, premium pass (2026-11-09,
// approved mockup). Still a SPLIT PANEL, not a photo with a scrim: the deep-navy left holds the
// headline (emphasis in the editable accent2 light blue), the sub and the
// reducer pills; the right column is the photo under a navy colour wash with the seam gradient,
// and the INTAKE CARD sits on it, beside the copy. On a phone the card follows the copy, with the
// photo behind it fading in from the panel above.
//
// The intake card is the hero's lead form: a real <LeadForm> (plan-derived mode, D11/D9 — same
// reasoning as RoofingHero's storm-damage card), always mounted, with its own fixed title and
// "Get a callback now" label, not the mockup's two-bare-input illustration.
//
// The original mockup's live-dispatch pill read "3 trucks out now · next slot today 2:40pm" — a
// specific fleet count and a specific time. Shipped verbatim that becomes a fabricated operational
// claim on every client's site regardless of their actual fleet size (PLAN D4: never invent a fact
// about the business). Its replacement, a fixed "Taking calls now" badge with a live dot, made the
// same kind of claim on every site, so it went too (Xander, 2026-11-27): the hero opens on the headline.
//
// LCP: the H1 and sub never animate; the reducer pills take the pure-CSS hero-rise. The form
// card does not fade in: a form should be usable the moment it is seen.
// Colours: every one is a palette token (ink-panel-2, on-ink, accent, accent-2). Shadow alphas are
// mixes of ink-panel. Fixed design, no skin.
//
// Visual upgrade (Xander, 2026-11-21, canvas "Plumbing template visual upgrade"): the headline and
// sub set larger, the reducer pills outlined. The form, its fields and its words are unchanged.
//
// Own-proof restyle (Xander approved the canvas "Split panel template mockup: built on the business's own
// proof", 2026-12-20): the headline in one colour, 12px corners on the reassurances and the
// intake card, and no shadow under the card. The photos, the rating, the form, its heading and the
// call link are unchanged.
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

/** A client photo's alt when it came with none: facts only, "{business} in {city}" (never a guess at what it shows). */
const placeAlt = (c: SiteContent) => [c.brand.name, primaryCity(c)].filter(Boolean).join(' in ');

export const meta = {
  id: 'plumbing-hero',
  category: 'hero',
  label: 'Plumbing / Split intake hero',
  consumes: ['extensions.offerBadge', 'extensions.responseTime', 'extensions.reviewBadge', 'extensions.profiles', 'hero.formNote', 'hero.headline', 'hero.sub', 'hero.frictionReducers', 'brand.phone', 'brand.phoneHref', 'images.hero.slides'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/fitHeading', '@/lib/PhotoCarousel', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/formNote', '@/lib/starterForm', '@/lib/HeroRating', '@/lib/reviewLinks', '@/lib/reviewStars'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** The headline, in one colour (own-proof restyle, 2026-12-20). */
function Headline({ text }: { text: string }) {
  return <>{text}</>;
}

export default function PlumbingHero({ content = CONTENT }: { content?: SiteContent }) {
  const { hero, brand, images, _meta, extensions } = content;
  const slide = images.hero?.slides?.[0]?.url ?? images.hero?.portrait;
  // Every general work photo, photo 1 first (Xander 2026-11-11: more than one goes in a carousel).
  const photos = heroPhotos(content, placeAlt(content));
  const mode = leadModeFor(_meta?.selectedPlan);

  return (
    <header className="grid grid-cols-1 bg-inkPanel2 text-onInk lg:min-h-[640px] lg:grid-cols-[1.02fr_0.98fr]">
      <div className="flex items-center px-5 pb-10 pt-14 sm:px-6 lg:py-[88px] lg:pl-0 lg:pr-14">
        <div className="w-full max-w-[560px] lg:ml-auto lg:pl-6">
          <OfferRibbon content={content} className="mb-5 rounded-[12px]" />
          <HeroRating extensions={extensions} tone="onInk" className="hero-rise mb-5" />
          <h1 className="text-balance font-heading text-[44px] font-extrabold leading-[0.98] tracking-[-0.025em] text-onInk sm:text-[clamp(48px,6.4vw,92px)]">
            <Fit><Headline text={hero.headline} /></Fit>
          </h1>

          {hero.sub && (
            <p className="mt-6 max-w-[46ch] text-[17px] leading-[1.6] text-onInkSoft sm:text-[clamp(17px,1.4vw,19.5px)]">
              <E p="hero.sub">{hero.sub}</E>
            </p>
          )}

          {hero.frictionReducers.length > 0 && (
            <div className="hero-rise mt-[30px] flex flex-wrap gap-2">
              {hero.frictionReducers.map((f, i) => (
                <span
                  key={f}
                  className="flex items-center gap-[7px] rounded-[12px] border px-[14px] py-2 text-[13.5px] font-bold leading-[1.2] text-onInk"
                  style={{ borderColor: 'color-mix(in srgb, var(--on-ink) 18%, transparent)' }}
                >
                  <E p={`hero.frictionReducers.${i}`}>{f}</E>
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Photo column: the intake card sits on it, beside the copy (after it on a phone). */}
      <div className="relative grid items-center justify-items-start overflow-hidden px-5 pb-12 max-sm:pb-[76px] sm:px-6 lg:min-h-[300px] lg:justify-items-center lg:py-14 lg:pl-10 lg:pr-6">
        {slide && (
          <>
            <HeroPhotos photos={photos} controlsClassName="bottom-3 right-4 lg:bottom-5 lg:right-6 max-sm:right-auto max-sm:left-1/2 max-sm:-translate-x-1/2" />
            {/* Navy wash: one grade for any client photo (colour blend of accent2). */}
            <div className="absolute inset-0 bg-accent opacity-40 mix-blend-color" aria-hidden="true" />
            {/* Seam: the panel runs into the photo. Top-down on a phone, left-to-right on desktop. */}
            <div
              className="absolute inset-0 lg:hidden"
              aria-hidden="true"
              style={{ background: 'linear-gradient(180deg, var(--ink-panel-2), transparent 45%, color-mix(in srgb, var(--ink-panel-2) 70%, transparent))' }}
            />
            <div
              className="absolute inset-0 hidden lg:block"
              aria-hidden="true"
              style={{ background: 'linear-gradient(90deg, var(--ink-panel-2), transparent 42%)' }}
            />
          </>
        )}

        {/* The intake card — the hero's lead form. */}
        <div
          className="relative z-[3] w-full rounded-[12px] bg-bg p-[22px] text-ink sm:max-w-[560px] sm:p-[26px] lg:max-w-[440px]"
        >
          <div className="font-heading text-[20px] font-extrabold leading-[1.15] tracking-[-0.02em] text-ink">{mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : <>What&apos;s going on?</>}</div>
          <p className="mt-1.5 text-[13.5px] leading-[1.5] text-inkSoft"><E p="hero.formNote">{formNote(content)}</E></p>
          <LeadForm mode={mode} surface="light" className="mt-3.5" submitLabel="Get a callback now" />
          <a href={brand.phoneHref} className="mt-3 flex items-center justify-center gap-1.5 text-[13.5px] font-semibold text-inkSoft transition-colors hover:text-ink">
            <Phone size={14} weight="fill" className="text-accent" aria-hidden="true" />
            Or call <E p="brand.phone">{brand.phone}</E>
          </a>
          <ResponseTime content={content} tone="onLight" className="mx-auto mt-2.5" />
        </div>
      </div>
    </header>
  );
}
