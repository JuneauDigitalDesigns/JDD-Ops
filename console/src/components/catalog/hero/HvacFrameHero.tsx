'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFrameHero — the HVAC Full frame hero (Xander approved the canvas "HVAC Full frame template
// mockup" on 2026-11-28). The client's photo fills the first screen; the eyebrow, headline (emphasis
// in accent2), sub, the two buttons and the licence line sit on a SOLID block anchored to the photo's
// lower-left corner. No gradient over the photo, no drawn shapes.
//
// THE LEAD FORM (operator decision 2026-11-09: every hero carries one), the same <LeadForm> and props
// as every hero:
//   1280 and wider   the rail (lib/FrameRail.tsx): the form rides down the right of the page
//   1024 to 1279     a card in the hero, over the photo's right side
//   phones/tablets   the card under the headline block, pulled up over the join
// Several hero photos are a carousel (Xander 2026-11-11); its controls sit at the photo's lower right.
// Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone, ArrowRight } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { isInsured } from '@/lib/insured';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { starterFormHeading } from '@/lib/starterForm';
import { formNote } from '@/lib/formNote';
import { HeroPhotos, heroPhotos } from '@/lib/PhotoCarousel';
import { primaryCity } from '@/lib/serviceLinks';
import { FrameRail } from '@/lib/FrameRail';

/** A client photo's alt when it came with none: facts only, "{business} in {city}". */
const placeAlt = (c: SiteContent) => [c.brand.name, primaryCity(c)].filter(Boolean).join(' in ');

export const meta = {
  id: 'hvac-frame-hero',
  category: 'hero',
  label: 'HVAC Full frame / Hero',
  consumes: [
    'hero.eyebrow', 'hero.headline', 'hero.headlineEmphasis', 'hero.sub', 'hero.cta', 'hero.formLabel', 'hero.formNote',
    'brand.phone', 'brand.phoneHref', 'brand.license', 'extensions.insured', 'images.hero.slides',
    'services.items', 'about.pillars', 'extensions.reviewBadge', 'extensions.profiles', 'extensions.serviceArea',
  ],
  sharedDeps: ['@/lib/FrameRail', '@/lib/PhotoCarousel', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/starterForm', '@/lib/formNote', '@/lib/insured', '@/lib/ReviewCardLink', '@/lib/reviewLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Headline with the emphasised phrase in accent2, legible on the solid block. */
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

export default function HvacFrameHero({ content = CONTENT }: { content?: SiteContent }) {
  const { hero, brand, _meta } = content;
  const photos = heroPhotos(content, placeAlt(content));
  const mode = leadModeFor(_meta?.selectedPlan);
  // On Starter the heading defaults to "Tell us what you need" and stays editable (lib/starterForm.ts).
  const formLabel = mode === 'email' ? starterFormHeading(content) : hero.formLabel?.trim();
  const license = brand.license?.trim();

  return (
    <section
      id="top"
      data-frame-top=""
      data-frame-panel="hero"
      className="relative isolate flex flex-col bg-inkPanel text-onInk xl:z-30 lg:block lg:min-h-[820px] xl:min-h-[860px]"
    >
      <div className="relative h-[440px] overflow-hidden sm:h-[520px] lg:absolute lg:inset-0 lg:h-auto">
        {photos.length > 0 && (
          <HeroPhotos photos={photos} position="object-[60%_50%]" controlsClassName="bottom-4 right-4 lg:bottom-8 lg:right-10 xl:right-[460px]" />
        )}
      </div>

      <div className="relative z-[2] bg-inkPanel px-5 pb-12 pt-8 sm:px-6 lg:absolute lg:bottom-12 lg:left-12 lg:max-w-[calc(100%-540px)] lg:rounded-[6px] lg:p-11 xl:max-w-[640px]">
        {hero.eyebrow && (
          <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-[color:var(--accent-2)]">
            <E p="hero.eyebrow">{hero.eyebrow}</E>
          </p>
        )}
        <h1 className="mt-4 font-heading text-[42px] font-bold leading-[0.98] tracking-[-0.03em] text-onInk sm:text-[clamp(44px,5vw,72px)]">
          <Headline text={hero.headline} emphasis={hero.headlineEmphasis} />
        </h1>
        {hero.sub && (
          <p className="mt-5 max-w-[46ch] text-[17px] leading-[1.6] text-onInkSoft sm:text-[18px]">
            <E p="hero.sub">{hero.sub}</E>
          </p>
        )}
        <div className="mt-8 flex flex-wrap gap-3">
          <a
            href="/contact"
            className="inline-flex min-h-[54px] w-full items-center justify-center gap-2 rounded-[12px] bg-accent px-6 text-[16px] font-semibold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98] sm:w-auto"
          >
            <E p="hero.cta">{hero.cta}</E>
            <ArrowRight size={16} weight="bold" aria-hidden="true" />
          </a>
          <a
            href={brand.phoneHref}
            className="inline-flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-[12px] border-[1.5px] border-[color:color-mix(in_srgb,var(--on-ink)_70%,transparent)] px-6 text-[16px] font-semibold text-onInk transition-colors hover:border-onInk sm:w-auto"
          >
            <Phone size={18} weight="fill" aria-hidden="true" />
            Call <E p="brand.phone">{brand.phone}</E>
          </a>
        </div>
        {license && (
          <p className="mt-5 text-[13px] font-medium text-onInkSoft">
            {/* "& insured" only for a client marked insured (lib/insured.ts, 2026-11-14). */}
            {isInsured(content) ? 'Licensed & insured' : 'Licensed'} · <E p="brand.license">{license}</E>
          </p>
        )}
      </div>

      {/* Below 1280: the hero's form as a card. From 1280 the rail carries it. */}
      {formLabel && (
        <div className="shadow-brand-3 relative z-[3] mx-4 -mt-6 mb-10 rounded-[18px] bg-bg p-6 text-ink sm:mx-6 lg:absolute lg:right-10 lg:top-[150px] lg:m-0 lg:w-[380px] xl:hidden">
          <h2 className="font-heading text-[20px] font-bold leading-[1.2] tracking-[-0.01em] text-ink">
            <E p="hero.formLabel">{formLabel}</E>
          </h2>
          <p className="mt-1.5 text-[13.5px] text-inkSoft"><E p="hero.formNote">{formNote(content)}</E></p>
          <LeadForm mode={mode} surface="light" className="mt-3.5" submitLabel={<E p="hero.cta">{hero.cta}</E>} />
        </div>
      )}

      <FrameRail content={content} />
    </section>
  );
}
