'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingTrust — "structural / weatherproof" coverage section, premium pass (2026-11-09,
// approved mockup). A 4-column RULED town index (not HVAC's chip wrap; 2 columns on a phone)
// with the two-column head (heading / "Outside the list? Call and ask." and the phone). Reads
// extensions.serviceArea; empty -> section omitted (same as HvacServiceArea). Copy here is fixed,
// not schema.
//
// Visual upgrade (2026-11-21, canvas): the pitched-roof watermark is gone (no forced graphics), the
// phone sits under "Outside the list? Call and ask.", and the index hangs from a heavy rule.
//
// Own-proof restyle (Xander approved the canvas "Estimate template mockup: built on the business's
// own proof", 2026-12-20): no "Coverage" label above the heading and no square bullets; a town with
// its own page links to it, the rest stay plain text.
//
// Colours are palette tokens: the band is bgSoft, the phone accent.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { TravelDistance } from '@/lib/ClientFacts';
import { areaRefs, areaHref } from '@/lib/townLinks';

export const meta = {
  id: 'roofing-trust',
  category: 'trust',
  label: 'Roofing / Coverage index',
  consumes: ['extensions.serviceRadiusMiles', 'extensions.serviceArea', 'areaPages', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/editable', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function RoofingTrust({ content = CONTENT }: { content?: SiteContent }) {
  const towns = content.extensions.serviceArea ?? [];
  if (!towns.length) return null;
  const { brand } = content;
  // A town with its own page links to it (2026-12-20); the rest stay plain text.
  const pages = new Map(areaRefs(content).map((a) => [a.town.toLowerCase(), a.slug]));
  const cell = 'block py-4 text-[15.5px] font-bold leading-[1.2] text-ink md:text-[16px]';

  return (
    <section id="areas" className="bg-bgSoft py-16 lg:py-[100px]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-2 lg:items-end lg:gap-12">
          <h2 className="font-heading text-[clamp(34px,4.6vw,58px)] font-extrabold leading-[0.98] tracking-[-0.024em] text-ink">
            Where our crews work.
          </h2>
          <div className="lg:justify-self-end">
            <TravelDistance content={content} className="mb-1" />
            <p className="text-[17px] leading-[1.65] text-inkSoft">Outside the list? Call and ask.</p>
            {brand.phoneHref && (
              <a href={brand.phoneHref} className="mt-1.5 inline-block font-heading text-[26px] font-extrabold tracking-[-0.02em] text-accent lg:text-[28px]">
                <E p="brand.phone">{brand.phone}</E>
              </a>
            )}
          </div>
        </div>

        <ul className="mt-11 grid grid-cols-2 gap-x-5 border-t-2 border-ink md:grid-cols-4 md:gap-x-8">
          {towns.map((town, i) => {
            const slug = pages.get(town.trim().toLowerCase());
            const label = <E p={`extensions.serviceArea.${i}`}>{town}</E>;
            return (
              <li key={town} className="min-w-0 border-b border-rule">
                {slug ? <a href={areaHref(slug)} className={`${cell} hover:underline`}>{label}</a> : <span className={cell}>{label}</span>}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
