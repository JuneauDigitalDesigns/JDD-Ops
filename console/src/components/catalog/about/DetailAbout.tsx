'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailAbout — about block, premium pass (2026-11-09, approved mockup's type and material).
// Mirrors HvacAbout's contract exactly: heading, body and the owner's name when intake supplied
// one on the left; the pillars as the same glass cards as DetailServices on the right (they lift
// and their border turns the accent on hover). Reads about.title / body / pillars and
// extensions.ownerName. No invented copy. Every colour is a palette token: glass is ink at 4% / 9%
// over the bg.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { CoverImage } from '@/lib/CoverImage';
import { E } from '@/lib/editable';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'detail-about',
  category: 'about',
  label: 'Car Detailing / About',
  consumes: ['images.about.feature', 'about.title', 'about.body', 'about.pillars', 'extensions.ownerName', 'images.owner.portrait', 'images.crew.photo'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function DetailAbout({ content = CONTENT }: { content?: SiteContent }) {
  const { about, extensions } = content;
  const ownerName = extensions.ownerName?.trim();
  // 2026-12-20: the owner's own photo beside their name; never stock (Intake › Photos, Owner photo).
  const ownerPhoto = (content.images?.owner?.portrait ?? '').trim();
  // Visual upgrade (Xander, 2026-11-26): the client's About photo beside the story, the pillars as
  // glass cards in a row below. No photo given: no frame, and the layout is as before.
  // 2026-12-20: with no About photo, the crew or truck photo takes its place (never stock).
  const feature = (content.images?.about?.feature || content.images?.crew?.photo || '').trim();

  return (
    <section className="bg-bg py-16 sm:py-[112px]">
      <div className={`mx-auto grid max-w-[1120px] gap-10 px-5 sm:px-6 lg:gap-x-[72px] ${feature ? 'items-center lg:grid-cols-[1.15fr_1fr] lg:gap-y-14' : 'items-start lg:grid-cols-[1.05fr_0.95fr]'}`}>
        <div>
          <h2 className="text-balance font-heading text-[clamp(34px,4.4vw,56px)] font-extrabold leading-[1.02] tracking-[-0.018em] text-ink"><Fit ch={15}>
            <E p="about.title">{about.title}</E>
          </Fit></h2>
          <p className="mt-5 max-w-[54ch] text-[clamp(17px,1.5vw,19.5px)] leading-[1.65] text-inkSoft">
            <E p="about.body">{about.body}</E>
          </p>
          {ownerName ? (
            <div className="mt-5 flex items-center gap-3">
              {ownerPhoto && (
                <span className="relative isolate block h-14 w-14 shrink-0 overflow-hidden bg-bgSoft">
                  <CoverImage url={ownerPhoto} alt={ownerName} sizes="56px" />
                </span>
              )}
              <p className="text-[15px] font-semibold text-ink">
                <E p="extensions.ownerName">{ownerName}</E>
                <span className="font-normal text-inkSoft"> · Owner</span>
              </p>
            </div>
          ) : null}
        </div>

        {feature && (
          <div className="relative isolate aspect-[4/5] w-full max-w-[460px] overflow-hidden rounded-[12px] border border-[color:color-mix(in_srgb,var(--ink)_9%,transparent)] lg:justify-self-end">
            <CoverImage url={feature} alt={`${content.brand.name} team`} sizes="(min-width: 1024px) 460px, 100vw" />
          </div>
        )}

        {about.pillars.length > 0 && (
          <ul className={`rv-stagger grid gap-3.5 ${feature ? 'sm:grid-cols-2 lg:col-span-2 lg:grid-cols-4 lg:gap-4' : ''}`}>
            {about.pillars.map((p, i) => (
              <li
                key={p.k}
                className="rounded-[12px] border border-[color:color-mix(in_srgb,var(--ink)_9%,transparent)] bg-[color:color-mix(in_srgb,var(--ink)_4%,transparent)] px-6 py-5 transition-[border-color,background-color,transform] duration-300 hover:-translate-y-[3px] hover:border-[color:color-mix(in_srgb,var(--accent)_45%,transparent)] hover:bg-[color:color-mix(in_srgb,var(--ink)_6%,transparent)]"
              >
                <h3 className="font-heading text-[20px] font-extrabold tracking-[-0.016em] text-ink">
                  <E p={`about.pillars.${i}.t`}>{p.t}</E>
                </h3>
                {p.d ? (
                  <p className="mt-1.5 text-[15px] leading-[1.55] text-inkSoft">
                    <E p={`about.pillars.${i}.d`}>{p.d}</E>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
