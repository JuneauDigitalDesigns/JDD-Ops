'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashAbout — pressure washing about block (Xander approved the mockup 2026-11-18). The client's
// crew or rig photo (images.about.feature, through <CoverImage>) beside the story, drawn whole: the lime bar,
// eyebrow, heading and body, the owner line when intake supplied a name, and the differentiators
// the client picked (about.pillars) as a checked list. No invented copy: the photo, owner line and
// list are each omitted when the client gave none. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Check } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';

export const meta = {
  id: 'wash-about',
  category: 'about',
  label: 'Pressure Washing / About',
  consumes: ['about.eyebrow', 'about.title', 'about.body', 'about.pillars', 'extensions.ownerName', 'images.about.feature', 'images.owner.portrait', 'images.crew.photo'],
  sharedDeps: ['@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function WashAbout({ content = CONTENT }: { content?: SiteContent }) {
  const { about, extensions, images } = content;
  const ownerName = extensions.ownerName?.trim();
  // 2026-12-20: the owner's own photo beside their name; never stock (Intake › Photos, Owner photo).
  const ownerPhoto = (content.images?.owner?.portrait ?? '').trim();
  // 2026-12-20: with no About photo, the crew or truck photo takes its place (never stock).
  const feature = images.about?.feature || images.crew?.photo;
  const pillars = about.pillars.filter((p) => p.t?.trim());

  return (
    <section id="about" className="border-y border-rule bg-bg py-16 lg:py-24">
      <div className={`mx-auto grid max-w-[1120px] items-center gap-10 px-5 sm:px-6 ${feature ? 'lg:grid-cols-[0.95fr_1.05fr] lg:gap-16' : ''}`}>
        {feature && (
          <div className="shadow-brand-3 relative isolate aspect-[4/3] overflow-hidden rounded-[14px] bg-bgSoft">
            <CoverImage url={feature} alt={`${content.brand.name} team`} sizes="(min-width: 1024px) 50vw, 100vw" />
          </div>
        )}
        <div>
          <span className="block h-1 w-11 bg-[color:var(--accent-2)]" aria-hidden="true" />
          {about.eyebrow && (
            <p className="mt-4 text-[13px] font-bold uppercase tracking-[0.14em] text-accent">
              <E p="about.eyebrow">{about.eyebrow}</E>
            </p>
          )}
          <h2 className="mt-3 font-heading text-[32px] font-bold leading-[1.05] tracking-[-0.02em] text-ink lg:text-[42px]">
            <E p="about.title">{about.title}</E>
          </h2>
          <p className="mt-4 max-w-[52ch] text-[17px] leading-[1.65] text-inkSoft">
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

          {pillars.length > 0 && (
            <ul className="rv-stagger mt-8 grid gap-3 sm:grid-cols-2">
              {about.pillars.map((p, i) =>
                p.t?.trim() ? (
                  <li key={p.k || i} className="flex items-start gap-3 rounded-[10px] bg-bgSoft px-4 py-3.5">
                    <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-accentFg" aria-hidden="true">
                      <Check size={13} weight="bold" />
                    </span>
                    <span className="min-w-0">
                      <b className="block text-[15.5px] font-semibold leading-[1.35] text-ink"><E p={`about.pillars.${i}.t`}>{p.t}</E></b>
                      {p.d ? (
                        <span className="mt-1 block text-[14px] leading-[1.55] text-inkSoft"><E p={`about.pillars.${i}.d`}>{p.d}</E></span>
                      ) : null}
                    </span>
                  </li>
                ) : null,
              )}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
