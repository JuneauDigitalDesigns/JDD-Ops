'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingDeskAbout — Plumbing Front desk (canvas approved 2026-11-28). Right under the About
// page's header: the client's About photo (images.about.feature) as the header's band, about half
// the hero's height, cropped to fill and set in to the page margins (the header's own band steps
// aside for it: PlumbingDeskPageHeader). Then the centred column: the short accent rule, the story
// (about.title, about.body), the owner's line when intake gave a name, and the pillars as rows split
// by hairlines, each title beside its line. No photo given: no band, the header keeps its own.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';

export const meta = {
  id: 'plumbing-desk-about',
  category: 'about',
  label: 'Plumbing / Front desk about',
  consumes: ['images.about.feature', 'about.eyebrow', 'about.title', 'about.body', 'about.pillars', 'extensions.ownerName', 'images.owner.portrait', 'images.crew.photo'],
  sharedDeps: ['@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function PlumbingDeskAbout({ content = CONTENT }: { content?: SiteContent }) {
  const { about, extensions } = content;
  const ownerName = extensions.ownerName?.trim();
  // 2026-12-20: the owner's own photo beside their name; never stock (Intake › Photos, Owner photo).
  const ownerPhoto = (content.images?.owner?.portrait ?? '').trim();
  // 2026-12-20: with no About photo, the crew or truck photo takes its place (never stock).
  const feature = (content.images?.about?.feature || content.images?.crew?.photo || '').trim();
  const pillars = about.pillars.map((p, i) => ({ p, i })).filter(({ p }) => p.t?.trim());

  return (
    <section id="about" className="bg-bg pb-[72px] lg:pb-[112px]">
      {feature && (
        <div data-desk-about-photo="" className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="relative isolate h-[220px] overflow-hidden rounded-[6px] bg-bgSoft sm:h-[300px] lg:h-[380px]">
            <CoverImage url={feature} alt={`${content.brand.name} team`} sizes="100vw" />
          </div>
        </div>
      )}

      <div className="mx-auto max-w-[760px] px-5 pt-[72px] sm:px-6 lg:pt-[104px]">
        <div className="grid justify-items-center gap-4 text-center">
          <span className="block h-1 w-11 rounded-full bg-accent" aria-hidden="true" />
          {about.eyebrow && (
            <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
              <E p="about.eyebrow">{about.eyebrow}</E>
            </p>
          )}
          <h2 className="text-balance font-heading text-[29px] font-extrabold leading-[1.08] tracking-[-0.025em] text-ink sm:text-[clamp(32px,3.2vw,46px)]">
            <E p="about.title">{about.title}</E>
          </h2>
          <p className="max-w-[58ch] text-[17px] leading-[1.65] text-inkSoft sm:text-[19px]">
            <E p="about.body">{about.body}</E>
          </p>
          {ownerName ? (
            <div className="flex items-center gap-3">
              {ownerPhoto && (
                <span className="relative isolate block h-14 w-14 shrink-0 overflow-hidden bg-bgSoft">
                  <CoverImage url={ownerPhoto} alt={ownerName} sizes="56px" />
                </span>
              )}
              <p className="text-[16px] font-bold text-ink">
                <E p="extensions.ownerName">{ownerName}</E>
                <span className="font-medium text-inkSoft"> · Owner</span>
              </p>
            </div>
          ) : null}
        </div>

        {pillars.length > 0 && (
          <ul className="rv-stagger mt-12 border-b border-rule">
            {pillars.map(({ p, i }) => (
              <li key={p.k || i} className="grid gap-1.5 border-t border-rule py-6 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:gap-7">
                <h3 className="font-heading text-[20px] font-extrabold leading-[1.2] tracking-[-0.015em] text-ink sm:text-[21px]">
                  <E p={`about.pillars.${i}.t`}>{p.t}</E>
                </h3>
                {p.d ? (
                  <p className="text-[16px] leading-[1.6] text-inkSoft">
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
