'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingDeskServices — Plumbing Front desk (canvas approved 2026-11-28). The page's one centred
// column: the short accent rule, the eyebrow, the heading and the line, then one row per service
// split by hairlines (its name with its tag, its line, and "Details →" when it has a page of its
// own, the whole row a link). Under the list, wider than the column, the services' own photos in
// a row of up to three, each a link to its page; only services that have a photo are drawn there.
// Also used on /services.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { SeasonList } from '@/lib/ClientFacts';
import { CoverImage } from '@/lib/CoverImage';
import { serviceRefs } from '@/lib/serviceLinks';
import { HOME_SERVICES, homeServices } from '@/lib/sectionCaps';
import { SeeAllServices } from '@/lib/SeeAllServices';

export const meta = {
  id: 'plumbing-desk-services',
  category: 'services',
  label: 'Plumbing / Front desk service rows',
  consumes: ['about.seasons', 'services.eyebrow', 'services.title', 'services.sub', 'services.items', 'servicePages'],
  sharedDeps: ['@/lib/ClientFacts', '@/lib/CoverImage', '@/lib/editable', '@/lib/serviceLinks', '@/lib/sectionCaps', '@/lib/SeeAllServices'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function PlumbingDeskServices({ content = CONTENT, home = false }: { content?: SiteContent; home?: boolean }) {
  const { services } = content;
  // On the home page, the first HOME_SERVICES of them and a button to the rest (lib/sectionCaps.ts).
  const all = serviceRefs(content);
  if (!all.length) return null;
  const { shown: refs, more } = homeServices(all, HOME_SERVICES.PlumbingDeskServices, home);
  const pics = refs.filter((r) => services.items[r.index].image?.url?.trim()).slice(0, 3);

  return (
    <section className="bg-bg px-5 pt-[72px] sm:px-6 lg:pt-[112px]">
      <div className="mx-auto max-w-[760px]">
        <div className="mb-10 grid justify-items-center gap-4 text-center lg:mb-11">
          <span className="block h-1 w-11 rounded-full bg-accent" aria-hidden="true" />
          {services.eyebrow && (
            <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
              <E p="services.eyebrow">{services.eyebrow}</E>
            </p>
          )}
          <h2 className="text-balance font-heading text-[29px] font-extrabold leading-[1.08] tracking-[-0.025em] text-ink sm:text-[clamp(32px,3.2vw,46px)]">
            <E p="services.title">{services.title}</E>
          </h2>
          {services.sub && (
            <p className="max-w-[52ch] text-[17px] leading-[1.55] text-inkSoft sm:text-[19px]">
              <E p="services.sub">{services.sub}</E>
            </p>
          )}
        </div>

        <ul className="rv-stagger border-b border-rule">
          {refs.map((ref) => {
            const i = ref.index;
            const item = services.items[i];
            const Box = ref.href ? 'a' : 'div';
            return (
              <li key={ref.slug} id={ref.slug} className="scroll-mt-24 border-t border-rule">
                <Box
                  {...(ref.href ? { href: ref.href } : {})}
                  className="group grid gap-x-7 gap-y-1.5 py-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                >
                  <h3 className="flex flex-wrap items-center gap-x-3 gap-y-2 font-heading text-[21px] font-extrabold leading-[1.2] tracking-[-0.015em] text-ink transition-colors group-hover:text-[color:var(--accent-text)] sm:text-[22px]">
                    <E p={`services.items.${i}.t`}>{item.t}</E>
                    {item.tag && (
                      <span className="rounded-[4px] bg-bgSoft px-2.5 py-1 font-sans text-[12.5px] font-bold tracking-[0.04em] text-ink">
                        <E p={`services.items.${i}.tag`}>{item.tag}</E>
                      </span>
                    )}
                  </h3>
                  {ref.href && (
                    <span className="whitespace-nowrap font-bold text-[color:var(--accent-text)] sm:row-span-2 sm:col-start-2 sm:row-start-1">Details →</span>
                  )}
                  {item.d?.trim() && (
                    <p className="text-[16px] leading-[1.6] text-inkSoft sm:col-start-1">
                      <E p={`services.items.${i}.d`}>{item.d}</E>
                    </p>
                  )}
                </Box>
              </li>
            );
          })}
        </ul>
        <SeeAllServices more={more} wrap="mt-9 flex justify-center" className="rounded-full bg-accent px-6 py-3 text-[15px] font-bold text-accentFg hover:brightness-95" />
        <SeasonList content={content} className="mt-12 lg:mt-14" />
      </div>

      {pics.length > 0 && (
        <ul className="mx-auto mt-14 grid max-w-[1120px] gap-7 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
          {pics.map((ref) => {
            const item = services.items[ref.index];
            const Box = ref.href ? 'a' : 'div';
            return (
              <li key={ref.slug}>
                <Box {...(ref.href ? { href: ref.href } : {})} className="group block">
                  <span className="relative isolate block aspect-[4/3] overflow-hidden rounded-[6px] bg-bgSoft">
                    <CoverImage url={item.image!.url} alt={item.image?.alt || item.t} sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw" />
                  </span>
                  <span className="mt-3.5 flex justify-between gap-3 font-bold text-ink">
                    <span className="transition-colors group-hover:text-[color:var(--accent-text)]"><E p={`services.items.${ref.index}.t`}>{item.t}</E></span>
                    {ref.href && <span className="whitespace-nowrap text-[color:var(--accent-text)]">Details →</span>}
                  </span>
                </Box>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
