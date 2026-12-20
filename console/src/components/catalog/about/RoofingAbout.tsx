'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingAbout — about subpage, premium pass (2026-11-09, approved mockup's roofing language).
// No home-page pane in the mockup (about is subpage-only, like HvacAbout). Title + body + the
// owner's name on the left; on the right the pillars as hairline rows (no cards, no icons), each
// with a small accent square like the coverage index, arriving one after another (rv-stagger).
// Reads about.title/body/pillars + the owner's name when intake supplied one. No invented copy.
// Colours are palette tokens (ink, ink-soft, rule, accent).
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'roofing-about',
  category: 'about',
  label: 'Roofing / About',
  consumes: ['images.about.feature', 'about.title', 'about.body', 'about.pillars', 'extensions.ownerName', 'images.owner.portrait', 'images.crew.photo'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function RoofingAbout({ content = CONTENT }: { content?: SiteContent }) {
  const { about, extensions } = content;
  const ownerName = extensions.ownerName?.trim();
  // 2026-12-20: the owner's own photo beside their name; never stock (Intake › Photos, Owner photo).
  const ownerPhoto = (content.images?.owner?.portrait ?? '').trim();
  // The client's About photo (visual upgrade, 2026-11-21): Roofing never drew the slot before.
  // 2026-12-20: with no About photo, the crew or truck photo takes its place (never stock).
  const feature = (content.images?.about?.feature || content.images?.crew?.photo || '').trim();

  return (
    <section id="about" className="bg-bg py-16 lg:py-[120px]">
      <div className={`mx-auto grid max-w-[1120px] items-start gap-12 px-5 sm:px-6 ${feature ? 'lg:grid-cols-[1.15fr_1fr] lg:gap-[72px]' : ''}`}>
        <div>
          <h2 className="font-heading text-[clamp(34px,4.6vw,58px)] font-extrabold leading-[0.98] tracking-[-0.024em] text-ink"><Fit ch={14}>
            <E p="about.title">{about.title}</E>
          </Fit></h2>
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
                <span className="font-medium text-inkSoft"> · Owner</span>
              </p>
            </div>
          ) : null}

          {about.pillars.length > 0 && (
            <ul className="rv-stagger mt-11 border-t-2 border-ink">
              {about.pillars.map((p, i) => (
                <li key={p.k} className="flex gap-[18px] border-b border-rule py-[22px]">
                  <span className="mt-[9px] h-[9px] w-[9px] shrink-0 bg-accent" aria-hidden="true" />
                  <div className="min-w-0">
                    <h3 className="font-heading text-[21px] font-extrabold leading-[1.15] tracking-[-0.024em] text-ink lg:text-[22px]">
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
            </ul>
          )}
        </div>

        {feature && (
          <div className="shadow-brand-3 relative isolate aspect-[4/5] w-full max-w-[480px] overflow-hidden rounded-[4px_4px_6px_6px] lg:justify-self-end">
            <CoverImage url={feature} alt={`${content.brand.name} team`} sizes="(min-width: 1024px) 480px, 100vw" />
          </div>
        )}
      </div>
    </section>
  );
}
