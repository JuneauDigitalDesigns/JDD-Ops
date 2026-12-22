'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailLanesServices — the Car detailing Lanes packages (Xander approved the canvas "Car detailing
// Lanes template mockup" on 2026-11-28): one full-width row per service, split by hairlines. Each row
// carries the name in the heading face, the description, the starting price ("starting at", only when
// the client gave a price: never "$0" or "Call", PLAN D5/D15), "Details" when the service has its own
// page (the whole row is then the link), and a wide photo strip at the end. On a phone the photo leads
// each row. Used on home and /services.
//
// Every row carries id="<slug>". Edit paths use the ORIGINAL services.items index. The photo is
// services.items[i].image (the client's, or the stock stand-in fillImagePlaceholders gives an empty
// slot) through <CoverImage>; a row without one has no strip. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CoverImage } from '@/lib/CoverImage';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { SeasonList } from '@/lib/ClientFacts';
import { serviceRefs } from '@/lib/serviceLinks';
import { HOME_SERVICES, homeServices } from '@/lib/sectionCaps';
import { SeeAllServices } from '@/lib/SeeAllServices';

export const meta = {
  id: 'detail-lanes-services',
  category: 'services',
  label: 'Car Detailing Lanes / Package rows',
  consumes: ['about.seasons', 'services.eyebrow', 'services.title', 'services.sub', 'services.items', 'servicePages'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/CoverImage', '@/lib/editable', '@/lib/serviceLinks', '@/lib/sectionCaps', '@/lib/SeeAllServices'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function DetailLanesServices({ content = CONTENT, home = false }: { content?: SiteContent; home?: boolean }) {
  const { services } = content;
  // On the home page, the first HOME_SERVICES of them and a button to the rest (lib/sectionCaps.ts).
  const all = serviceRefs(content);
  if (!all.length) return null;
  const { shown: refs, more } = homeServices(all, HOME_SERVICES.DetailLanesServices, home);

  return (
    <section className="bg-bg py-16 sm:py-[112px]">
      <div className="mx-auto max-w-[1248px] px-5 sm:px-8 lg:px-12">
        <div className="grid items-end gap-5 lg:grid-cols-[7fr_5fr] lg:gap-16">
          <div>
            {services.eyebrow && (
              <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
                <E p="services.eyebrow">{services.eyebrow}</E>
              </p>
            )}
            <h2 className="mt-4 text-balance font-heading text-[clamp(32px,3.2vw,46px)] font-bold leading-[1.06] tracking-[-0.03em] text-ink">
              <E p="services.title">{services.title}</E>
            </h2>
          </div>
          {services.sub?.trim() && (
            <p className="max-w-[52ch] text-[18px] leading-[1.6] text-inkSoft">
              <E p="services.sub">{services.sub}</E>
            </p>
          )}
        </div>

        <div className="rv-stagger mt-10 border-b border-rule sm:mt-12">
          {refs.map((ref) => {
            const i = ref.index;
            const item = services.items[i];
            const photo = item.image?.url;
            const Row = ref.href ? 'a' : 'div';
            return (
              <Row
                key={ref.slug}
                id={ref.slug}
                {...(ref.href ? { href: ref.href } : {})}
                className="group grid scroll-mt-24 items-center gap-x-9 gap-y-4 border-t border-rule py-6 md:grid-cols-2 lg:grid-cols-[3fr_3.6fr_1.5fr_2.3fr]"
              >
                <h3 className="font-heading text-[23px] font-bold leading-[1.15] tracking-[-0.02em] text-ink transition-colors group-hover:text-[color:var(--accent-text)]">
                  <E p={`services.items.${i}.t`}>{item.t}</E>
                </h3>
                {item.d?.trim() ? (
                  <p className="text-[15.5px] leading-[1.6] text-inkSoft">
                    <E p={`services.items.${i}.d`}>{item.d}</E>
                  </p>
                ) : (
                  <span className="max-md:hidden" />
                )}
                <div className="flex items-end justify-between gap-4 md:block">
                  {item.priceFrom?.trim() ? (
                    <p className="text-[12.5px] font-semibold uppercase tracking-[0.1em] text-inkSoft">
                      starting at
                      <b className="mt-1 block font-heading text-[20px] font-bold normal-case tracking-[-0.02em] text-ink">
                        <E p={`services.items.${i}.priceFrom`}>{item.priceFrom}</E>
                      </b>
                    </p>
                  ) : (
                    <span />
                  )}
                  {ref.href && (
                    <span className="inline-block font-semibold text-[color:var(--accent-text)] md:mt-2.5">
                      Details <span aria-hidden="true" className="inline-block transition-transform duration-300 group-hover:translate-x-1">→</span>
                    </span>
                  )}
                </div>
                {photo ? (
                  <span className="relative isolate block aspect-[21/9] overflow-hidden rounded-[4px] bg-bgSoft max-md:order-first md:col-span-2 lg:col-span-1">
                    <CoverImage url={photo} alt={item.image?.alt ?? item.t} sizes="(min-width: 1248px) 260px, (min-width: 1024px) 20vw, 100vw" />
                  </span>
                ) : (
                  <span className="max-lg:hidden" />
                )}
              </Row>
            );
          })}
        </div>
        <SeeAllServices more={more} wrap="mt-10" className="rounded-full border border-ink px-6 py-3 text-[15px] text-ink hover:bg-ink hover:text-bg" />
        <SeasonList content={content} className="mt-12 lg:mt-14" />
      </div>
    </section>
  );
}
