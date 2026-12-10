'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailServices — glass package cards with a visible price-from line, premium pass (2026-11-09,
// approved mockup). A centred head (champagne eyebrow with a short gold bar → heading → lede) over
// a three-up grid of glass cards: gold-bordered icon tile (fills gold on hover), title,
// description, and a foot carrying the price-from line and the tag. On hover the card lifts and
// its border turns the accent. The only vertical that prices on the home page.
//
// A card whose item has no `priceFrom` shows its tag alone in the footer — never "$0" or "Call"
// (PLAN D5/D15): a missing price is the client's fact to supply, not ours to paper over with a
// fake number or a vague prompt to phone.
//
// Every colour is a palette token: glass is ink at 4% / 9% over the ground, the gold bar is the
// accent pulled toward black, "starting at" is ink-soft pulled toward bg.
//
// Service pages (Xander 2026-11-10): a service with its own page is a link to it (the whole card),
// with "Details" and an arrow under the tag in the foot; a section-only service is a plain card,
// linked from nowhere. Every card carries id="<slug>". Edit paths use the ORIGINAL services.items
// index, so a blank item ahead of a filled one can't send an edit to the wrong service.
//
// Each card opens with its service's photo (Xander, 2026-11-19): services.items[i].image, the
// client's first photo of that service, or the stock stand-in fillImagePlaceholders gives an empty
// slot in the Studio and the export alike. Through <CoverImage> (the pipeline's srcset, lazy, width
// and height). A card with no image at all keeps the icon-only layout.
// ─────────────────────────────────────────────────────────────────────────────
import { ArrowRight } from '@phosphor-icons/react';
import { CoverImage } from '@/lib/CoverImage';
import { CONTENT, type SiteContent } from '@/data/site';
import { E, Ico } from '@/lib/editable';
import { serviceIcon } from '@/lib/icons';
import { serviceRefs } from '@/lib/serviceLinks';
import { HOME_SERVICES, homeServices } from '@/lib/sectionCaps';
import { SeeAllServices } from '@/lib/SeeAllServices';

