'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnAbout — about subpage, premium pass (2026-11-09, approved mockup). Story + owner line, and
// the pillars as a HAIRLINE list (short caps over each title) instead of a stack of cards, arriving
// one after another (rv-stagger). Reads about.title/body/pillars + the owner's name when intake
// supplied one. No invented copy. Every colour is a palette token. Fixed design, no skin.
//
// Visual upgrade (Xander, 2026-11-21, canvas "Lawn care template visual upgrade"): the client's
// About photo (images.about.feature) beside the story, the pillars as the hairline ledger in a row
// below. No photo given: no frame, and the story and pillars sit side by side as before.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { CoverImage } from '@/lib/CoverImage';
import { E } from '@/lib/editable';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'lawn-about',
  category: 'about',
  label: 'Lawn / About',
  consumes: ['images.about.feature', 'about.title', 'about.body', 'about.pillars', 'extensions.ownerName', 'images.owner.portrait', 'images.crew.photo'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function LawnAbout({ content = CONTENT }: { content?: SiteContent }) {
  const { about, extensions } = content;
  const ownerName = extensions.ownerName?.trim();
  // 2026-12-20: the owner's own photo beside their name; never stock (Intake › Photos, Owner photo).
  const ownerPhoto = (content.images?.owner?.portrait ?? '').trim();
  // 2026-12-20: with no About photo, the crew or truck photo takes its place (never stock).
  const feature = (content.images?.about?.feature || content.images?.crew?.photo || '').trim();

  return (
    <section id="about" className="bg-bg py-16 lg:py-[112px]">
      <div className={`mx-auto grid max-w-[1120px] gap-10 px-5 sm:px-6 lg:gap-x-[72px] ${feature ? 'items-center lg:grid-cols-[1.15fr_1fr] lg:gap-y-16' : 'items-start lg:grid-cols-[1.05fr_0.95fr]'}`}>
        <div>
          <h2 className="text-balance font-heading text-[clamp(34px,4.4vw,56px)] font-extrabold leading-[1.02] tracking-[-0.025em] text-ink"><Fit ch={15}>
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
              <p className="text-[15.5px] font-bold text-ink">
                <E p="extensions.ownerName">{ownerName}</E>
                <span className="font-normal text-inkSoft"> · Owner</span>
              </p>
            </div>
          ) : null}
        </div>

        {feature && (
          <div className="shadow-brand-3 relative isolate aspect-[4/5] w-full max-w-[460px] overflow-hidden rounded-[22px] lg:justify-self-end">
            <CoverImage url={feature} alt={`${content.brand.name} team`} sizes="(min-width: 1024px) 460px, 100vw" />
          </div>
        )}

        {about.pillars.length > 0 && (
          <ul className={`rv-stagger grid gap-x-8 sm:grid-cols-2 ${feature ? 'lg:col-span-2 lg:grid-cols-4' : 'border-t border-rule'}`}>
            {about.pillars.map((p, i) => (
              <li key={p.k} className={`py-5 ${feature ? 'border-t border-rule' : 'border-b border-rule'}`}>
                <span className="block h-[3px] w-7 rounded-full bg-[color:var(--accent-2)]" aria-hidden="true" />
                <h3 className="mt-3.5 font-heading text-[20px] font-extrabold tracking-[-0.015em] text-ink">
                  <E p={`about.pillars.${i}.t`}>{p.t}</E>
                </h3>
                {p.d ? (
                  <p className="mt-2 text-[15px] leading-[1.55] text-inkSoft">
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
