'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingHorizonAbout — Roofing Horizon (canvas approved 2026-11-28, About page). The client's own
// story set large beside its heading, the owner's name under it; the About photo edge to edge when
// the client gave one; then the pillars as top-ruled columns (four across on a desktop), each with
// its line. No pillars, no columns; no photo, no photo band.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'roofing-horizon-about',
  category: 'about',
  label: 'Roofing / Horizon about',
  consumes: ['images.about.feature', 'about.eyebrow', 'about.title', 'about.body', 'about.pillars', 'extensions.ownerName', 'images.owner.portrait', 'images.crew.photo'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function RoofingHorizonAbout({ content = CONTENT }: { content?: SiteContent }) {
  const { about, extensions } = content;
  const ownerName = extensions.ownerName?.trim();
  // 2026-12-20: the owner's own photo beside their name; never stock (Intake › Photos, Owner photo).
  const ownerPhoto = (content.images?.owner?.portrait ?? '').trim();
  // 2026-12-20: with no About photo, the crew or truck photo takes its place (never stock).
  const feature = (content.images?.about?.feature || content.images?.crew?.photo || '').trim();
  const pillars = about.pillars.map((p, i) => ({ p, i })).filter(({ p }) => p.t?.trim());

  return (
    <section id="about" className="bg-bg py-16 lg:py-[120px]">
      <div className="mx-auto grid max-w-[1280px] gap-8 px-5 sm:px-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-[72px] lg:px-12">
        <div>
          {about.eyebrow && (
            <p className="flex items-center gap-3 text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
              <span className="h-[2px] w-[22px] shrink-0 bg-accent" aria-hidden="true" />
              <E p="about.eyebrow">{about.eyebrow}</E>
            </p>
          )}
          <h2 className="mt-4 font-heading text-[clamp(34px,3.6vw,50px)] font-extrabold leading-[0.98] tracking-[-0.015em] text-ink"><Fit ch={14}>
            <E p="about.title">{about.title}</E>
          </Fit></h2>
        </div>
        <div>
          <p className="max-w-[56ch] text-[20px] font-medium leading-[1.5] text-ink lg:text-[clamp(22px,2.2vw,30px)] lg:leading-[1.42]">
            <E p="about.body">{about.body}</E>
          </p>
          {ownerName ? (
            <div className="mt-6 flex items-center gap-3">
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
      </div>

      {feature && (
        <div className="relative isolate mt-14 h-[260px] overflow-hidden bg-bgSoft sm:h-[380px] lg:mt-20 lg:h-[500px]">
          <CoverImage url={feature} alt={`${content.brand.name} team`} sizes="100vw" />
        </div>
      )}

      {pillars.length > 0 && (
        <ul className="rv-stagger mx-auto mt-14 grid max-w-[1280px] gap-8 px-5 sm:grid-cols-2 sm:px-8 lg:mt-20 lg:grid-cols-4 lg:px-12">
          {pillars.map(({ p, i }) => (
            <li key={p.k || i} className="border-t-[3px] border-accent pt-5">
              <h3 className="font-heading text-[21px] font-extrabold leading-[1.15] tracking-[-0.01em] text-ink lg:text-[22px]">
                <E p={`about.pillars.${i}.t`}>{p.t}</E>
              </h3>
              {p.d ? (
                <p className="mt-2 text-[16px] leading-[1.6] text-inkSoft">
                  <E p={`about.pillars.${i}.d`}>{p.d}</E>
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
