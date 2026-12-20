'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailLanesAbout — the Car detailing Lanes about block (Xander approved the canvas "Car detailing
// Lanes template mockup" on 2026-11-28): the title, the story and the owner's name (when intake gave
// one) beside the client's About photo (images.about.feature, when given), then the pillars as
// full-width rows split by hairlines: the pillar's icon, its title in the heading face, its line.
// Reads about.title / body / pillars and extensions.ownerName. No invented copy; every colour is a
// palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { CoverImage } from '@/lib/CoverImage';
import { E } from '@/lib/editable';
import { pillarIcon } from '@/lib/icons';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'detail-lanes-about',
  category: 'about',
  label: 'Car Detailing Lanes / About',
  consumes: ['images.about.feature', 'about.title', 'about.body', 'about.pillars', 'extensions.ownerName', 'images.owner.portrait', 'images.crew.photo'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@/lib/editable', '@/lib/icons'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function DetailLanesAbout({ content = CONTENT }: { content?: SiteContent }) {
  const { about, extensions } = content;
  const ownerName = extensions.ownerName?.trim();
  // 2026-12-20: the owner's own photo beside their name; never stock (Intake › Photos, Owner photo).
  const ownerPhoto = (content.images?.owner?.portrait ?? '').trim();
  // 2026-12-20: with no About photo, the crew or truck photo takes its place (never stock).
  const feature = (content.images?.about?.feature || content.images?.crew?.photo || '').trim();
  const pillars = about.pillars.map((p, i) => ({ p, i })).filter(({ p }) => p.t?.trim());

  return (
    <section className="bg-bg py-16 sm:py-[112px]">
      <div className="mx-auto max-w-[1248px] px-5 sm:px-8 lg:px-12">
        <div className={`grid items-center gap-10 ${feature ? 'lg:grid-cols-[7fr_5fr] lg:gap-16' : ''}`}>
          <div>
            <h2 className="text-balance font-heading text-[clamp(32px,3.2vw,46px)] font-bold leading-[1.06] tracking-[-0.03em] text-ink"><Fit ch={18}>
              <E p="about.title">{about.title}</E>
            </Fit></h2>
            <p className="mt-6 max-w-[58ch] text-[18px] leading-[1.65] text-inkSoft sm:text-[19px]">
              <E p="about.body">{about.body}</E>
            </p>
            {ownerName ? (
              <div className="mt-5 flex items-center gap-3">
                {ownerPhoto && (
                  <span className="relative isolate block h-14 w-14 shrink-0 overflow-hidden bg-bgSoft">
                    <CoverImage url={ownerPhoto} alt={ownerName} sizes="56px" />
                  </span>
                )}
                <p className="text-[15.5px] font-semibold text-ink">
                  <E p="extensions.ownerName">{ownerName}</E>
                  <span className="font-normal text-inkSoft"> · Owner</span>
                </p>
              </div>
            ) : null}
          </div>
          {feature && (
            <div className="relative isolate aspect-[4/3] w-full overflow-hidden rounded-[4px] bg-bgSoft">
              <CoverImage url={feature} alt={`${content.brand.name} team`} sizes="(min-width: 1024px) 480px, 100vw" />
            </div>
          )}
        </div>

        {pillars.length > 0 && (
          <ul className="rv-stagger mt-14 border-b border-rule sm:mt-16">
            {pillars.map(({ p, i }) => {
              const Icon = pillarIcon(p.icon, p.k);
              return (
                <li key={p.k || i} className="grid items-center gap-x-8 gap-y-2 border-t border-rule py-7 sm:grid-cols-[48px_minmax(0,3fr)_minmax(0,5fr)]">
                  {Icon ? <Icon size={30} weight="fill"className="text-[color:var(--accent-text)] max-sm:hidden" aria-hidden="true" /> : <span className="max-sm:hidden" />}
                  <h3 className="font-heading text-[22px] font-bold tracking-[-0.02em] text-ink">
                    <E p={`about.pillars.${i}.t`}>{p.t}</E>
                  </h3>
                  {p.d ? (
                    <p className="text-[16.5px] leading-[1.6] text-inkSoft">
                      <E p={`about.pillars.${i}.d`}>{p.d}</E>
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
