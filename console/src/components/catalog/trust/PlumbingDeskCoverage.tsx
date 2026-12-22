'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingDeskCoverage — Plumbing Front desk (canvas approved 2026-11-28). Plumbing Standard's
// coverage words, centred in the page's column: "Coverage", then "Someone answers, every hour of"
// with "24/7" set large only when the client's own hours say 24/7 (lib/openAllHours.ts), otherwise
// the heading is "Areas we serve" (Xander, 2026-11-14). The line, the towns in two columns split by
// hairlines (a town with a page of its own links to it), then the phone. Hidden with no towns.
// Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { TravelDistance } from '@/lib/ClientFacts';
import { openAllHours } from '@/lib/openAllHours';
import { areaRefs, areaHref } from '@/lib/townLinks';

export const meta = {
  id: 'plumbing-desk-coverage',
  category: 'trust',
  label: 'Plumbing / Front desk coverage',
  consumes: ['extensions.serviceRadiusMiles', 'extensions.serviceArea', 'extensions.hours', 'areaPages', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/ClientFacts', '@phosphor-icons/react', '@/lib/editable', '@/lib/openAllHours', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Plumbing Standard's words (PlumbingTrust), word for word. */
export const COVERAGE_WORDS = {
  eyebrow: 'Coverage',
  allHours: 'Someone answers, every hour of',
  allHoursFigure: '24/7',
  areas: 'Areas we serve',
  notListed: "Not on the list? Call. We'll tell you straight whether we can get to you.",
} as const;

export default function PlumbingDeskCoverage({ content = CONTENT }: { content?: SiteContent }) {
  const towns = content.extensions.serviceArea ?? [];
  if (!towns.length) return null;
  const { brand } = content;
  const allHours = openAllHours(content.extensions.hours);
  const pages = areaRefs(content);
  const pageFor = (town: string) => pages.find((a) => a.town.trim().toLowerCase() === town.trim().toLowerCase());
  const heading = 'text-balance font-heading text-[29px] font-extrabold leading-[1.08] tracking-[-0.025em] text-ink sm:text-[clamp(32px,3.2vw,46px)]';

  return (
    <section className="bg-bg px-5 pt-[72px] sm:px-6 lg:pt-[112px]">
      <div className="mx-auto grid max-w-[760px] justify-items-center gap-4 text-center">
        <span className="block h-1 w-11 rounded-full bg-accent" aria-hidden="true" />
        <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">{COVERAGE_WORDS.eyebrow}</p>
        {allHours ? (
          <>
            <h2 className={heading}>{COVERAGE_WORDS.allHours}</h2>
            <p className="font-heading text-[80px] font-extrabold leading-[0.9] tracking-[-0.045em] text-[color:var(--accent-text)] sm:text-[120px]">
              {COVERAGE_WORDS.allHoursFigure}
            </p>
          </>
        ) : (
          <h2 className={heading}>{COVERAGE_WORDS.areas}</h2>
        )}
        <TravelDistance content={content} className="mt-2" />
        <p className="mt-2 max-w-[46ch] text-[17px] leading-[1.55] text-inkSoft sm:text-[19px]">{COVERAGE_WORDS.notListed}</p>

        <ul className="mt-7 grid w-full border-b border-rule sm:grid-cols-2 sm:gap-x-11 sm:border-b-0">
          {towns.map((town, i) => {
            const page = pageFor(town);
            const cls = 'block py-3.5 text-[18px] font-semibold text-ink sm:text-[19px]';
            return (
              <li key={town} className="min-w-0 border-t border-rule sm:border-b sm:border-t-0 sm:[&:nth-child(-n+2)]:border-t">
                {page ? (
                  <a href={areaHref(page.slug)} className={`${cls} transition-colors hover:text-[color:var(--accent-text)]`}>
                    <E p={`extensions.serviceArea.${i}`}>{town}</E>
                  </a>
                ) : (
                  <span className={cls}><E p={`extensions.serviceArea.${i}`}>{town}</E></span>
                )}
              </li>
            );
          })}
        </ul>

        {brand.phoneHref && brand.phone && (
          <a href={brand.phoneHref} className="mt-6 inline-flex items-center gap-3 font-heading text-[24px] font-extrabold tracking-[-0.02em] text-ink transition-colors hover:text-[color:var(--accent-text)] sm:text-[30px]">
            <Phone size={24} weight="fill" className="text-accent" aria-hidden="true" />
            <E p="brand.phone">{brand.phone}</E>
          </a>
        )}
      </div>
    </section>
  );
}
