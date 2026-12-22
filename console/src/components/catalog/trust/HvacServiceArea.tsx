'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacServiceArea — Northstar "Home — Standard" service-area section, premium pass (2026-11-09,
// approved mockup), visual upgrade 2026-11-20: a steel-tint band, and no drawn map (Xander: "graphics
// are a brand choice, and should never be forced on a template").
// Left: the steel eyebrow, a display heading with a pin, the lede, and the accent phone link.
// Right: a wrap of town chips (first carries a pin) that fill steel-soft on hover; on a phone they
// become a two-column list. Reads extensions.serviceArea + brand phone; returns null with no towns
// (d5-degradation). Every colour is a palette token: the band is --accent-2-soft.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { TravelDistance } from '@/lib/ClientFacts';
import { areaRefs, areaHref } from '@/lib/townLinks';

export const meta = {
  id: 'hvac-service-area',
  category: 'trust',
  label: 'HVAC / Service area',
  consumes: ['extensions.serviceRadiusMiles', 'extensions.serviceArea', 'areaPages', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/editable', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function HvacServiceArea({ content = CONTENT }: { content?: SiteContent }) {
  const { brand } = content;
  const towns = content.extensions.serviceArea ?? [];
  if (!towns.length) return null;
  // A town with its own page links to it (2026-12-20); the rest stay plain text.
  const pages = new Map(areaRefs(content).map((a) => [a.town.toLowerCase(), a.slug]));

  return (
    <section id="areas" className="bg-bgSoft py-14 lg:py-[88px]">
      <div className="mx-auto grid max-w-[1120px] items-start gap-9 px-5 sm:px-6 lg:grid-cols-2 lg:gap-16">
        <div>
          <h2 className="font-heading text-[32px] font-semibold leading-[1.02] text-ink lg:text-[46px]">
            Where we work
          </h2>
          <TravelDistance content={content} className="mt-4" />
          <p className="mt-4 max-w-[52ch] text-[17px] leading-[1.65] text-inkSoft">
            Not on the list? Call and ask.
          </p>
          <a href={brand.phoneHref} className="mt-3.5 inline-flex items-center gap-2 font-heading text-[24px] font-semibold text-accent lg:text-[26px]">
            <E p="brand.phone">{brand.phone}</E>
          </a>
        </div>

        <ul className="grid grid-cols-2 gap-x-6 border-t border-rule">
          {towns.map((town, i) => {
            const slug = pages.get(town.trim().toLowerCase());
            const label = <E p={`extensions.serviceArea.${i}`}>{town}</E>;
            return (
              <li key={town} className="border-b border-rule">
                {slug ? (
                  <a href={areaHref(slug)} className="block py-3 text-[15.5px] font-semibold text-ink hover:underline">{label}</a>
                ) : (
                  <span className="block py-3 text-[15.5px] font-semibold text-ink">{label}</span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
