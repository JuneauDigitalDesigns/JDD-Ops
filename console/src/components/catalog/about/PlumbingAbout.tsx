'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingAbout — about block, premium pass (2026-11-09, approved mockup's shared language).
// Mirrors HvacAbout's contract with plumbing tokens: about.title / body and the owner's name when
// intake supplied one on the left; the pillars on the right as 20px cards, each with a short
// accent-bar, that lift on hover and arrive in a scroll stagger. No invented copy.
// Every colour is a palette token. Fixed design, no skin.
//
// Visual upgrade (Xander, 2026-11-21, canvas "Plumbing template visual upgrade"): the story and the
// owner beside the client's About photo (images.about.feature), the pillars as cards in a row
// below. No photo given: no frame, and the story and pillars sit side by side as before.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { CoverImage } from '@/lib/CoverImage';
import { E } from '@/lib/editable';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'plumbing-about',
  category: 'about',
  label: 'Plumbing / About',
  consumes: ['images.about.feature', 'about.title', 'about.body', 'about.pillars', 'extensions.ownerName', 'images.owner.portrait', 'images.crew.photo'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function PlumbingAbout({ content = CONTENT }: { content?: SiteContent }) {
  const { about, extensions } = content;
  const ownerName = extensions.ownerName?.trim();
  // 2026-12-20: the owner's own photo beside their name; never stock (Intake › Photos, Owner photo).
  const ownerPhoto = (content.images?.owner?.portrait ?? '').trim();
  // 2026-12-20: with no About photo, the crew or truck photo takes its place (never stock).
  const feature = (content.images?.about?.feature || content.images?.crew?.photo || '').trim();

  return (
    <section className="bg-bg py-16 lg:py-[112px]">
      <div className={`mx-auto grid max-w-[1120px] gap-10 px-5 sm:px-6 lg:gap-x-[72px] ${feature ? 'items-center lg:grid-cols-[1.15fr_1fr] lg:gap-y-14' : 'items-start lg:grid-cols-[1.05fr_0.95fr] lg:gap-y-10'}`}>
        <div>
          <h2 className="font-heading text-[clamp(34px,4.4vw,54px)] font-extrabold leading-[1.02] tracking-[-0.022em] text-ink"><Fit ch={15}>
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
          <div className="shadow-brand-3 relative isolate aspect-[4/5] w-full max-w-[460px] overflow-hidden rounded-[20px] lg:justify-self-end">
            <CoverImage url={feature} alt={`${content.brand.name} team`} sizes="(min-width: 1024px) 460px, 100vw" />
          </div>
        )}

        {about.pillars.length > 0 && (
          <ul className={`rv-stagger grid gap-3.5 ${feature ? 'sm:grid-cols-2 lg:col-span-2 lg:grid-cols-4 lg:gap-5' : ''}`}>
            {about.pillars.map((p, i) => (
              <li
                key={p.k}
                className="hover-lift shadow-brand-1 rounded-[20px] border border-rule bg-bg px-6 py-5 hover:border-[color:var(--accent-2)] hover:shadow-[0_2px_6px_rgba(16,33,46,0.08),0_14px_30px_-12px_rgba(16,33,46,0.24)]"
              >
                <span className="accent-bar !h-[3px] !w-7" aria-hidden="true" />
                <h3 className="mt-3 font-heading text-[20px] font-extrabold tracking-[-0.02em] text-ink">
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
