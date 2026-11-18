'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashServiceArea — the home page's towns (Xander approved the mockup 2026-11-18). The shared
// labels: "Service area" over "Areas we serve" (AREA_WORDS, approved 2026-11-12), the towns the
// client serves as chips, and "Not on the list? Call and ask." with the phone. A town with its own
// page links to it and the main city links home (areasIndex, the same rule as the /areas index);
// every other town is plain text. Returns null with no towns (d5-degradation).
// Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { MapPin } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { AREA_WORDS, areasIndex } from '@/lib/townLinks';

export const meta = {
  id: 'wash-service-area',
  category: 'trust',
  label: 'Pressure Washing / Service area',
  consumes: ['extensions.serviceArea', 'areaPages', 'brand.address', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/townLinks', '@/lib/serviceLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word (HvacServiceArea's eyebrow and line, 2026-11-09; the heading is AREA_WORDS'). */
const WORDS = { eyebrow: 'Service area', notListed: 'Not on the list? Call and ask.' } as const;

export default function WashServiceArea({ content = CONTENT }: { content?: SiteContent }) {
  const { brand } = content;
  const towns = content.extensions.serviceArea ?? [];
  if (!towns.length) return null;
  const links = areasIndex(content);
  const hrefFor = (town: string) => links.find((l) => l.town === town)?.href ?? null;
  const chip = 'flex items-center gap-[7px] rounded-full border border-rule bg-bg px-4 py-[9px] text-[14.5px] font-semibold text-ink';

  return (
    <section id="areas" className="border-t border-rule bg-bgSoft py-14 lg:py-[72px]">
      <div className="mx-auto grid max-w-[1120px] items-center gap-9 px-5 sm:px-6 lg:grid-cols-[1fr_1.3fr] lg:gap-12">
        <div>
          <span className="block h-1 w-11 bg-[color:var(--accent-2)] [transform:skewX(-24deg)]" aria-hidden="true" />
          <p className="mt-4 text-[13px] font-bold uppercase tracking-[0.14em] text-accent">{WORDS.eyebrow}</p>
          <h2 className="mt-3 font-heading text-[30px] font-bold leading-[1.05] tracking-[-0.02em] text-ink lg:text-[38px]">
            {AREA_WORDS.areasWeServe}
          </h2>
          <p className="mt-3.5 max-w-[46ch] text-[16.5px] leading-[1.6] text-inkSoft">{WORDS.notListed}</p>
          <a href={brand.phoneHref} className="mt-3 inline-flex items-center gap-2 font-heading text-[20px] font-bold text-accent">
            <E p="brand.phone">{brand.phone}</E>
          </a>
        </div>

        <ul className="flex flex-wrap gap-2.5">
          {towns.map((town, i) => {
            const href = hrefFor(town);
            const inner = (
              <>
                <MapPin size={14} weight="fill" className="text-accent" aria-hidden="true" />
                <E p={`extensions.serviceArea.${i}`}>{town}</E>
              </>
            );
            return (
              <li key={town}>
                {href ? (
                  <a href={href} className={`${chip} transition-colors hover:border-accent hover:text-accent`}>{inner}</a>
                ) : (
                  <span className={chip}>{inner}</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
