'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnTrust — "seasonal / organic / airy" coverage section, premium pass (2026-11-09, approved
// mockup). Two-up on the soft green band: accent eyebrow "Coverage", the hardcoded heading, the
// accent phone link, and on the right the town chips that tint on hover. Reads
// extensions.serviceArea + brand phone; empty -> section omitted (same as HvacServiceArea).
//
// Visual upgrade (Xander, 2026-11-21, canvas "Lawn care template visual upgrade"): the mow-stripe
// field and the drawn pin on the first chip are gone (RULE-templates-no-forced-graphics.md), the
// band is a flat green tint, the heading is at the site's section size and the phone is set large.
// The heading is spelled the American way, as every other client-facing word is (his Q3:
// "Neighborhoods", 2026-11-21). Every colour is a palette token: the band is the accent mixed into
// bg. Fixed design, no skin.
//
// Own-proof restyle (Xander approved the canvas "Garden template mockup: built on the business's own
// proof", 2026-12-20): no "Coverage" label, no icon beside the phone, no lift on the chips,
// and a town with its own page links to it. The headings and the phone are unchanged.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { TravelDistance } from '@/lib/ClientFacts';
import { isOwnTrade, areaRefs, areaHref } from '@/lib/townLinks';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'lawn-trust',
  category: 'trust',
  label: 'Lawn / Green-band coverage',
  consumes: ['extensions.serviceRadiusMiles', 'extensions.serviceArea', 'areaPages', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/fitHeading', '@/lib/editable', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function LawnTrust({ content = CONTENT }: { content?: SiteContent }) {
  const { brand } = content;
  const towns = content.extensions.serviceArea ?? [];
  if (!towns.length) return null;
  // A town with its own page links to it (2026-12-20); the rest stay plain chips.
  const pages = new Map(areaRefs(content).map((a) => [a.town.toLowerCase(), a.slug]));
  const chip = 'flex items-center rounded-full border border-rule bg-bg px-[18px] py-2.5 text-[15px] font-bold text-ink';

  return (
    <section id="areas" className="py-16 lg:py-[108px]" style={{ backgroundColor: 'color-mix(in srgb, var(--accent) 10%, var(--bg))' }}>
      <div className="mx-auto grid max-w-[1120px] items-center gap-9 px-5 sm:px-6 lg:grid-cols-[1fr_1.2fr] lg:gap-[72px]">
        <div>
          <h2 className="font-heading text-[clamp(34px,4.4vw,54px)] font-extrabold leading-[1.02] tracking-[-0.025em] text-ink"><Fit ch={14}>
            {/* Lawn care's own heading; another trade's client gets LawnPlanBarCoverage's anyTrade words (approved 2026-12-04). */}
            {isOwnTrade(content, 'Lawn Care') ? 'Neighborhoods we mow every week.' : 'Neighborhoods we serve.'}
          </Fit></h2>
          <TravelDistance content={content} className="mt-5" />
          {brand.phoneHref && brand.phone && (
            <a
              href={brand.phoneHref}
              className="mt-[26px] inline-block font-heading text-[26px] font-extrabold tracking-[-0.02em] text-accent hover:underline lg:text-[28px]"
            >
              <E p="brand.phone">{brand.phone}</E>
            </a>
          )}
        </div>

        <div className="flex flex-wrap gap-2.5">
          {towns.map((town, i) => {
            const slug = pages.get(town.trim().toLowerCase());
            const label = <E p={`extensions.serviceArea.${i}`}>{town}</E>;
            return slug ? (
              <a key={town} href={areaHref(slug)} className={`${chip} transition-colors hover:border-accent`}>{label}</a>
            ) : (
              <span key={town} className={chip}>{label}</span>
            );
          })}
        </div>
      </div>
    </section>
  );
}
