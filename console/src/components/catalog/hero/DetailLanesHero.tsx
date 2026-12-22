'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailLanesHero — the Car detailing Lanes hero (Xander approved the canvas "Car detailing Lanes
// template mockup" on 2026-11-28). Everything on the white: on the left the eyebrow, the headline
// (its emphasis in the accent), the sub, the call button and "See packages", and under a hairline the
// shared lead form straight on the ground, with no card. On the right the first three services that
// have a photo, stacked as wide photos, each with its name, its starting price (only when the client
// gave one) and "Details" when it has its own page; the whole row is the link. Nothing is printed on a
// photo. With no service photo at all, the right column is the first hero photo.
//
// "See packages" goes to /services, as DetailHero's (PLAN D16, the allowlisted browse action). The
// form's title is hero.formLabel; an EMPTY label switches it off for a site (the hero form rule,
// operator decision 2026-11-09). On a phone the column order is the headline, the buttons (full
// width), the form, then the services.
//
// LCP: the first photo is the priority image; the H1 never animates. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone, ArrowRight } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { OfferRibbon, ResponseTime } from '@/lib/ClientFacts';
import { HeroRating } from '@/lib/HeroRating';
import { CoverImage } from '@/lib/CoverImage';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { starterFormHeading } from '@/lib/starterForm';
import { primaryCity, serviceRefs } from '@/lib/serviceLinks';
import { Fit } from '@/lib/fitHeading';

/** A client photo's alt when it came with none: facts only, "{business} in {city}". */
const placeAlt = (c: SiteContent) => [c.brand.name, primaryCity(c)].filter(Boolean).join(' in ');

