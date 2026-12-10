'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingPageHeader — page opener for Services, About, and Contact. Copy is per-route:
// SiteContent.subpages[route].header, passed as `data` by wirePages; editPrefix keeps the fields
// inline-editable in the Studio. Every colour is a palette token. Fixed design, no skin.
//
// Visual upgrade (Xander, 2026-11-21, canvas "Plumbing template visual upgrade", his answer Q2):
// Plumbing's navy split panel, as its service page header: the copy on the deep navy, the second
// hero photo on the right under the same blue wash, the panel running into it. The eyebrow reads
// in the light blue, the sub in the soft white. With no photo the panel is the whole band; nothing
// is drawn in a photo's place.
// Desktop size (Xander, 2026-11-27): a long title broke over five or six lines at 1440, so the
// title tops out at 72px in a 58% column beside a 42% photo. Phones are unchanged.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type PageHeaderContent, type SiteContent } from '@/data/site';
import { CoverImage } from '@/lib/CoverImage';
import { E } from '@/lib/editable';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'plumbing-page-header',
  category: 'pageHeader',
  label: 'Plumbing / Page header',
  consumes: ['subpages.*.header', 'images.hero.slides'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function PlumbingPageHeader({
  data,
  editPrefix,
  content = CONTENT,
}: {
  data: PageHeaderContent;
  editPrefix?: string;
  content?: SiteContent;
}) {
  const field = (name: string, value: string) =>
    editPrefix ? <E p={`${editPrefix}.${name}`}>{value}</E> : value;
  // The photo is the second hero slide, as the HVAC and Roofing page headers'.
  const slides = content.images?.hero?.slides ?? [];
  const photo = slides[1] ?? slides[0];

  return (
    <section id="page-header" className="relative isolate overflow-hidden bg-inkPanel2 text-onInk">
      <div className="relative z-[1] mx-auto max-w-[1120px] px-5 py-14 sm:px-6 lg:py-[112px]">
        <div className={photo?.url ? 'lg:max-w-[58%] lg:pr-10' : ''}>
          {data.eyebrow ? (
            <p className="mb-5 flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-2)]">
              <span className="h-[2px] w-[22px] rounded-full bg-[color:var(--accent-2)]" aria-hidden="true" />
              {field('eyebrow', data.eyebrow)}
            </p>
          ) : null}
          <h1 className="text-balance font-heading text-[clamp(52px,5vw,72px)] font-extrabold leading-[0.98] tracking-[-0.025em] text-onInk"><Fit ch={18}>
            {field('title', data.title)}
          </Fit></h1>
          {data.sub ? (
            <p className="mt-5 max-w-[46ch] text-[17px] leading-[1.65] text-onInkSoft sm:text-[18px]">
              {field('sub', data.sub)}
            </p>
          ) : null}
          {data.cta ? (
            <a
              href={data.cta.href}
              className="mt-7 inline-flex items-center max-sm:w-full max-sm:justify-center rounded-full bg-accent px-[24px] py-[14px] text-[16px] font-bold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98]"
              style={{ boxShadow: '0 10px 24px -8px color-mix(in srgb, var(--accent) 50%, transparent)' }}
            >
              {data.cta.label}
            </a>
          ) : null}
        </div>
      </div>
      {photo?.url && (
        <div className="relative isolate h-[220px] overflow-hidden sm:h-[280px] lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[42%]">
          <CoverImage url={photo.url} alt={photo.alt} sizes="(min-width: 1024px) 42vw, 100vw" priority />
          {/* Blue wash: one grade for any client photo, as the service header's. */}
          <div className="absolute inset-0 bg-accent opacity-40 mix-blend-color" aria-hidden="true" />
          {/* Seam: the panel runs into the photo. Top-down on a phone, left-to-right on desktop. */}
          <div
            className="absolute inset-0 lg:hidden"
            aria-hidden="true"
            style={{ background: 'linear-gradient(180deg, var(--ink-panel-2), transparent 45%)' }}
          />
          <div
            className="absolute inset-0 hidden lg:block"
            aria-hidden="true"
            style={{ background: 'linear-gradient(90deg, var(--ink-panel-2) 0%, color-mix(in srgb, var(--ink-panel-2) 50%, transparent) 26%, transparent 55%)' }}
          />
        </div>
      )}
    </section>
  );
}
