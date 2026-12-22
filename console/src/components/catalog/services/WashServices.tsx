'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashServices — pressure washing services grid (Xander approved the mockup 2026-11-18). A section
// head (straight lime bar + teal eyebrow, heading, lede) over numbered cards: the service's photo
// (services.items[].image, lazy, through <CoverImage>), its number, title and description, and the
// surface it cleans as a tag pill ("House", "Roof", "Concrete"...): customers think in surfaces.
// "Starting at" and the price show only when the client gave one; a blank price shows nothing,
// never "$0" or a placeholder (PLAN D15).
//
// Service pages (Xander 2026-11-10): a service with its own page is a link to it, with "Details"
// and an arrow; a section-only service is a plain card. Every card carries id="<slug>". Edit paths
// use the ORIGINAL services.items index. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { ArrowRight } from '@phosphor-icons/react';
import { E } from '@/lib/editable';
import { SeasonList } from '@/lib/ClientFacts';
import { CoverImage } from '@/lib/CoverImage';
import { serviceRefs } from '@/lib/serviceLinks';
import { HOME_SERVICES, homeServices } from '@/lib/sectionCaps';
import { SeeAllServices } from '@/lib/SeeAllServices';

export const meta = {
  id: 'wash-services',
  category: 'services',
  label: 'Pressure Washing / Surface cards',
  consumes: ['about.seasons', 'services.eyebrow', 'services.title', 'services.sub', 'services.items', 'servicePages'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/sectionCaps', '@/lib/SeeAllServices'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word (the service pages' own "Starting at", 2026-11-10). */
const STARTING_AT = 'Starting at';

export default function WashServices({ content = CONTENT, home = false }: { content?: SiteContent; home?: boolean }) {
  const { services } = content;
  // On the home page, the first HOME_SERVICES of them and a button to the rest (lib/sectionCaps.ts).
  const all = serviceRefs(content);
  if (!all.length) return null;
  const { shown: refs, more } = homeServices(all, HOME_SERVICES.WashServices, home);

  return (
    <section id="services" className="bg-bg py-16 lg:py-24">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="max-w-[60ch]">
          <span className="block h-1 w-11 bg-[color:var(--accent-2)]" aria-hidden="true" />
          {services.eyebrow && (
            <p className="mt-4 text-[13px] font-bold uppercase tracking-[0.14em] text-accent">
              <E p="services.eyebrow">{services.eyebrow}</E>
            </p>
          )}
          <h2 className="mt-3 font-heading text-[32px] font-bold leading-[1.05] tracking-[-0.02em] text-ink lg:text-[44px]">
            <E p="services.title">{services.title}</E>
          </h2>
          {services.sub?.trim() && (
            <p className="mt-3.5 text-[17px] leading-[1.65] text-inkSoft">
              <E p="services.sub">{services.sub}</E>
            </p>
          )}
        </div>

        <div className="rv-stagger mt-9 grid gap-4 sm:grid-cols-2 lg:mt-12 lg:grid-cols-4 lg:gap-5">
          {refs.map((ref) => {
            const i = ref.index;
            const item = services.items[i];
            const photo = item.image?.url;
            const price = item.priceFrom?.trim();
            const Card = ref.href ? 'a' : 'div';
            return (
              <Card
                key={ref.slug}
                id={ref.slug}
                {...(ref.href ? { href: ref.href } : {})}
                className="group hover-lift shadow-brand-1 flex scroll-mt-24 flex-col overflow-hidden rounded-[12px] border border-rule bg-bg hover:shadow-brand-3"
              >
                {photo && (
                  <div className="relative isolate aspect-[4/3] overflow-hidden bg-bgSoft">
                    <CoverImage url={photo} alt={item.image?.alt ?? item.t} sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw" />
                  </div>
                )}
                <div className="flex flex-1 flex-col px-5 pb-5 pt-5">
                  {item.n && (
                    <span className="font-heading text-[13px] font-bold tracking-[0.08em] text-inkSoft tabular-nums">
                      <E p={`services.items.${i}.n`}>{item.n}</E>
                    </span>
                  )}
                  <h3 className="mt-1.5 font-heading text-[19px] font-bold leading-[1.2] tracking-[-0.012em] text-ink">
                    <E p={`services.items.${i}.t`}>{item.t}</E>
                  </h3>
                  {item.d?.trim() && (
                    <p className="mt-2.5 text-[14.5px] leading-[1.6] text-inkSoft">
                      <E p={`services.items.${i}.d`}>{item.d}</E>
                    </p>
                  )}
                  {price && (
                    <p className="mt-3 text-[13.5px] text-inkSoft">
                      {STARTING_AT} <b className="font-heading text-[16px] font-bold text-ink"><E p={`services.items.${i}.priceFrom`}>{price}</E></b>
                    </p>
                  )}
                  <div className="mt-auto flex items-center gap-2 pt-4">
                    {item.tag && (
                      <span className="rounded-full bg-bgSoft px-3 py-1 text-[12.5px] font-semibold text-ink">
                        <E p={`services.items.${i}.tag`}>{item.tag}</E>
                      </span>
                    )}
                    {ref.href && (
                      <span className="ml-auto flex items-center gap-1.5 text-[14px] font-semibold text-accent">
                        Details
                        <ArrowRight size={16} weight="bold" aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-[3px]" />
                      </span>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
        <SeeAllServices more={more} wrap="mt-9 lg:mt-11" className="rounded-[10px] bg-accent px-5 py-3 text-[15px] font-bold text-accentFg hover:brightness-95" />
        <SeasonList content={content} className="mt-12 lg:mt-14" />
      </div>
    </section>
  );
}
