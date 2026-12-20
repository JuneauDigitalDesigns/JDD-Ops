'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacAbout — Northstar about block, premium pass (2026-11-09), visual upgrade 2026-11-20 (canvas
// About board). Story and owner line on the left, then the pillars as NUMBERED rows (01, 02 and on)
// under a heavy rule; on the right the feature photo (images.about.feature, 4:5, navy wash). The
// offset steel block behind the photo is gone: no drawn shapes. Reads about.title / body / pillars,
// images.about.feature and the owner's name when intake supplied one. No invented copy; the photo
// is omitted when the slot is empty. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';

export const meta = {
  id: 'hvac-about',
  category: 'about',
  label: 'HVAC / About',
  consumes: ['about.eyebrow', 'about.title', 'about.body', 'about.pillars', 'extensions.ownerName', 'images.about.feature', 'images.owner.portrait', 'images.crew.photo'],
  sharedDeps: ['@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function HvacAbout({ content = CONTENT }: { content?: SiteContent }) {
  const { about, extensions, images } = content;
  const ownerName = extensions.ownerName?.trim();
  // 2026-12-20: the owner's own photo beside their name; never stock (Intake › Photos, Owner photo).
  const ownerPhoto = (content.images?.owner?.portrait ?? '').trim();
  // 2026-12-20: with no About photo, the crew or truck photo takes its place (never stock).
  const feature = images.about?.feature || images.crew?.photo;

  return (
    <section id="about" className="bg-bg py-16 lg:py-[112px]">
      <div className={`mx-auto grid max-w-[1120px] items-start gap-12 px-5 sm:px-6 ${feature ? 'lg:grid-cols-[1.15fr_1fr] lg:gap-[72px]' : ''}`}>
        <div>
          {about.eyebrow && (
            <div className="flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-2)]">
              <span className="accent-bar !h-[3px] !w-[34px]" aria-hidden="true" />
              <E p="about.eyebrow">{about.eyebrow}</E>
            </div>
          )}
          <h2 className="mt-[18px] font-heading text-[34px] font-semibold leading-[1.02] tracking-[-0.005em] text-ink lg:text-[56px] [text-wrap:balance]">
            <E p="about.title">{about.title}</E>
          </h2>
          <p className="mt-[22px] max-w-[54ch] text-[17px] leading-[1.65] text-inkSoft lg:text-[19px]">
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

          {about.pillars.length > 0 && (
            <ol className="rv-stagger mt-11 border-t-2 border-ink">
              {about.pillars.map((p, i) => (
                <li key={p.k} className="flex gap-[22px] border-b border-rule py-[22px]">
                  <span className="w-11 shrink-0 font-heading text-[26px] font-semibold leading-none tabular-nums text-accent" aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-heading text-[21px] font-semibold leading-[1.15] text-ink lg:text-[22px]">
                      <E p={`about.pillars.${i}.t`}>{p.t}</E>
                    </h3>
                    {p.d ? (
                      <p className="mt-1.5 text-[15.5px] leading-[1.6] text-inkSoft">
                        <E p={`about.pillars.${i}.d`}>{p.d}</E>
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        {feature && (
          <div className="shadow-brand-3 relative isolate aspect-[4/5] w-full max-w-[480px] overflow-hidden rounded-[14px] lg:justify-self-end">
            <CoverImage url={feature} alt={`${content.brand.name} team`} sizes="(min-width: 1024px) 480px, 100vw" />
            <div className="absolute inset-0 bg-[color:var(--accent-2)] opacity-30 mix-blend-color" aria-hidden="true" />
          </div>
        )}
      </div>
    </section>
  );
}
