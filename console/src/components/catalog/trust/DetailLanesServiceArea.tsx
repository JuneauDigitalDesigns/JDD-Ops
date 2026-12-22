'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailLanesServiceArea — the Car detailing Lanes service area (Xander approved the canvas "Car
// detailing Lanes template mockup" on 2026-11-28): the soft band, the radius heading, the towns set
// large in one run (each a link to its town page when the site has one), then under a hairline the
// line and the phone set large.
//
// The words are DetailTrust's, approved word for word: "Mobile radius" / "Service area", "We come to
// you, {radius} miles out from the studio." / "Serving the whole area, studio or mobile.", and
// "Outside the ring? Call and ask." / "Not on the list? Call and ask. We'll tell you straight whether
// we can get to you.". No radius given: the generic words (PLAN D5/D15, a mileage is never invented).
// Hidden with no towns. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { AREA_WORDS, areasIndex, isOwnTrade } from '@/lib/townLinks';
import { TravelDistance } from '@/lib/ClientFacts';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'detail-lanes-service-area',
  category: 'trust',
  label: 'Car Detailing Lanes / Service area',
  consumes: ['extensions.serviceArea', 'extensions.serviceRadiusMiles', 'areaPages', 'brand.address', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/fitHeading', '@phosphor-icons/react', '@/lib/editable', '@/lib/townLinks', '@/lib/serviceLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function DetailLanesServiceArea({ content = CONTENT }: { content?: SiteContent }) {
  const towns = content.extensions.serviceArea ?? [];
  const radius = content.extensions.serviceRadiusMiles?.trim();
  // The studio and its ring are a detailer's words. Any other trade gets the plain heading and the
  // distance every template shows (2026-12-22, when the miles question went to every trade).
  const own = isOwnTrade(content, 'Car Detailing');
  const { brand } = content;
  if (!towns.length) return null;
  const links = areasIndex(content);
  const hrefFor = (town: string) => links.find((l) => l.town === town)?.href ?? null;

  return (
    <section id="areas" className="bg-bgSoft py-16 sm:py-[112px]">
      <div className="mx-auto max-w-[1248px] px-5 sm:px-8 lg:px-12">
        <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
          {own && radius ? 'Mobile radius' : 'Service area'}
        </p>
        <h2 className="mt-4 text-balance font-heading text-[clamp(32px,3.2vw,46px)] font-bold leading-[1.08] tracking-[-0.03em] text-ink"><Fit ch={22}>
          {!own ? AREA_WORDS.areasWeServe : radius ? (
            <>
              We come to you, <E p="extensions.serviceRadiusMiles">{radius}</E> miles out from the studio.
            </>
          ) : (
            'Serving the whole area, studio or mobile.'
          )}
        </Fit></h2>
        {!own && <TravelDistance content={content} className="mt-4" />}
        <ul className="mt-9 flex flex-wrap gap-x-10 gap-y-3 sm:mt-11">
          {towns.map((town, i) => {
            const href = hrefFor(town);
            return (
              <li key={town} className="font-heading text-[21px] font-semibold tracking-[-0.015em] text-ink sm:text-[25px]">
                {href ? (
                  <a href={href} className="transition-colors hover:text-[color:var(--accent-text)]">
                    <E p={`extensions.serviceArea.${i}`}>{town}</E>
                  </a>
                ) : (
                  <E p={`extensions.serviceArea.${i}`}>{town}</E>
                )}
              </li>
            );
          })}
        </ul>
        <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-rule pt-8 sm:mt-12">
          <p className="text-[18px] leading-[1.55] text-inkSoft sm:text-[19px]">
            {own && radius
              ? 'Outside the ring? Call and ask.'
              : "Not on the list? Call and ask. We'll tell you straight whether we can get to you."}
          </p>
          {brand.phoneHref && brand.phone && (
            <a
              href={brand.phoneHref}
              className="inline-flex items-center gap-2.5 font-heading text-[26px] font-bold tracking-[-0.02em] text-[color:var(--accent-text)] transition-opacity hover:opacity-80 sm:text-[30px]"
            >
              <Phone size={22} weight="fill" aria-hidden="true" />
              <E p="brand.phone">{brand.phone}</E>
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
