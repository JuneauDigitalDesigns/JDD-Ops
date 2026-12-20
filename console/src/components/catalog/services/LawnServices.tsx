'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnServices — "seasonal / organic / airy" services, premium pass (2026-11-09, approved mockup).
// A section head (accent eyebrow with a short accent-bar → display heading → lede) over a
// three-up grid of photo-headed cards: a 16:9 PHOTO header (services.items[].image under a forest
// colour-wash) with the icon tile sitting on the photo's bottom edge — it fills green on hover —
// then the title, the description and the category tag pinned to the card's bottom over a
// hairline. A card whose image slot is empty falls back to the icon-only card (tile in the body).
// Cards lift on hover and arrive one after another (rv-stagger). Photos route through imageAt().
// Every colour is a palette token. Content schema-driven. Fixed design, no skin.
//
// Service pages (Xander 2026-11-10): a service with its own page is a link to it (the whole card),
// with "Details" and an arrow in the tag row; a section-only service is a plain card, linked from
// nowhere. Every card carries id="<slug>". Edit paths use the ORIGINAL services.items index, so a
// blank item ahead of a filled one can't send an edit to the wrong service (the old filtered index
// could).
//
// Own-proof restyle (Xander approved the canvas "Garden template mockup: built on the business's own
// proof", 2026-12-20): no section label, no icon badge sitting on a service photo (the
// icon stays only on a card with no photo, where it is the card's one picture), no shadows, lift or
// staggered arrival, the tag in sentence case and Details with no arrow. Photos, links, ids, the home cap
// and See all are unchanged.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E, Ico } from '@/lib/editable';
import { serviceIcon } from '@/lib/icons';
import { imageAt } from '@/lib/localImage';
import { CoverImage } from '@/lib/CoverImage';
import { serviceRefs } from '@/lib/serviceLinks';
import { HOME_SERVICES, homeServices } from '@/lib/sectionCaps';
import { SeeAllServices } from '@/lib/SeeAllServices';

export const meta = {
  id: 'lawn-services',
  category: 'services',
  label: 'Lawn / Photo-band services',
  consumes: ['services.title', 'services.sub', 'services.items', 'servicePages'],
  sharedDeps: ['@/lib/CoverImage', '@/lib/editable', '@/lib/icons', '@/lib/localImage', '@/lib/serviceLinks', '@/lib/sectionCaps', '@/lib/SeeAllServices'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function LawnServices({ content = CONTENT, home = false }: { content?: SiteContent; home?: boolean }) {
  const { services } = content;
  // On the home page, the first HOME_SERVICES of them and a button to the rest (lib/sectionCaps.ts).
  const all = serviceRefs(content);
  if (!all.length) return null;
  const { shown: refs, more } = homeServices(all, HOME_SERVICES.LawnServices, home);

  return (
    // Visual upgrade (Xander, 2026-11-21): the head at the site's section size with the lede beside
    // it, a round badge on the photo's edge, and the photos ungraded as the canvas shows them.
    <section className="bg-bg py-16 lg:py-[112px]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-4">
          <div>
            <h2 className="text-balance font-heading text-[clamp(34px,4.4vw,56px)] font-extrabold leading-[1.02] tracking-[-0.025em] text-ink">
              <E p="services.title">{services.title}</E>
            </h2>
          </div>
          <p className="max-w-[42ch] text-[17px] leading-[1.65] text-inkSoft">
            <E p="services.sub">{services.sub}</E>
          </p>
        </div>

        <div className="mt-9 grid gap-5 sm:grid-cols-2 lg:mt-12 lg:grid-cols-3 lg:gap-6">
          {refs.map((ref) => {
            const i = ref.index;
            const item = services.items[i];
            const photo = item.image?.url;
            const Card = ref.href ? 'a' : 'div';
            // The icon only on a card with no photo, where it is the card's one picture.
            const tile = (
              <span
                className="mb-5 grid h-14 w-14 place-items-center rounded-full text-accent"
                style={{ background: 'color-mix(in srgb, var(--accent) 12%, var(--bg))' }}
              >
                <Ico p={`services.items.${i}.icon`} icon={serviceIcon(item.icon, item.tag)} size={26} />
              </span>
            );
            return (
              <Card
                key={ref.slug}
                id={ref.slug}
                {...(ref.href ? { href: ref.href } : {})}
                className="group scroll-mt-24 flex flex-col overflow-hidden rounded-[22px] border border-rule bg-bg transition-colors duration-200 hover:border-accent"
              >
                {photo && (
                  <div
                    className="relative aspect-[16/10] bg-bgSoft"
                  >
                    <div className="absolute inset-0 isolate overflow-hidden">
                      <CoverImage url={photo} alt={item.image?.alt ?? item.t} sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" />
                    </div>
                  </div>
                )}
                <div className={`flex flex-1 flex-col px-5 pb-5 lg:px-[26px] lg:pb-6 ${photo ? 'pt-[22px]' : 'pt-[26px]'}`}>
                  {!photo && tile}
                  <h3 className="font-heading text-[22px] font-extrabold tracking-[-0.02em] text-ink">
                    <E p={`services.items.${i}.t`}>{item.t}</E>
                  </h3>
                  {item.d?.trim() && (
                    <p className="mt-3 text-[15.5px] leading-[1.6] text-inkSoft">
                      <E p={`services.items.${i}.d`}>{item.d}</E>
                    </p>
                  )}
                  {(item.tag || ref.href) && (
                    <div className="mt-auto pt-[18px]">
                      <div className="flex items-center gap-2 border-t border-rule pt-[18px] text-[14px] font-bold text-inkSoft">
                        {item.tag && <E p={`services.items.${i}.tag`}>{item.tag}</E>}
                        {ref.href && (
                          <span className="ml-auto text-accent group-hover:underline">Details</span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
        <SeeAllServices more={more} wrap="mt-10 flex justify-center lg:mt-12" className="rounded-full border-[1.5px] border-accent px-6 py-3 text-[15px] font-bold text-accent hover:bg-accent hover:text-accentFg" />
      </div>
    </section>
  );
}
