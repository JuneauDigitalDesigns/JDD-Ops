'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingHorizonServices — Roofing Horizon (canvas approved 2026-11-28). Photo-topped columns with
// no card edges and no rules: the service's own photo (16:9, small corners), its tag, its name and
// its line. Three across on a desktop, two on a tablet, one on a phone. A service with a page of its
// own links there as a whole; one without is plain text. A service with no photo is the words alone.
// Also used on /services.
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
  id: 'roofing-horizon-services',
  category: 'services',
  label: 'Roofing / Horizon photo columns',
  consumes: ['about.seasons', 'services.eyebrow', 'services.title', 'services.sub', 'services.items', 'servicePages'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/fitHeading', '@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable', '@/lib/serviceLinks', '@/lib/sectionCaps', '@/lib/SeeAllServices'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function RoofingHorizonServices({ content = CONTENT, home = false }: { content?: SiteContent; home?: boolean }) {
  const { services } = content;
  // On the home page, the first HOME_SERVICES of them and a button to the rest (lib/sectionCaps.ts).
  const all = serviceRefs(content);
  if (!all.length) return null;
  const { shown: refs, more } = homeServices(all, HOME_SERVICES.RoofingHorizonServices, home);

  return (
    <section className="bg-bg py-16 lg:py-[120px]">
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-12">
        <div className="grid gap-6 lg:grid-cols-2 lg:items-end lg:gap-16">
          <div>
            {services.eyebrow && (
              <p className="flex items-center gap-3 text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
                <span className="h-[2px] w-[22px] shrink-0 bg-accent" aria-hidden="true" />
                <E p="services.eyebrow">{services.eyebrow}</E>
              </p>
            )}
            <h2 className="mt-4 font-heading text-[clamp(36px,4vw,56px)] font-extrabold leading-[0.98] tracking-[-0.015em] text-ink"><Fit ch={16}>
              <E p="services.title">{services.title}</E>
            </Fit></h2>
          </div>
          {services.sub && (
            <p className="max-w-[52ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[19px]">
              <E p="services.sub">{services.sub}</E>
            </p>
          )}
        </div>

        <ul className="rv-stagger mt-12 grid gap-x-8 gap-y-14 sm:grid-cols-2 lg:mt-16 lg:grid-cols-3 lg:gap-y-16">
          {refs.map((ref) => {
            const i = ref.index;
            const item = services.items[i];
            const Box = ref.href ? 'a' : 'div';
            const photo = item.image?.url?.trim();
            return (
              <li key={ref.slug} id={ref.slug} className="scroll-mt-24">
                <Box {...(ref.href ? { href: ref.href } : {})} className="group block">
                  {photo && (
                    <span className="relative isolate mb-5 block aspect-[16/9] overflow-hidden rounded-[6px] bg-bgSoft">
                      <CoverImage url={photo} alt={item.image?.alt || item.t} sizes="(min-width: 1024px) 400px, (min-width: 640px) 50vw, 100vw" />
                    </span>
                  )}
                  {item.tag && (
                    <span className="block text-[12px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
                      <E p={`services.items.${i}.tag`}>{item.tag}</E>
                    </span>
                  )}
                  <h3 className="mt-2 flex items-start gap-2 font-heading text-[24px] font-extrabold leading-[1.08] tracking-[-0.01em] text-ink transition-colors group-hover:text-[color:var(--accent-text)] lg:text-[27px]">
                    <E p={`services.items.${i}.t`}>{item.t}</E>
                    {ref.href && <ArrowRight size={20} weight="bold" aria-hidden="true" className="mt-1.5 shrink-0 text-[color:var(--accent-text)] transition-transform duration-300 group-hover:translate-x-1" />}
                  </h3>
                  {item.d?.trim() && (
                    <p className="mt-2.5 text-[16px] leading-[1.6] text-inkSoft">
                      <E p={`services.items.${i}.d`}>{item.d}</E>
                    </p>
                  )}
                </Box>
              </li>
            );
          })}
        </ul>
        <SeeAllServices more={more} wrap="mt-12 lg:mt-16" className="rounded-[4px] border-2 border-ink px-5 py-3 text-[15px] font-bold text-ink hover:bg-ink hover:text-bg" />
        <SeasonList content={content} className="mt-12 lg:mt-14" />
      </div>
    </section>
  );
}
