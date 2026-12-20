'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingOwner — Split panel's owner, straight under the hero (canvas "Split panel template mockup:
// built on the business's own proof", 2026-12-20). It answers the hero's split with a second one: the
// photo fills one half (the owner's own, else the crew or truck photo, never stock; a face only with
// its name), the words sit on the soft ground in the other: the owner's name, the About heading, the
// start of the story and a 12px button to the About page under the menu's own label. No photo: the
// words stand alone in the band. No owner name and no photo: no section. Every colour is a palette
// token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';

export const meta = {
  id: 'plumbing-owner',
  category: 'about',
  label: 'Plumbing / Owner',
  consumes: ['about.title', 'about.story', 'about.body', 'extensions.ownerName', 'images.owner.portrait', 'images.crew.photo', 'nav'],
  sharedDeps: ['@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function PlumbingOwner({ content = CONTENT }: { content?: SiteContent }) {
  const { about, extensions, images, nav } = content;
  const ownerName = extensions.ownerName?.trim();
  // The client's own photo or nothing (Intake › Photos): the owner first, else the crew or truck.
  // A face is drawn only with its name (owner-crew-photos.test.mjs).
  const ownerPhoto = ownerName ? (images.owner?.portrait ?? '').trim() : '';
  const photo = ownerPhoto || (images.crew?.photo ?? '').trim();
  if (!ownerName && !photo) return null;
  const story = about.story?.find((p) => p?.trim());
  const storyIndex = story ? about.story!.indexOf(story) : -1;
  const aboutLink = nav.find((n) => n.href === '/about' && n.label?.trim());

  const words = (
    <div className="max-w-[520px]">
      {ownerName && (
        <p className="text-[15px] font-bold text-ink">
          <E p="extensions.ownerName">{ownerName}</E>
          <span className="font-normal text-inkSoft"> · Owner</span>
        </p>
      )}
      <h2 className={`text-balance font-heading text-[clamp(32px,3.8vw,46px)] font-extrabold leading-[1.04] tracking-[-0.022em] text-ink ${ownerName ? 'mt-4' : ''}`}>
        <E p="about.title">{about.title}</E>
      </h2>
      <p className="mt-5 text-[17px] leading-[1.7] text-inkSoft lg:text-[18px]">
        {story ? <E p={`about.story.${storyIndex}`}>{story}</E> : <E p="about.body">{about.body}</E>}
      </p>
      {aboutLink && (
        <a href="/about" className="mt-7 inline-block rounded-[12px] border-2 border-ink px-[22px] py-3 text-[15px] font-bold text-ink transition-colors hover:bg-ink hover:text-bg">
          {aboutLink.label}
        </a>
      )}
    </div>
  );

  if (!photo) {
    return (
      <section id="owner" className="bg-bgSoft py-16 lg:py-[96px]">
        <div className="mx-auto max-w-[1120px] px-5 sm:px-6">{words}</div>
      </section>
    );
  }

  return (
    <section id="owner" className="grid bg-bgSoft lg:grid-cols-2">
      <div className="relative isolate aspect-[4/3] overflow-hidden lg:aspect-auto lg:min-h-[520px]">
        <CoverImage url={photo} alt={ownerPhoto ? ownerName! : `${content.brand.name} team`} sizes="(min-width: 1024px) 50vw, 100vw" />
      </div>
      <div className="flex items-center px-5 py-14 sm:px-6 lg:px-16 lg:py-20">{words}</div>
    </section>
  );
}
