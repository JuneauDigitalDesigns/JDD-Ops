'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFrameAbout — the HVAC Full frame about band (Xander approved the canvas "HVAC Full frame
// template mockup" on 2026-11-28). The client's About photo (images.about.feature) runs edge to edge;
// the eyebrow, heading, story, the owner line and the client's own points (about.pillars) sit on a
// solid block at its upper left. Without a photo the block stands on the soft band. On a phone the
// photo comes first and the block follows it. No invented copy: the photo, owner line and points
// each show only when given. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Check } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';

export const meta = {
  id: 'hvac-frame-about',
  category: 'about',
  label: 'HVAC Full frame / About',
  consumes: ['about.eyebrow', 'about.title', 'about.body', 'about.pillars', 'extensions.ownerName', 'images.about.feature', 'images.owner.portrait', 'images.crew.photo'],
  sharedDeps: ['@/lib/CoverImage', '@phosphor-icons/react', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function HvacFrameAbout({ content = CONTENT }: { content?: SiteContent }) {
  const { about, extensions, images } = content;
  const ownerName = extensions.ownerName?.trim();
  // 2026-12-20: the owner's own photo beside their name; never stock (Intake › Photos, Owner photo).
  const ownerPhoto = (content.images?.owner?.portrait ?? '').trim();
  // 2026-12-20: with no About photo, the crew or truck photo takes its place (never stock).
  const feature = (images.about?.feature || images.crew?.photo)?.trim();
  const pillars = about.pillars.map((p, i) => ({ p, i })).filter(({ p }) => p.t?.trim());

  const block = (
    <div className={`bg-inkPanel px-5 py-9 text-onInk sm:px-8 lg:rounded-[6px] lg:p-11 ${feature ? 'lg:absolute lg:left-12 lg:top-20 lg:max-w-[600px]' : 'mx-auto max-w-[760px] rounded-[6px]'}`}>
      {about.eyebrow && (
        <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-[color:var(--accent-2)]"><E p="about.eyebrow">{about.eyebrow}</E></p>
      )}
      <h2 className="mt-3.5 font-heading text-[clamp(30px,3vw,40px)] font-bold leading-[1.08] tracking-[-0.025em] text-onInk">
        <E p="about.title">{about.title}</E>
      </h2>
      <p className="mt-4 text-[16.5px] leading-[1.65] text-onInkSoft"><E p="about.body">{about.body}</E></p>
      {ownerName ? (
        <div className="mt-4 flex items-center gap-3">
          {ownerPhoto && (
            <span className="relative isolate block h-14 w-14 shrink-0 overflow-hidden bg-bgSoft">
              <CoverImage url={ownerPhoto} alt={ownerName} sizes="56px" />
            </span>
          )}
          <p className="text-[15px] font-semibold text-onInk">
            <E p="extensions.ownerName">{ownerName}</E>
            <span className="font-normal text-onInkSoft"> · Owner</span>
          </p>
        </div>
      ) : null}
      {pillars.length > 0 && (
        <ul className="mt-6 grid gap-2.5">
          {pillars.map(({ p, i }) => (
            <li key={p.k || i} className="flex gap-2.5 text-[15px] leading-[1.5]">
              <Check size={16} weight="bold" className="mt-1 shrink-0 text-[color:var(--accent-2)]" aria-hidden="true" />
              <span>
                <b className="font-semibold text-onInk"><E p={`about.pillars.${i}.t`}>{p.t}</E></b>
                {p.d ? <> <span className="text-onInkSoft"><E p={`about.pillars.${i}.d`}>{p.d}</E></span></> : null}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  if (!feature) {
    return (
      <section id="about" data-frame-panel="about" className="bg-bgSoft px-5 py-16 sm:px-6 lg:py-24 xl:pr-[468px]">
        {block}
      </section>
    );
  }

  return (
    <section id="about" data-frame-panel="about" className="relative isolate flex flex-col bg-inkPanel lg:block lg:min-h-[660px]">
      <div className="relative h-[320px] overflow-hidden sm:h-[420px] lg:absolute lg:inset-0 lg:h-auto">
        <CoverImage url={feature} alt={`${content.brand.name} team`} sizes="100vw" />
      </div>
      {block}
    </section>
  );
}
