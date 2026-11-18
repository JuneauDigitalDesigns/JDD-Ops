'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashAbout — pressure washing about block (Xander approved the mockup 2026-11-18). The client's
// crew or rig photo (images.about.feature, through <CoverImage>) beside the story: the clean line,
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
  consumes: ['about.eyebrow', 'about.title', 'about.body', 'about.pillars', 'extensions.ownerName', 'images.about.feature'],
  sharedDeps: ['@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function WashAbout({ content = CONTENT }: { content?: SiteContent }) {
  const { about, extensions, images } = content;
  const ownerName = extensions.ownerName?.trim();
  const feature = images.about?.feature;
  const pillars = about.pillars.filter((p) => p.t?.trim());

  return (
    <section id="about" className="border-y border-rule bg-bg py-16 lg:py-24">
      <div className={`mx-auto grid max-w-[1120px] items-center gap-10 px-5 sm:px-6 ${feature ? 'lg:grid-cols-[0.95fr_1.05fr] lg:gap-16' : ''}`}>
        {feature && (
          <div className="shadow-brand-3 relative isolate aspect-[4/3] overflow-hidden rounded-[14px] bg-bgSoft">
            <CoverImage url={feature} alt={`${content.brand.name} team`} sizes="(min-width: 1024px) 50vw, 100vw" />
            <span
              className="absolute bottom-0 left-[18%] h-full w-[5px] bg-[color:var(--accent-2)] [transform:skewX(-24deg)]"
              aria-hidden="true"
            />
          </div>
        )}
        <div>
          <span className="block h-1 w-11 bg-[color:var(--accent-2)] [transform:skewX(-24deg)]" aria-hidden="true" />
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
            <p className="mt-5 text-[15px] font-semibold text-ink">
              <E p="extensions.ownerName">{ownerName}</E>
              <span className="font-normal text-inkSoft"> · Owner</span>
            </p>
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