export const meta = {
  id: 'detail-services',
  category: 'services',
  label: 'Car Detailing / Priced package cards',
  consumes: ['services.eyebrow', 'services.title', 'services.sub', 'services.items', 'servicePages'],
  sharedDeps: ['@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/icons', '@/lib/serviceLinks', '@/lib/sectionCaps', '@/lib/SeeAllServices'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

// Visual upgrade (Xander, 2026-11-26): the eyebrow bar is SOLID accent (Q2), the head at the site's
// section size, and a card with a photo carries its round accent badge on the photo's edge; a card
// without one keeps the badge in its body.

export default function DetailServices({ content = CONTENT, home = false }: { content?: SiteContent; home?: boolean }) {
  const { services } = content;
  // On the home page, the first HOME_SERVICES of them and a button to the rest (lib/sectionCaps.ts).
  const all = serviceRefs(content);
  if (!all.length) return null;
  const { shown: refs, more } = homeServices(all, HOME_SERVICES.DetailServices, home);

  return (
    <section className="bg-bg py-16 sm:py-[112px]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="mx-auto max-w-[56ch] text-center">
          {services.eyebrow && (
            <div className="flex items-center justify-center gap-2.5 text-[11.5px] font-semibold uppercase leading-none tracking-[0.26em] text-accent">
              <span className="h-[3px] w-7 shrink-0 rounded-sm bg-accent" aria-hidden="true" />
              <E p="services.eyebrow">{services.eyebrow}</E>
            </div>
          )}
          <h2 className="mt-[18px] text-balance font-heading text-[clamp(34px,4.4vw,56px)] font-extrabold leading-[1.02] tracking-[-0.018em] text-ink">
            <E p="services.title">{services.title}</E>
          </h2>
          <p className="mx-auto mt-3.5 max-w-[52ch] text-[17px] leading-[1.65] text-inkSoft">
            <E p="services.sub">{services.sub}</E>
          </p>
        </div>

        <div className="rv-stagger mt-9 grid gap-4 sm:mt-12 sm:grid-cols-2 lg:grid-cols-3 lg:gap-[22px]">
          {refs.map((ref) => {
            const i = ref.index;
            const item = services.items[i];
            const photo = item.image?.url;
            const Card = ref.href ? 'a' : 'div';
            const badge = (
              <Ico p={`services.items.${i}.icon`} icon={serviceIcon(item.icon, item.tag)} size={21} />
            );
            return (
              <Card
                key={ref.slug}
                id={ref.slug}
                {...(ref.href ? { href: ref.href } : {})}
                className="group flex scroll-mt-24 flex-col overflow-hidden rounded-[12px] border border-[color:color-mix(in_srgb,var(--ink)_9%,transparent)] bg-[color:color-mix(in_srgb,var(--ink)_4%,transparent)] transition-[border-color,background-color,transform] duration-300 hover:-translate-y-[3px] hover:border-[color:color-mix(in_srgb,var(--accent)_45%,transparent)] hover:bg-[color:color-mix(in_srgb,var(--ink)_6%,transparent)]"
              >
                {photo && (
                  <div className="relative aspect-[16/10] border-b border-[color:color-mix(in_srgb,var(--ink)_9%,transparent)]">
                    <div className="absolute inset-0 isolate overflow-hidden">
                      <CoverImage url={photo} alt={item.image?.alt ?? item.t} sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" />
                    </div>
                    <span className="absolute bottom-[-26px] left-[22px] z-[1] grid h-[52px] w-[52px] place-items-center rounded-full bg-bg text-accent shadow-[inset_0_0_0_1.5px_var(--accent)] transition-colors duration-300 group-hover:bg-accent group-hover:text-accentFg">
                      {badge}
                    </span>
                  </div>
                )}
                <div className={`flex flex-1 flex-col px-6 pb-6 sm:px-7 sm:pb-7 ${photo ? 'pt-10' : 'pt-6 sm:pt-7'}`}>
                {!photo && (
                  <span className="mb-5 grid h-[52px] w-[52px] place-items-center rounded-full text-accent shadow-[inset_0_0_0_1.5px_var(--accent)] transition-colors duration-300 group-hover:bg-accent group-hover:text-accentFg">
                    {badge}
                  </span>
                )}
                <h3 className="font-heading text-[21px] font-extrabold tracking-[-0.016em] text-ink">
                  <E p={`services.items.${i}.t`}>{item.t}</E>
                </h3>
                {item.d?.trim() && (
                  <p className="mt-2.5 text-[14.5px] leading-[1.65] text-inkSoft">
                    <E p={`services.items.${i}.d`}>{item.d}</E>
                  </p>
                )}
                <div className="mt-auto flex items-baseline justify-between gap-3 border-t border-[color:color-mix(in_srgb,var(--ink)_9%,transparent)] pt-5">
                  {item.priceFrom?.trim() ? (
                    <div className="font-heading text-[20px] font-extrabold leading-none tracking-[-0.02em] text-ink">
                      <E p={`services.items.${i}.priceFrom`}>{item.priceFrom}</E>
                      <small
                        className="mt-1 block font-sans text-[11px] font-semibold uppercase leading-none tracking-[0.14em]"
                        style={{ color: 'color-mix(in srgb, var(--ink-soft) 70%, var(--bg))' }}
                      >
                        starting at
                      </small>
                    </div>
                  ) : (
                    <span />
                  )}
                  {(item.tag || ref.href) && (
                    <span className="flex flex-col items-end gap-2.5">
                      {item.tag && (
                        <span className="text-[10.5px] font-bold uppercase leading-none tracking-[0.17em] text-accent">
                          <E p={`services.items.${i}.tag`}>{item.tag}</E>
                        </span>
                      )}
                      {ref.href && (
                        <span className="flex items-center gap-1.5 text-[13.5px] font-semibold leading-none text-ink transition-colors group-hover:text-accent">
                          Details
                          <ArrowRight size={15} weight="bold" aria-hidden="true" className="text-accent transition-transform duration-300 group-hover:translate-x-[3px]" />
                        </span>
                      )}
                    </span>
                  )}
                </div>
                </div>
              </Card>
            );
          })}
        </div>
        <SeeAllServices more={more} wrap="mt-10 flex justify-center sm:mt-12" className="rounded-[10px] border border-[color:color-mix(in_srgb,var(--accent)_55%,transparent)] px-6 py-3 text-[14px] uppercase tracking-[0.12em] text-accent hover:bg-[color:color-mix(in_srgb,var(--accent)_12%,transparent)]" />
      </div>
    </section>
  );
}
