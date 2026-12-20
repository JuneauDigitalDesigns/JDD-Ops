'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingOwner — Estimate's owner block on the home page (Xander approved the canvas "Estimate template
// mockup: built on the business's own proof" on 2026-12-20, "Yes, as drawn"). The owner's own photo
// (else the crew or truck photo, never stock; a face only with its name) beside the About heading and
// the start of the story, with the owner's name under the photo. No photo: the words stand alone. No
// owner name and no photo: no section. Every word is the client's (about.title, about.story or
// about.body, extensions.ownerName); the link to the About page is the menu's own label, drawn as
// Estimate's outlined button. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';

export const meta = {
  id: 'roofing-owner',
  category: 'about',
  label: 'Roofing / Owner',
  consumes: ['about.title', 'about.story', 'about.body', 'extensions.ownerName', 'images.owner.portrait', 'images.crew.photo', 'nav'],
  sharedDeps: ['@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function RoofingOwner({ content = CONTENT }: { content?: SiteContent }) {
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
  const name = ownerName && (
    <>
      <E p="extensions.ownerName">{ownerName}</E>
      <span className="font-normal text-inkSoft"> · Owner</span>
    </>
  );

  return (
    <section id="owner" className="bg-bg py-16 lg:py-[104px]">
      <div className={`mx-auto grid max-w-[1120px] items-center gap-10 px-5 sm:px-6 ${photo ? 'lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] lg:gap-16' : ''}`}>
        {photo && (
          <figure className="m-0">
            <div className="relative isolate aspect-[4/5] w-full max-w-[460px] overflow-hidden rounded-[4px] bg-bgSoft">
              <CoverImage url={photo} alt={ownerPhoto ? ownerName! : `${content.brand.name} team`} sizes="(min-width: 1024px) 460px, 100vw" />
            </div>
            {name && <figcaption className="mt-3 text-[14px] font-bold text-ink">{name}</figcaption>}
          </figure>
        )}
        <div>
          <h2 className="font-heading text-[clamp(34px,4.6vw,52px)] font-extrabold leading-[0.98] tracking-[-0.024em] text-ink [text-wrap:balance]">
            <E p="about.title">{about.title}</E>
          </h2>
          <p className="mt-[22px] max-w-[52ch] text-[17px] leading-[1.7] text-inkSoft lg:text-[18px]">
            {story ? <E p={`about.story.${storyIndex}`}>{story}</E> : <E p="about.body">{about.body}</E>}
          </p>
          {!photo && name && <p className="mt-5 text-[14px] font-bold text-ink">{name}</p>}
          {aboutLink && (
            <a href="/about" className="mt-[26px] inline-block rounded-[4px] border-2 border-ink px-5 py-3 text-[15px] font-bold text-ink hover:bg-ink hover:text-bg">
              {aboutLink.label}
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
