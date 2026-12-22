'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFrameServiceArea — the HVAC Full frame service area (Xander approved the canvas "HVAC Full
// frame template mockup" on 2026-11-28). The client's towns set large on the soft band, each linked
// to its town page when the site has one (lib/townLinks.ts areasIndex), then "Not on the list? Call
// and ask." and the phone. The towns stay in the left of a wide desktop, clear of the form rail,
// which shows the first towns while this is in view. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { TravelDistance } from '@/lib/ClientFacts';
import { AREA_WORDS, areasIndex } from '@/lib/townLinks';

export const meta = {
  id: 'hvac-frame-service-area',
  category: 'trust',
  label: 'HVAC Full frame / Service area',
  consumes: ['extensions.serviceRadiusMiles', 'extensions.serviceArea', 'areaPages', 'brand.address', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/editable', '@/lib/townLinks', '@/lib/serviceLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word (HvacServiceArea's eyebrow and line, 2026-11-09; the heading is AREA_WORDS'). */
const WORDS = { eyebrow: 'Service area', notListed: 'Not on the list? Call and ask.' } as const;

export default function HvacFrameServiceArea({ content = CONTENT }: { content?: SiteContent }) {
  const { brand } = content;
  const towns = content.extensions.serviceArea ?? [];
  if (!towns.length) return null;
  const links = areasIndex(content);
  const hrefFor = (town: string) => links.find((l) => l.town === town)?.href ?? null;

  return (
    <section id="areas" data-frame-panel="area" className="bg-bgSoft py-16 lg:py-[104px]">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-6 xl:px-12">
        <div className="xl:pr-[420px]">
          <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-accent">{WORDS.eyebrow}</p>
          <h2 className="mt-3.5 font-heading text-[clamp(30px,3vw,44px)] font-bold leading-[1.05] tracking-[-0.025em] text-ink">{AREA_WORDS.areasWeServe}</h2>
          <ul className="mt-6 flex flex-wrap items-baseline gap-x-4 gap-y-2 font-heading text-[clamp(22px,2.2vw,30px)] font-medium leading-[1.4] tracking-[-0.01em] text-ink">
            {towns.map((town, i) => {
              const href = hrefFor(town);
              return (
                <li key={town} className="flex items-baseline gap-4">
                  {i > 0 && <span className="text-inkSoft" aria-hidden="true">·</span>}
                  {href ? (
                    <a href={href} className="underline decoration-[color:var(--accent)] decoration-2 underline-offset-[6px] transition-colors hover:text-accent">
                      <E p={`extensions.serviceArea.${i}`}>{town}</E>
                    </a>
                  ) : (
                    <E p={`extensions.serviceArea.${i}`}>{town}</E>
                  )}
                </li>
              );
            })}
          </ul>
          <TravelDistance content={content} className="mt-6" />
          <p className="mt-5 text-[16px] text-inkSoft">
            {WORDS.notListed}{' '}
            <a href={brand.phoneHref} className="font-semibold text-accent"><E p="brand.phone">{brand.phone}</E></a>
          </p>
        </div>
      </div>
    </section>
  );
}