export const meta = {
  id: 'detail-lanes-hero',
  category: 'hero',
  label: 'Car Detailing Lanes / Hero with service photos',
  consumes: ['extensions.offerBadge', 'extensions.responseTime', 'extensions.reviewBadge', 'extensions.profiles', 'hero.eyebrow', 'hero.headline', 'hero.headlineEmphasis', 'hero.sub', 'hero.cta', 'hero.formLabel', 'hero.frictionReducers', 'brand.phone', 'brand.phoneHref', 'images.hero.slides', 'services.items', 'servicePages'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/fitHeading', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/starterForm', '@/lib/serviceLinks', '@/lib/HeroRating', '@/lib/reviewLinks', '@/lib/reviewStars'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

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

export default function DetailLanesHero({ content = CONTENT }: { content?: SiteContent }) {
  const { hero, brand, images, services, _meta, extensions } = content;
  const mode = leadModeFor(_meta?.selectedPlan);
  // On Starter the heading defaults to "Tell us what you need" and stays editable (lib/starterForm.ts).
  const formLabel = mode === 'email' ? starterFormHeading(content) : hero.formLabel?.trim();
  const lanes = serviceRefs(content).filter((r) => services.items[r.index]?.image?.url).slice(0, 3);
  const slide = images.hero?.slides?.[0];
  const fallback = slide?.url ?? images.hero?.portrait;

  return (
    <section className="bg-bg pb-16 pt-10 sm:pb-[104px] sm:pt-[72px]">
      <div className="mx-auto grid max-w-[1248px] items-start gap-14 px-5 sm:px-8 lg:grid-cols-2 lg:gap-[72px] lg:px-12">
        <div className="min-w-0">
          <OfferRibbon content={content} className="mb-5 rounded-[4px]" />
          {hero.eyebrow?.trim() && (
            <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
              <E p="hero.eyebrow">{hero.eyebrow}</E>
            </p>
          )}
          <h1 className="mt-5 text-balance font-heading text-[40px] font-bold leading-[1.04] tracking-[-0.03em] text-ink sm:mt-6 sm:text-[clamp(46px,4.6vw,68px)]">
            <Fit><Headline text={hero.headline} emphasis={hero.headlineEmphasis} /></Fit>
          </h1>
          {hero.sub && (
            <p className="mt-6 max-w-[54ch] text-[18px] leading-[1.6] text-inkSoft sm:text-[19px]">
              <E p="hero.sub">{hero.sub}</E>
            </p>
          )}
          <div className="hero-rise mt-8 flex flex-wrap gap-3">
            <a
              href={brand.phoneHref}
              className="inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-[4px] bg-accent px-6 text-[17px] font-semibold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.98] sm:w-auto"
            >
              <Phone size={19} weight="fill" aria-hidden="true" />
              <E p="brand.phone">{brand.phone}</E>
            </a>
            <a
              href="/services"
              className="inline-flex min-h-[56px] w-full items-center justify-center gap-2 rounded-[4px] border-2 border-ink px-6 text-[17px] font-semibold text-ink transition-[color,border-color,transform] hover:-translate-y-0.5 hover:border-accent hover:text-[color:var(--accent-text)] active:scale-[0.98] sm:w-auto"
            >
              See packages
              <ArrowRight size={16} weight="bold" aria-hidden="true" />
            </a>
          </div>
          <ResponseTime content={content} tone="onLight" className="mt-4" />
          <HeroRating extensions={extensions} tone="onLight" className="mt-6" />
          {hero.frictionReducers.length > 0 && (
            <ul className="hero-rise mt-7 flex flex-wrap gap-x-7 gap-y-2" style={{ animationDelay: '.08s' }}>
              {hero.frictionReducers.map((f, i) => (
                <li key={f} className="text-[13px] font-semibold uppercase tracking-[0.12em] text-inkSoft">
                  <E p={`hero.frictionReducers.${i}`}>{f}</E>
                </li>
              ))}
            </ul>
          )}
          {formLabel && (
            <div className="mt-11 border-t border-rule pt-9">
              <h2 className="font-heading text-[22px] font-bold tracking-[-0.02em] text-ink">
                <E p="hero.formLabel">{formLabel}</E>
              </h2>
              <LeadForm mode={mode} surface="light" className="mt-4" submitLabel={<E p="hero.cta">{hero.cta}</E>} />
            </div>
          )}
        </div>

        <div className="grid min-w-0 gap-7">
          {lanes.length > 0
            ? lanes.map((r, k) => {
                const item = services.items[r.index];
                const Row = r.href ? 'a' : 'div';
                return (
                  <Row key={r.slug} {...(r.href ? { href: r.href } : {})} className="group block">
                    <span className="relative isolate block aspect-[16/8] overflow-hidden rounded-[4px] bg-bgSoft sm:aspect-[16/7]">
                      <CoverImage
                        url={item.image!.url}
                        alt={item.image?.alt || item.t}
                        sizes="(min-width: 1248px) 552px, (min-width: 1024px) 45vw, 100vw"
                        {...(k === 0 ? { priority: true } : {})}
                      />
                    </span>
                    <span className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-rule py-4">
                      <span className="font-heading text-[21px] font-bold tracking-[-0.02em] text-ink transition-colors group-hover:text-[color:var(--accent-text)]">
                        <E p={`services.items.${r.index}.t`}>{item.t}</E>
                      </span>
                      <span className="flex items-baseline gap-3 text-[15px] font-medium text-inkSoft">
                        {item.priceFrom?.trim() && (
                          <span>starting at <E p={`services.items.${r.index}.priceFrom`}>{item.priceFrom}</E></span>
                        )}
                        {r.href && <span className="font-semibold text-[color:var(--accent-text)]">Details <span aria-hidden="true">→</span></span>}
                      </span>
                    </span>
                  </Row>
                );
              })
            : fallback && (
                <div className="relative isolate aspect-[4/5] overflow-hidden rounded-[4px] bg-bgSoft lg:aspect-auto lg:min-h-[640px]">
                  <CoverImage url={fallback} alt={slide?.alt || placeAlt(content)} sizes="(min-width: 1024px) 50vw, 100vw" priority avif />
                </div>
              )}
        </div>
      </div>
    </section>
  );
}
