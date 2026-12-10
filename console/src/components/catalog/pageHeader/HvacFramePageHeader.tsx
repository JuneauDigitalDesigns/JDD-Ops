'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFramePageHeader — the HVAC Full frame header for Services, About and Contact (Xander approved
// the canvas "HVAC Full frame template mockup" on 2026-11-28). The second hero photo (else the first)
// edge to edge, with the page's eyebrow, title, line and button on the solid block at its lower left;
// without a photo, the panel band. On a phone the photo comes first and the block follows it. It
// mounts the form rail (lib/FrameRail.tsx), which Contact switches off: its own form is the page's.
// Copy is per route: SiteContent.subpages[route].header, passed as `data` by wirePages; the Studio
// sets editPrefix so the fields stay editable. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type PageHeaderContent, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';
import { FrameRail } from '@/lib/FrameRail';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'hvac-frame-page-header',
  category: 'pageHeader',
  label: 'HVAC Full frame / Page header',
  consumes: ['subpages.*.header', 'images.hero.slides', 'hero.formLabel', 'hero.cta', 'hero.formNote', 'hero.eyebrow', 'brand.phone', 'brand.phoneHref', 'services.items', 'about.pillars', 'extensions.reviewBadge', 'extensions.profiles', 'extensions.serviceArea'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/FrameRail', '@/lib/CoverImage', '@/lib/editable', '@/lib/LeadForm', '@/lib/starterForm', '@/lib/formNote', '@/lib/ReviewCardLink', '@/lib/reviewLinks', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function HvacFramePageHeader({
  data,
  editPrefix,
  content = CONTENT,
}: {
  data: PageHeaderContent;
  editPrefix?: string;
  content?: SiteContent;
}) {
  const field = (name: string, value: string) => (editPrefix ? <E p={`${editPrefix}.${name}`}>{value}</E> : value);
  const slides = content.images.hero?.slides ?? [];
  const photo = slides[1] ?? slides[0];

  return (
    <section
      id="page-header"
      data-frame-top=""
      data-frame-panel="hero"
      className={`relative isolate flex flex-col bg-inkPanel text-onInk xl:z-30 ${photo ? 'lg:block lg:min-h-[640px]' : 'pt-[96px]'}`}
    >
      {photo && (
        <div className="relative h-[340px] overflow-hidden sm:h-[420px] lg:absolute lg:inset-0 lg:h-auto">
          <CoverImage url={photo.url} alt={photo.alt} sizes="100vw" priority />
        </div>
      )}
      <div
        className={`relative z-[2] bg-inkPanel px-5 py-10 sm:px-8 ${photo ? 'lg:absolute lg:bottom-12 lg:left-12 lg:max-w-[min(640px,calc(100%-96px))] lg:rounded-[6px] lg:p-11 xl:max-w-[min(640px,calc(100%-516px))]' : 'mx-auto w-full max-w-[1280px] xl:px-12 xl:pr-[468px]'}`}
      >
        {data.eyebrow ? (
          <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-[color:var(--accent-2)]">{field('eyebrow', data.eyebrow)}</p>
        ) : null}
        <h1 className="mt-3.5 font-heading text-[clamp(40px,4.4vw,64px)] font-bold leading-[1.02] tracking-[-0.03em] text-onInk"><Fit>
          {field('title', data.title)}
        </Fit></h1>
        {data.sub ? <p className="mt-4 max-w-[48ch] text-[17px] leading-[1.6] text-onInkSoft">{field('sub', data.sub)}</p> : null}
        {data.cta ? (
          <a
            href={data.cta.href}
            className="mt-7 inline-flex min-h-[54px] items-center max-sm:w-full max-sm:justify-center rounded-[12px] bg-accent px-6 text-[16px] font-semibold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98]"
          >
            {data.cta.label}
          </a>
        ) : null}
      </div>
      <FrameRail content={content} />
    </section>
  );
}
