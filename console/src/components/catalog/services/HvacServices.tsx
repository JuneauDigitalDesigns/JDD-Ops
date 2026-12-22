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
import { E } from '@/lib/editable';
import { SeasonList } from '@/lib/ClientFacts';
import { CoverImage } from '@/lib/CoverImage';
import { serviceRefs } from '@/lib/serviceLinks';
import { HOME_SERVICES, homeServices } from '@/lib/sectionCaps';
import { SeeAllServices } from '@/lib/SeeAllServices';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'hvac-services',
  category: 'services',
  label: 'HVAC / Standard services grid',
  consumes: ['about.seasons', 'services.title', 'services.sub', 'services.items', 'servicePages'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/fitHeading', '@/lib/CoverImage', '@/lib/editable', '@/lib/serviceLinks', '@/lib/sectionCaps', '@/lib/SeeAllServices'],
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
        <div className="grid items-end gap-x-12 gap-y-5 lg:grid-cols-2">
          <h2 className="font-heading text-[34px] font-semibold leading-[1.02] tracking-[-0.005em] text-ink lg:text-[50px]"><Fit ch={15}>
            <E p="services.title">{services.title}</E>
          </Fit></h2>
          {services.sub && (
            <p className="max-w-[44ch] text-[17px] leading-[1.6] text-inkSoft">
              <E p="services.sub">{services.sub}</E>
            </p>
          )}
        </div>

        <div className="rv-stagger mt-9 grid border-t border-rule lg:mt-11 lg:grid-cols-2 lg:gap-x-14">
          {refs.map((ref, k) => {
            const i = ref.index;
            const item = services.items[i];
            const photo = item.image?.url;
            const Row = ref.href ? 'a' : 'div';
            const num = item.n?.trim() || String(k + 1).padStart(2, '0');
            return (
              <Row
                key={ref.slug}
                id={ref.slug}
                {...(ref.href ? { href: ref.href } : {})}
                className={`group scroll-mt-24 grid items-center gap-5 border-b border-rule py-5 ${photo ? 'grid-cols-[112px_1fr] sm:grid-cols-[132px_1fr]' : 'grid-cols-1'}`}
              >
                {photo && (
                  <div className="relative isolate aspect-[3/2] overflow-hidden rounded-[4px] bg-bgSoft">
                    <CoverImage url={photo} alt={item.image?.alt ?? item.t} sizes="132px" />
                  </div>
                )}
                <div className="min-w-0">
                  <span className="font-heading text-[15px] font-semibold tabular-nums text-inkSoft" aria-hidden="true">{num}</span>
                  <h3 className="font-heading text-[21px] font-semibold leading-[1.15] text-ink lg:text-[22px]">
                    <E p={`services.items.${i}.t`}>{item.t}</E>
                  </h3>
                  {item.d?.trim() && (
                    <p className="mt-1.5 text-[15px] leading-[1.55] text-inkSoft">
                      <E p={`services.items.${i}.d`}>{item.d}</E>
                    </p>
                  )}
                  {ref.href && (
                    <span className="mt-2 block text-[14px] font-bold text-accent group-hover:underline">Details</span>
                  )}
                </div>
              </Row>
            );
          })}
        </div>
        <SeeAllServices more={more} wrap="mt-9 lg:mt-11" className="rounded-[4px] border-[1.5px] border-ink px-5 py-3 text-[15px] text-ink hover:bg-ink hover:text-bg" />
        <SeasonList content={content} className="mt-12 lg:mt-14" />
      </div>
    </section>
  );
}
