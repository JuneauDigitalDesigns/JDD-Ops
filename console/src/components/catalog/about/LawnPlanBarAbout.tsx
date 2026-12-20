'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnPlanBarAbout — Lawn Plan bar (canvas approved 2026-11-28). Two columns split by a thin line:
// the story (eyebrow, title, body, the owner's name when intake gave one) and the client's About
// photo, square, filling its column. No photo: the story takes the full width. Under them the
// pillars in four columns split by thin lines (two by two on a tablet, one on a phone). No invented
// copy; every colour a palette token. Edit paths keep each pillar's index in the schema.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { CoverImage } from '@/lib/CoverImage';
import { E } from '@/lib/editable';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'lawn-planbar-about',
  category: 'about',
  label: 'Lawn / Plan bar about',
  consumes: ['images.about.feature', 'about.eyebrow', 'about.title', 'about.body', 'about.pillars', 'extensions.ownerName', 'images.owner.portrait', 'images.crew.photo'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function LawnPlanBarAbout({ content = CONTENT }: { content?: SiteContent }) {
  const { about, extensions } = content;
  const ownerName = extensions.ownerName?.trim();
  // 2026-12-20: the owner's own photo beside their name; never stock (Intake › Photos, Owner photo).
  const ownerPhoto = (content.images?.owner?.portrait ?? '').trim();
  // 2026-12-20: with no About photo, the crew or truck photo takes its place (never stock).
  const feature = (content.images?.about?.feature || content.images?.crew?.photo || '').trim();
  const pillars = about.pillars.map((p, i) => ({ p, i })).filter(({ p }) => p.t?.trim());

  return (
    <section id="about" className="border-t border-rule bg-bg">
      <div className={`mx-auto grid max-w-[1280px] px-5 sm:px-8 lg:px-12 ${feature ? 'lg:grid-cols-2' : ''}`}>
        <div className="flex min-w-0 flex-col justify-center py-14 lg:py-[88px] lg:pr-14">
          {about.eyebrow?.trim() && (
            <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-[color:var(--accent-text)]">
              <E p="about.eyebrow">{about.eyebrow}</E>
            </p>
          )}
          <h2 className="mt-4 text-balance font-heading text-[clamp(34px,3.6vw,52px)] font-extrabold leading-[1] tracking-[-0.025em] text-ink"><Fit ch={15}>
            <E p="about.title">{about.title}</E>
          </Fit></h2>
          <p className="mt-6 max-w-[56ch] text-[17px] leading-[1.65] text-inkSoft sm:text-[19px]">
            <E p="about.body">{about.body}</E>
          </p>
          {ownerName ? (
            <div className="mt-6 flex items-center gap-3">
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
          <div className="relative isolate min-h-[320px] overflow-hidden bg-bgSoft max-lg:mb-14 lg:min-h-[520px] lg:border-l lg:border-rule">
            <CoverImage url={feature} alt={`${content.brand.name} team`} sizes="(min-width: 1024px) 640px, 100vw" />
          </div>
        )}
      </div>

      {pillars.length > 0 && (
        <div className="border-t border-rule">
          <ul className="rv-stagger mx-auto grid max-w-[1280px] px-5 sm:grid-cols-2 sm:px-8 lg:grid-cols-4 lg:px-12">
            {pillars.map(({ p, i }, k) => (
              <li
                key={p.k || i}
                className={`min-w-0 py-9 lg:py-14 ${k % 2 ? 'sm:max-lg:border-l sm:max-lg:border-rule sm:max-lg:pl-8' : 'sm:max-lg:pr-8'} ${k >= 2 ? 'sm:max-lg:border-t sm:max-lg:border-rule' : ''} ${k ? 'max-sm:border-t max-sm:border-rule' : ''} ${k % 4 ? 'lg:border-l lg:border-rule lg:pl-8' : ''} ${k % 4 !== 3 ? 'lg:pr-8' : ''}`}
              >
                <h3 className="font-heading text-[21px] font-extrabold tracking-[-0.015em] text-ink">
                  <E p={`about.pillars.${i}.t`}>{p.t}</E>
                </h3>
                {p.d ? (
                  <p className="mt-2.5 text-[15.5px] leading-[1.6] text-inkSoft">
                    <E p={`about.pillars.${i}.d`}>{p.d}</E>
                  </p>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
