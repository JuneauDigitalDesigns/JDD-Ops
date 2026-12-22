'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFrameServices — the HVAC Full frame services (Xander approved the canvas "HVAC Full frame
// template mockup" on 2026-11-28). A soft band edge to edge (on a wide desktop the form rail floats
// over its right side). The first two services that have a photo lead as photo tiles: the photo with
// the service's tag on a solid label, the name, the description, the starting price when the client
// gave one, and "Details" to its page. Every other service follows as a row. A service links only to
// a page that exists (lib/serviceLinks.ts). The rail's panel shows the prices while this is in view
// (data-frame-panel). Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { ArrowRight } from '@phosphor-icons/react';
import { E } from '@/lib/editable';
import { SeasonList } from '@/lib/ClientFacts';
import { CoverImage } from '@/lib/CoverImage';
import { serviceRefs } from '@/lib/serviceLinks';
import { HOME_SERVICES, homeServices } from '@/lib/sectionCaps';
import { SeeAllServices } from '@/lib/SeeAllServices';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'hvac-frame-services',
  category: 'services',
  label: 'HVAC Full frame / Services',
  consumes: ['about.seasons', 'services.eyebrow', 'services.title', 'services.sub', 'services.items', 'servicePages'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/fitHeading', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/sectionCaps', '@/lib/SeeAllServices'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** Approved word for word (the service pages' own "Starting at", 2026-11-10; "Details" as WashServices). */
const WORDS = { startingAt: 'Starting at', details: 'Details' } as const;

export default function HvacFrameServices({ content = CONTENT, home = false }: { content?: SiteContent; home?: boolean }) {
  const { services } = content;
  // On the home page, the first HOME_SERVICES of them and a button to the rest (lib/sectionCaps.ts).
  const all = serviceRefs(content);
  if (!all.length) return null;
  const { shown: refs, more } = homeServices(all, HOME_SERVICES.HvacFrameServices, home);
  const withPhoto = refs.filter((r) => services.items[r.index].image?.url?.trim());
  const tiles = withPhoto.slice(0, 2);
  const rows = refs.filter((r) => !tiles.includes(r));

  return (
    <section id="services" data-frame-panel="services" className="bg-bgSoft py-16 lg:py-[104px]">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-6 xl:px-12">
        <div className="xl:pr-[420px]">
          {services.eyebrow && (
            <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-accent"><E p="services.eyebrow">{services.eyebrow}</E></p>
          )}
          <h2 className="mt-3.5 font-heading text-[clamp(32px,3.6vw,52px)] font-bold leading-[1.04] tracking-[-0.025em] text-ink"><Fit ch={20}>
            <E p="services.title">{services.title}</E>
          </Fit></h2>
          {services.sub?.trim() && (
            <p className="mt-4 max-w-[54ch] text-[17px] leading-[1.6] text-inkSoft"><E p="services.sub">{services.sub}</E></p>
          )}

          {tiles.length > 0 && (
            <div className="mt-9 grid gap-4 sm:grid-cols-2">
              {tiles.map((ref) => {
                const i = ref.index;
                const item = services.items[i];
                const price = item.priceFrom?.trim();
                const Card = ref.href ? 'a' : 'div';
                return (
                  <Card
                    key={ref.slug}
                    id={ref.slug}
                    {...(ref.href ? { href: ref.href } : {})}
                    className="group flex scroll-mt-24 flex-col overflow-hidden rounded-[14px] bg-bg transition-transform duration-300 hover:-translate-y-[3px]"
                  >
                    <div className="relative isolate aspect-[16/10] overflow-hidden bg-bgSoft">
                      <CoverImage url={item.image!.url} alt={item.image?.alt ?? item.t} sizes="(min-width: 1280px) 400px, (min-width: 640px) 50vw, 100vw" />
                      {item.tag && (
                        <span className="absolute bottom-3.5 left-3.5 rounded-[6px] bg-inkPanel px-3 py-1.5 text-[12.5px] font-semibold text-onInk">
                          <E p={`services.items.${i}.tag`}>{item.tag}</E>
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col px-[22px] pb-[22px] pt-5">
                      <h3 className="font-heading text-[22px] font-bold leading-[1.2] tracking-[-0.015em] text-ink"><E p={`services.items.${i}.t`}>{item.t}</E></h3>
                      {item.d?.trim() && <p className="mt-2 text-[15px] leading-[1.6] text-inkSoft"><E p={`services.items.${i}.d`}>{item.d}</E></p>}
                      {price && (
                        <p className="mt-3 text-[13.5px] text-inkSoft">
                          {WORDS.startingAt} <b className="font-heading text-[17px] font-bold text-ink"><E p={`services.items.${i}.priceFrom`}>{price}</E></b>
                        </p>
                      )}
                      {ref.href && (
                        <span className="mt-auto flex items-center gap-1.5 pt-4 text-[15px] font-semibold text-accent">
                          {WORDS.details}
                          <ArrowRight size={16} weight="bold" aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-[3px]" />
                        </span>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}

          {rows.length > 0 && (
            <ul className={`rounded-[14px] bg-bg px-[22px] ${tiles.length ? 'mt-4' : 'mt-9'}`}>
              {rows.map((ref, k) => {
                const i = ref.index;
                const item = services.items[i];
                const price = item.priceFrom?.trim();
                const inner = (
                  <>
                    <b className="min-w-0 font-heading text-[18px] font-bold leading-[1.3] text-ink"><E p={`services.items.${i}.t`}>{item.t}</E></b>
                    <span className="hidden text-[13.5px] text-inkSoft sm:inline">
                      {price ? <>{WORDS.startingAt} <b className="text-ink"><E p={`services.items.${i}.priceFrom`}>{price}</E></b></> : item.tag ? <E p={`services.items.${i}.tag`}>{item.tag}</E> : null}
                    </span>
                    {ref.href ? <ArrowRight size={17} weight="bold" className="text-accent" aria-hidden="true" /> : <span />}
                  </>
                );
                const row = `grid grid-cols-[1fr_auto_auto] items-center gap-4 py-[18px] ${k < rows.length - 1 ? 'border-b border-rule' : ''}`;
                return (
                  <li key={ref.slug} id={ref.slug} className="scroll-mt-24">
                    {ref.href ? <a href={ref.href} className={`${row} transition-colors hover:text-accent`}>{inner}</a> : <div className={row}>{inner}</div>}
                  </li>
                );
              })}
            </ul>
          )}
          <SeeAllServices more={more} wrap="mt-8" className="rounded-[10px] border-[1.5px] border-ink px-5 py-3 text-[15px] text-ink hover:bg-ink hover:text-bg" />
          <SeasonList content={content} className="mt-12 lg:mt-14" />
        </div>
      </div>
    </section>
  );
}
