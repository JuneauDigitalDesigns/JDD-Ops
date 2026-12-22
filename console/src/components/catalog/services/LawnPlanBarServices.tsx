'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnPlanBarServices — Lawn Plan bar (canvas approved 2026-11-28). A heading row, then the services
// in rows of three split by thin lines (two on a tablet, one on a phone): each the service's own photo
// with square corners, its tag, its name, its line, and "Details" when it has a page of its own (the
// whole column is then the link). A service with no photo is the words alone. Also used on /services.
// ─────────────────────────────────────────────────────────────────────────────
import { ArrowRight } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { SeasonList } from '@/lib/ClientFacts';
import { CoverImage } from '@/lib/CoverImage';
import { serviceRefs } from '@/lib/serviceLinks';
import { HOME_SERVICES, homeServices } from '@/lib/sectionCaps';
import { SeeAllServices } from '@/lib/SeeAllServices';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'lawn-planbar-services',
  category: 'services',
  label: 'Lawn / Plan bar service columns',
  consumes: ['about.seasons', 'services.eyebrow', 'services.title', 'services.sub', 'services.items', 'servicePages'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/fitHeading', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/sectionCaps', '@/lib/SeeAllServices'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

/** The services' link word, LawnServices' own. */
export const DETAILS = 'Details';

/** The thin lines between columns, for the column count at each width. */
function columnLines(k: number): string {
  const md = k % 2 ? 'sm:max-lg:border-l sm:max-lg:pl-8' : 'sm:max-lg:pr-8';
  const lg = `${k % 3 ? 'lg:border-l lg:pl-10' : ''} ${k % 3 !== 2 ? 'lg:pr-10' : ''}`;
  return `${md} ${lg}`;
}

export default function LawnPlanBarServices({ content = CONTENT, home = false }: { content?: SiteContent; home?: boolean }) {
  const { services } = content;
  // On the home page, the first HOME_SERVICES of them and a button to the rest (lib/sectionCaps.ts).
  const all = serviceRefs(content);
  if (!all.length) return null;
  const { shown: refs, more } = homeServices(all, HOME_SERVICES.LawnPlanBarServices, home);

  return (
    <section className="bg-bg pt-16 lg:pt-[104px]">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-12">
        <div className="grid gap-5 pb-10 lg:grid-cols-2 lg:items-end lg:gap-16 lg:pb-12">
          <div>
            {services.eyebrow && (
              <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-[color:var(--accent-text)]">
                <E p="services.eyebrow">{services.eyebrow}</E>
              </p>
            )}
            <h2 className="mt-4 font-heading text-[clamp(34px,3.6vw,52px)] font-extrabold leading-[1] tracking-[-0.025em] text-ink"><Fit ch={16}>
              <E p="services.title">{services.title}</E>
            </Fit></h2>
          </div>
          {services.sub && (
            <p className="max-w-[52ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[19px]">
              <E p="services.sub">{services.sub}</E>
            </p>
          )}
        </div>
      </div>

      <div className="border-t border-rule">
        <ul className="rv-stagger mx-auto grid max-w-[1280px] px-5 sm:grid-cols-2 sm:px-8 lg:grid-cols-3 lg:px-12">
          {refs.map((ref, k) => {
            const i = ref.index;
            const item = services.items[i];
            const Box = ref.href ? 'a' : 'div';
            const photo = item.image?.url?.trim();
            return (
              <li key={ref.slug} id={ref.slug} className={`min-w-0 scroll-mt-24 border-b border-rule py-10 lg:py-14 ${columnLines(k)}`}>
                <Box {...(ref.href ? { href: ref.href } : {})} className="group block">
                  {photo && (
                    <span className="relative isolate mb-6 block aspect-[16/10] overflow-hidden bg-bgSoft">
                      <CoverImage url={photo} alt={item.image?.alt || item.t} sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw" />
                    </span>
                  )}
                  {item.tag && (
                    <span className="block text-[12px] font-bold uppercase tracking-[0.14em] text-[color:var(--accent-text)]">
                      <E p={`services.items.${i}.tag`}>{item.tag}</E>
                    </span>
                  )}
                  <h3 className="mt-2 font-heading text-[24px] font-extrabold leading-[1.08] tracking-[-0.015em] text-ink transition-colors group-hover:text-[color:var(--accent-text)] lg:text-[26px]">
                    <E p={`services.items.${i}.t`}>{item.t}</E>
                  </h3>
                  {item.d?.trim() && (
                    <p className="mt-2.5 text-[16px] leading-[1.6] text-inkSoft">
                      <E p={`services.items.${i}.d`}>{item.d}</E>
                    </p>
                  )}
                  {ref.href && (
                    <span className="mt-4 inline-flex items-center gap-1.5 text-[15px] font-bold text-[color:var(--accent-text)]">
                      {DETAILS}
                      <ArrowRight size={16} weight="bold" aria-hidden="true" className="transition-transform duration-300 group-hover:translate-x-1" />
                    </span>
                  )}
                </Box>
              </li>
            );
          })}
        </ul>
        <SeeAllServices more={more} wrap="mx-auto max-w-[1280px] px-5 pb-16 pt-10 sm:px-8 lg:px-12 lg:pb-[88px]" className="rounded-none border-2 border-ink px-5 py-3 text-[15px] font-bold text-ink hover:bg-ink hover:text-bg" />
        <SeasonList content={content} wrap="mx-auto max-w-[1280px] px-5 pb-16 pt-10 sm:px-8 lg:px-12 lg:pb-[88px]" />
      </div>
    </section>
  );
}
