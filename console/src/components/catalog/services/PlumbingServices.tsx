'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingServices — rounded cards with a circular icon badge, premium pass (2026-11-09, approved
// mockup). A centred section head (accent eyebrow on a short accent-bar → display heading → lede)
// over the three-up grid. Each card still floats its category tag as a pill in the top-right
// corner rather than pinning it to the card's bottom border like Hvac/RoofingServices — this
// vertical's one services-layout deviation. The badge sits on accent2's soft tint and fills with
// the accent on hover while the card lifts; cards arrive in a scroll stagger. Icons come from
// serviceIcon(icon, tag) as before. Content schema-driven.
// Every colour is a palette token. Fixed design, no skin.
//
// Service pages (Xander 2026-11-10): a service with its own page is a link to it (the whole card),
// with "Details" and an arrow at the card's foot; a section-only service is a plain card, linked
// from nowhere. Every card carries id="<slug>". Edit paths use the ORIGINAL services.items index,
// so a blank item ahead of a filled one can't send an edit to the wrong service.
//
// Visual upgrade (Xander, 2026-11-21, his answer Q1): a card whose service has its own photo
// (services.items[i].image) leads with it, the tag as a pill on the photo and the round badge on the
// photo's lower edge. A service with no photo keeps the badge in the card body and the tag in the
// corner, as before: no empty frame and no stand-in picture.
// ─────────────────────────────────────────────────────────────────────────────
import { ArrowRight } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { CoverImage } from '@/lib/CoverImage';
import { E, Ico } from '@/lib/editable';
import { serviceIcon } from '@/lib/icons';
import { serviceRefs } from '@/lib/serviceLinks';
import { HOME_SERVICES, homeServices } from '@/lib/sectionCaps';
import { SeeAllServices } from '@/lib/SeeAllServices';

export const meta = {
  id: 'plumbing-services',
  category: 'services',
  label: 'Plumbing / Circular-badge services',
  consumes: ['services.eyebrow', 'services.title', 'services.sub', 'services.items', 'servicePages'],
  sharedDeps: ['@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/icons', '@/lib/serviceLinks', '@/lib/sectionCaps', '@/lib/SeeAllServices'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function PlumbingServices({ content = CONTENT, home = false }: { content?: SiteContent; home?: boolean }) {
  const { services } = content;
  // On the home page, the first HOME_SERVICES of them and a button to the rest (lib/sectionCaps.ts).
  const all = serviceRefs(content);
  if (!all.length) return null;
  const { shown: refs, more } = homeServices(all, HOME_SERVICES.PlumbingServices, home);

  return (
    <section className="bg-bg py-16 lg:py-[112px]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="mx-auto max-w-[56ch] text-center">
          {services.eyebrow && (
            <div className="flex items-center justify-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-accent">
              <span className="h-[2px] w-[22px] rounded-full bg-accent" aria-hidden="true" />
              <E p="services.eyebrow">{services.eyebrow}</E>
            </div>
          )}
          <h2 className="mt-[18px] text-balance font-heading text-[clamp(34px,4.4vw,54px)] font-extrabold leading-[1.02] tracking-[-0.022em] text-ink">
            <E p="services.title">{services.title}</E>
          </h2>
          <p className="mx-auto mt-3.5 max-w-[52ch] text-[17px] leading-[1.65] text-inkSoft">
            <E p="services.sub">{services.sub}</E>
          </p>
        </div>

        <div className="rv-stagger mt-9 grid gap-5 sm:grid-cols-2 lg:mt-12 lg:grid-cols-3 lg:gap-6">
          {refs.map((ref) => {
            const i = ref.index;
            const item = services.items[i];
            const Card = ref.href ? 'a' : 'div';
            const photo = (item.image as { url?: string } | undefined)?.url?.trim();
            const badge = (
              <Ico p={`services.items.${i}.icon`} icon={serviceIcon(item.icon, item.tag)} size={24} />
            );
            return (
              <Card
                key={ref.slug}
                id={ref.slug}
                {...(ref.href ? { href: ref.href } : {})}
                className={`group scroll-mt-24 hover-lift shadow-brand-1 relative flex flex-col overflow-hidden rounded-[20px] border border-rule bg-bg hover:shadow-[0_4px_10px_rgba(16,33,46,0.09),0_26px_50px_-16px_rgba(16,33,46,0.3)] ${photo ? '' : 'p-6 lg:px-[26px] lg:pb-6 lg:pt-7'}`}
              >
                {photo ? (
                  <span className="relative isolate block aspect-[16/10] overflow-hidden bg-bgSoft">
                    <CoverImage url={photo} alt="" sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" />
                    {item.tag && (
                      <span className="absolute right-3.5 top-3.5 z-[1] rounded-full bg-[color:color-mix(in_srgb,var(--bg)_92%,transparent)] px-3 py-1.5 text-[11px] font-extrabold uppercase leading-none tracking-[0.12em] text-accent">
                        <E p={`services.items.${i}.tag`}>{item.tag}</E>
                      </span>
                    )}
                  </span>
                ) : (
                  item.tag && (
                    <span className="absolute right-[22px] top-[22px] rounded-full bg-[color:var(--accent-2-soft)] px-3 py-1.5 text-[11px] font-extrabold uppercase leading-none tracking-[0.12em] text-accent">
                      <E p={`services.items.${i}.tag`}>{item.tag}</E>
                    </span>
                  )
                )}
                <span className={photo ? 'relative flex flex-1 flex-col px-6 pb-6 pt-10 lg:px-[26px]' : 'contents'}>
                {photo ? (
                  <span
                    className="absolute left-[22px] top-[-28px] grid h-14 w-14 place-items-center rounded-full bg-bg text-accent transition-[background-color,color,transform] duration-300 group-hover:scale-[1.06] group-hover:bg-accent group-hover:text-accentFg"
                    style={{ boxShadow: '0 10px 22px -12px color-mix(in srgb, var(--ink-panel) 50%, transparent)' }}
                  >
                    {badge}
                  </span>
                ) : (
                  <span className="mb-5 grid h-14 w-14 place-items-center rounded-full bg-[color:var(--accent-2-soft)] text-accent transition-[background-color,color,transform] duration-300 group-hover:scale-[1.06] group-hover:bg-accent group-hover:text-accentFg">
                    {badge}
                  </span>
                )}
                <h3 className="pr-[10px] font-heading text-[22px] font-extrabold leading-[1.15] tracking-[-0.02em] text-ink">
                  <E p={`services.items.${i}.t`}>{item.t}</E>
                </h3>
                {item.d?.trim() && (
                  <p className="mt-2.5 text-[15px] leading-[1.62] text-inkSoft">
                    <E p={`services.items.${i}.d`}>{item.d}</E>
                  </p>
                )}
                {ref.href && (
                  <span className="mt-auto flex items-center gap-1.5 pt-[18px] text-[14px] font-bold text-accent">
                    Details
                    <ArrowRight size={16} weight="bold" aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-[3px]" />
                  </span>
                )}
                </span>
              </Card>
            );
          })}
        </div>
        <SeeAllServices more={more} wrap="mt-10 flex justify-center lg:mt-12" className="rounded-full border-[1.5px] border-accent px-6 py-3 text-[15px] font-bold text-accent hover:bg-accent hover:text-accentFg" />
      </div>
    </section>
  );
}
