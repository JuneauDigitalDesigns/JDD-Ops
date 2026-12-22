'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingTrust — centred coverage section, premium pass (2026-11-09, approved mockup). Built
// around one oversized "24/7" promise rather than Hvac/RoofingTrust's map-and-list treatment: the
// accent eyebrow on its accent-bar, "Someone answers, every hour of" running into the giant
// numeral, the lede, then the town chips (pills that tint and lift on hover; a two-column grid on
// a phone). Ground is accent2's soft tint. Reads extensions.serviceArea; hidden when empty.
// The headline and "24/7" show only when the client's own hours say 24/7 (lib/openAllHours.ts);
// otherwise the heading is "Areas we serve" over the same lede and towns (Xander, 2026-11-14).
// Visual upgrade (Xander, 2026-11-21): the heading at the site's section size, the chips in one
// wrapping row on every width, and the phone under them as the way to ask about a town not listed.
// Every colour is a palette token. Fixed design, no skin.
//
// Own-proof restyle (Xander approved the canvas "Split panel template mockup: built on the business's own
// proof", 2026-12-20): no "Coverage" label, "24/7" in ink, 12px town tiles that don't lift,
// a town with its own page links to it, and no icon beside the phone. The 24/7 rule, the approved
// headings and line, the towns and the phone are unchanged.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { TravelDistance } from '@/lib/ClientFacts';
import { openAllHours } from '@/lib/openAllHours';
import { areaRefs, areaHref } from '@/lib/townLinks';

export const meta = {
  id: 'plumbing-trust',
  category: 'trust',
  label: 'Plumbing / Centred coverage',
  consumes: ['extensions.serviceRadiusMiles', 'extensions.serviceArea', 'extensions.hours', 'brand.phone', 'brand.phoneHref', 'areaPages'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/editable', '@/lib/openAllHours', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

const HEADING = 'font-heading text-[clamp(34px,4.4vw,54px)] font-extrabold leading-[1.02] tracking-[-0.022em] text-ink';

export default function PlumbingTrust({ content = CONTENT }: { content?: SiteContent }) {
  const towns = content.extensions.serviceArea ?? [];
  if (!towns.length) return null;
  // Every plumbing site used to promise 24/7 here, whatever its hours.
  const allHours = openAllHours(content.extensions.hours);
  const { brand } = content;
  // A town with its own page links to it (2026-12-20); the rest stay plain tiles.
  const pages = new Map(areaRefs(content).map((a) => [a.town.toLowerCase(), a.slug]));
  const tile = 'flex items-center justify-center rounded-[12px] border border-rule bg-bg px-[18px] py-2.5 text-[15px] font-bold text-ink';

  return (
    <section id="areas" className="bg-[color:var(--accent-2-soft)] py-16 text-center lg:py-[108px]">
      <div className="mx-auto max-w-[920px] px-5 sm:px-6">
        {allHours ? (
          <>
            <h2 className={HEADING}>
              Someone answers, every hour of
            </h2>
            <div className="mt-1.5 font-heading text-[clamp(56px,8vw,96px)] font-extrabold leading-none tracking-[-0.04em] text-ink">
              24/7
            </div>
          </>
        ) : (
          // Xander's approved heading (2026-11-14): the section keeps one h2 without the 24/7 line.
          <h2 className={HEADING}>Areas we serve</h2>
        )}
        <TravelDistance content={content} className="mt-[18px]" />
        <p className="mx-auto mt-[18px] max-w-[52ch] text-[17px] leading-[1.65] text-inkSoft">
          Not on the list? Call. We&apos;ll tell you straight whether we can get to you.
        </p>
        <div className="mt-9 flex flex-wrap justify-center gap-2.5">
          {towns.map((town, i) => {
            const slug = pages.get(town.trim().toLowerCase());
            const label = <E p={`extensions.serviceArea.${i}`}>{town}</E>;
            return slug ? (
              <a key={town} href={areaHref(slug)} className={`${tile} transition-colors hover:border-accent`}>{label}</a>
            ) : (
              <span key={town} className={tile}>{label}</span>
            );
          })}
        </div>
        {brand.phoneHref && brand.phone && (
          <a href={brand.phoneHref} className="mt-[30px] inline-block font-heading text-[24px] font-extrabold tracking-[-0.02em] text-accent hover:underline">
            <E p="brand.phone">{brand.phone}</E>
          </a>
        )}
      </div>
    </section>
  );
}
