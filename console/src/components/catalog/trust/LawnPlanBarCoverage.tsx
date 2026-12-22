'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnPlanBarCoverage — Lawn Plan bar (canvas approved 2026-11-28). Three columns split by thin
// lines: Lawn's own coverage heading and the phone, then the towns as rows in two columns, each a link
// to its town page when the site has one. Reads extensions.serviceArea; empty, nothing drawn. The
// words are LawnTrust's, already approved ("Neighborhoods" per Xander's Q3, 2026-11-21).
// ─────────────────────────────────────────────────────────────────────────────
import { ArrowRight } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { TravelDistance } from '@/lib/ClientFacts';
import { areaRefs, areaHref, isOwnTrade } from '@/lib/townLinks';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'lawn-planbar-coverage',
  category: 'trust',
  label: 'Lawn / Plan bar coverage',
  consumes: ['extensions.serviceRadiusMiles', 'extensions.serviceArea', 'areaPages', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/fitHeading', '@phosphor-icons/react', '@/lib/editable', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** `title` is lawn care's own; `anyTrade` is for a client in another trade (approved by Xander, 2026-12-04). */
export const COVERAGE_WORDS = { eyebrow: 'Coverage', title: 'Neighborhoods we mow every week.', anyTrade: 'Neighborhoods we serve.' } as const;

export default function LawnPlanBarCoverage({ content = CONTENT }: { content?: SiteContent }) {
  const towns = content.extensions.serviceArea ?? [];
  if (!towns.length) return null;
  const { brand } = content;
  const pages = areaRefs(content);
  const pageFor = (town: string) => pages.find((a) => a.town.trim().toLowerCase() === town.trim().toLowerCase());

  return (
    <section className="border-t border-rule bg-bg">
      <div className="mx-auto grid max-w-[1280px] px-5 sm:px-8 lg:grid-cols-3 lg:px-12">
        <div className="min-w-0 py-14 lg:py-[88px] lg:pr-10">
          <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-[color:var(--accent-text)]">{COVERAGE_WORDS.eyebrow}</p>
          <h2 className="mt-4 font-heading text-[clamp(34px,3.6vw,52px)] font-extrabold leading-[1] tracking-[-0.025em] text-ink"><Fit ch={14}>
            {isOwnTrade(content, 'Lawn Care') ? COVERAGE_WORDS.title : COVERAGE_WORDS.anyTrade}
          </Fit></h2>
          <TravelDistance content={content} className="mt-5" />
          {brand.phoneHref && brand.phone && (
            <a href={brand.phoneHref} className="mt-7 inline-block font-heading text-[26px] font-extrabold tracking-[-0.015em] text-[color:var(--accent-text)] lg:text-[28px]">
              <E p="brand.phone">{brand.phone}</E>
            </a>
          )}
        </div>
        <ul className="min-w-0 pb-14 sm:columns-2 sm:gap-x-10 sm:[column-rule:1px_solid_var(--rule)] lg:col-span-2 lg:border-l lg:border-rule lg:py-[88px] lg:pl-10">
          {towns.map((town, i) => {
            const page = pageFor(town);
            const cls = 'flex items-center justify-between gap-4 border-b border-rule py-4 font-heading text-[19px] font-bold tracking-[-0.01em] text-ink lg:text-[21px]';
            return (
              <li key={town} className="break-inside-avoid">
                {page ? (
                  <a href={areaHref(page.slug)} className={`${cls} transition-colors hover:text-[color:var(--accent-text)]`}>
                    <E p={`extensions.serviceArea.${i}`}>{town}</E>
                    <ArrowRight size={18} weight="bold" aria-hidden="true" className="shrink-0" />
                  </a>
                ) : (
                  <span className={cls}><E p={`extensions.serviceArea.${i}`}>{town}</E></span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
