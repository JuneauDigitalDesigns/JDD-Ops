'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacServices — Northstar "Home — Standard" services grid, premium pass (2026-11-09, approved
// mockup), visual upgrade 2026-11-20 (canvas): the head splits, title left and the lede on the right
// behind a rule. Each card leads with a 3:2 photo area: the service's photo under the navy wash, or,
// with no photo, the navy panel with the service's icon in an outlined square. On it sit the card's
// number (01, 02 and on) and the category tag; under it the accent bar, then the title, the
// description, and "Details" when the service has its own page. No drawn graphics.
//
// The eyebrow is back (operator decision 2026-11-09: one steel eyebrow on every section head).
// Photos route through imageAt() so the export pipeline's localized base resolves to a file.
// Every colour is a palette token: steel = --accent-2 and its ramp, tag = accent.
//
// Service pages (Xander 2026-11-10): a service with its own page is a link to it, with "Details"
// and an arrow in the footer row; a section-only service is a plain card, linked from nowhere.
// Every card carries id="<slug>". Edit paths use the ORIGINAL services.items index, so a blank
// item ahead of a filled one can't send an edit to the wrong service.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { ArrowRight } from '@phosphor-icons/react';
import { E, Ico } from '@/lib/editable';
import { serviceIcon } from '@/lib/icons';
import { imageAt } from '@/lib/localImage';
import { CoverImage } from '@/lib/CoverImage';
import { serviceRefs } from '@/lib/serviceLinks';
import { HOME_SERVICES, homeServices } from '@/lib/sectionCaps';
import { SeeAllServices } from '@/lib/SeeAllServices';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'hvac-services',
  category: 'services',
  label: 'HVAC / Standard services grid',
  consumes: ['services.eyebrow', 'services.title', 'services.sub', 'services.items', 'servicePages'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/icons', '@/lib/localImage', '@/lib/serviceLinks', '@/lib/sectionCaps', '@/lib/SeeAllServices'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function HvacServices({ content = CONTENT, home = false }: { content?: SiteContent; home?: boolean }) {
  const { services } = content;
  // On the home page, the first HOME_SERVICES of them and a button to the rest (lib/sectionCaps.ts).
  const all = serviceRefs(content);
  if (!all.length) return null;
  const { shown: refs, more } = homeServices(all, HOME_SERVICES.HvacServices, home);

  return (
    <section id="services" className="bg-bg py-16 lg:py-[104px]">
      <div className="mx-auto max-w-[1120px] px-5 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-5">
          <div className="min-w-0 flex-[1_1_420px]">
            {services.eyebrow && (
              <div className="flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-2)]">
                <span className="accent-bar !h-[3px] !w-[34px]" aria-hidden="true" />
                <E p="services.eyebrow">{services.eyebrow}</E>
              </div>
            )}
            <h2 className="mt-4 font-heading text-[34px] font-semibold leading-[1.02] tracking-[-0.005em] text-ink lg:text-[54px]"><Fit ch={15}>
              <E p="services.title">{services.title}</E>
            </Fit></h2>
          </div>
          {services.sub && (
            <p className="max-w-[42ch] flex-[1_1_320px] border-l-[3px] border-rule pl-[18px] text-[17px] leading-[1.6] text-inkSoft">
              <E p="services.sub">{services.sub}</E>
            </p>
          )}
        </div>

        <div className="rv-stagger mt-9 grid gap-5 sm:grid-cols-2 lg:mt-11 lg:grid-cols-3 lg:gap-6">
          {refs.map((ref, k) => {
            const i = ref.index;
            const item = services.items[i];
            const photo = item.image?.url;
            const Card = ref.href ? 'a' : 'div';
            const num = item.n?.trim() || String(k + 1).padStart(2, '0');
            return (
              <Card
                key={ref.slug}
                id={ref.slug}
                {...(ref.href ? { href: ref.href } : {})}
                className="group scroll-mt-24 hover-lift shadow-brand-1 flex flex-col overflow-hidden rounded-[14px] border border-rule bg-bg hover:shadow-brand-3"
              >
                <div className="relative isolate aspect-[16/9] overflow-hidden bg-inkPanel lg:aspect-[3/2]">
                  {photo ? (
                    <>
                      <CoverImage url={photo} alt={item.image?.alt ?? item.t} sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" />
                      <div className="absolute inset-0 bg-[color:var(--accent-2)] opacity-35 mix-blend-color" aria-hidden="true" />
                    </>
                  ) : (
                    <span className="absolute left-1/2 top-1/2 grid h-24 w-24 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-[16px] border-[1.5px] border-ruleInk text-onInk">
                      <Ico p={`services.items.${i}.icon`} icon={serviceIcon(item.icon, item.tag)} size={40} />
                    </span>
                  )}
                  <span className="absolute left-0 top-0 z-[2] rounded-br-[10px] bg-inkPanel px-3 pb-1.5 pt-[7px] font-heading text-[15px] font-semibold tracking-[0.06em] text-onInk" aria-hidden="true">
                    {num}
                  </span>
                  {item.tag && (
                    <span className="absolute bottom-3.5 left-3.5 z-[2] inline-flex items-center gap-[7px] rounded-[6px] bg-[color:color-mix(in_srgb,var(--ink-panel)_80%,transparent)] px-[11px] py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-onInk">
                      <span className="h-1.5 w-1.5 rounded-full bg-[color:var(--accent-on-ink,var(--accent))]" aria-hidden="true" />
                      <E p={`services.items.${i}.tag`}>{item.tag}</E>
                    </span>
                  )}
                </div>
                <span className="accent-bar block !h-[3px] !w-auto !rounded-none" aria-hidden="true" />
                <div className="flex flex-1 flex-col px-6 pb-5 pt-[22px]">
                  <h3 className="font-heading text-[22px] font-semibold leading-[1.1] text-ink lg:text-[23px]">
                    <E p={`services.items.${i}.t`}>{item.t}</E>
                  </h3>
                  {item.d?.trim() && (
                    <p className="mt-2.5 text-[15px] leading-[1.6] text-inkSoft">
                      <E p={`services.items.${i}.d`}>{item.d}</E>
                    </p>
                  )}
                  {ref.href && (
                    <span className="mt-auto flex items-center gap-1.5 pt-4 text-[14px] font-bold text-[color:var(--accent-2)]">
                      Details
                      <ArrowRight size={16} weight="bold" aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-[3px]" />
                    </span>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
        <SeeAllServices more={more} wrap="mt-9 lg:mt-11" className="rounded-[10px] border-[1.5px] border-[color:var(--accent-2)] px-5 py-3 text-[15px] text-[color:var(--accent-2)] hover:bg-[color:var(--accent-2)] hover:text-onInk" />
      </div>
    </section>
  );
}
