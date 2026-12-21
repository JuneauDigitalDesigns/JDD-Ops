'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailOwner — Glass's owner, near the close (canvas "Glass template mockup: built on the business's
// own proof", 2026-12-20). Glass leads with the work, so the owner comes after the reviews as a compact
// card: the photo (the owner's own, else the crew or truck photo, never stock; a face only with its
// name) beside the owner's name, the About heading, the start of the story and a link to the About
// page under the menu's own label. No photo: the words fill the card. No owner name and no photo: no
// section. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';

export const meta = {
  id: 'detail-owner',
  category: 'about',
  label: 'Car Detailing / Owner',
  consumes: ['about.title', 'about.story', 'about.body', 'extensions.ownerName', 'images.owner.portrait', 'images.crew.photo', 'nav'],
  sharedDeps: ['@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function DetailOwner({ content = CONTENT }: { content?: SiteContent }) {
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

  return (
    <section id="owner" className="bg-bg pb-16 pt-4 sm:pb-[104px] sm:pt-8">
      <div className="mx-auto max-w-[860px] px-5 sm:px-6">
        <div
          className={`grid items-start gap-6 rounded-[8px] border border-[color:color-mix(in_srgb,var(--ink)_9%,transparent)] bg-[color:color-mix(in_srgb,var(--ink)_4%,transparent)] p-6 sm:p-8 ${photo ? 'sm:grid-cols-[150px_1fr] sm:gap-8' : ''}`}
        >
          {photo && (
            <div className="relative isolate aspect-[4/5] w-[120px] overflow-hidden rounded-[8px] bg-bgSoft sm:w-[150px]">
              <CoverImage url={photo} alt={ownerPhoto ? ownerName! : `${content.brand.name} team`} sizes="150px" />
            </div>
          )}
          <div>
            {ownerName && (
              <p className="text-[15px] font-bold text-ink">
                <E p="extensions.ownerName">{ownerName}</E>
                <span className="font-normal text-inkSoft"> · Owner</span>
              </p>
            )}
            <h2 className={`text-balance font-heading text-[clamp(26px,3vw,34px)] font-extrabold leading-[1.06] tracking-[-0.016em] text-ink ${ownerName ? 'mt-3' : ''}`}>
              <E p="about.title">{about.title}</E>
            </h2>
            <p className="mt-3.5 text-[16.5px] leading-[1.7] text-inkSoft">
              {story ? <E p={`about.story.${storyIndex}`}>{story}</E> : <E p="about.body">{about.body}</E>}
            </p>
            {aboutLink && (
              <a href="/about" className="mt-4 inline-block text-[15px] font-bold text-accent underline-offset-4 hover:underline">
                {aboutLink.label}
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
