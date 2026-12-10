'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnPageHeader — opens Services, About, and Contact. Copy is per-route:
// SiteContent.subpages[route].header, passed as `data` by wirePages; Studio sets editPrefix so the
// fields stay inline-editable. Every colour is a palette token (the sun is the editable accent2
// slot). Fixed design, no skin.
//
// Visual upgrade (Xander, 2026-11-21, canvas "Lawn care template visual upgrade", his answer Q1):
// the second hero photo full-bleed under the same forest wash and scrim as Lawn's hero, service and
// town headers, the sun eyebrow, a display H1 up to 116px, the sub and the accent CTA. The sun glow
// and the forest-to-forest wash are gone. With no photo the band is flat forest; nothing is drawn
// in a photo's place.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type PageHeaderContent, type SiteContent } from '@/data/site';
import { CoverImage } from '@/lib/CoverImage';
import { E } from '@/lib/editable';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'lawn-page-header',
  category: 'pageHeader',
  label: 'Lawn / Page header',
  consumes: ['subpages.*.header', 'images.hero.slides'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function LawnPageHeader({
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
  // The photo is the second hero slide, as the HVAC, Roofing and Plumbing page headers'.
  const slides = content.images?.hero?.slides ?? [];
  const photo = slides[1] ?? slides[0];

  return (
    <section id="page-header" className="relative isolate overflow-hidden bg-inkPanel2 text-onInk">
      {photo?.url && (
        <>
          <div className="absolute inset-0 isolate overflow-hidden">
            <CoverImage url={photo.url} alt={photo.alt} sizes="100vw" priority />
          </div>
          {/* Forest wash: one grade for any client photo, as the hero's. */}
          <div className="absolute inset-0 bg-inkPanel2 opacity-35 mix-blend-color" aria-hidden="true" />
          {/* Scrim: on a phone it climbs from the bottom; on desktop heavy over the copy, light over the photo. */}
          <div
            className="absolute inset-0 lg:hidden"
            aria-hidden="true"
            style={{ background: 'linear-gradient(180deg, color-mix(in srgb, var(--ink-panel-2) 70%, transparent), color-mix(in srgb, var(--ink-panel-2) 92%, transparent) 70%)' }}
          />
          <div
            className="absolute inset-0 hidden lg:block"
            aria-hidden="true"
            style={{ background: 'linear-gradient(95deg, color-mix(in srgb, var(--ink-panel-2) 92%, transparent) 0%, color-mix(in srgb, var(--ink-panel-2) 70%, transparent) 46%, color-mix(in srgb, var(--ink-panel-2) 24%, transparent) 100%)' }}
          />
        </>
      )}
      <div className="relative mx-auto max-w-[1120px] px-5 py-16 sm:px-6 lg:py-[120px]">
        {data.eyebrow ? (
          <p className="mb-5 flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-2)]">
            <span className="h-[2px] w-[22px] rounded-full bg-current" aria-hidden="true" />
            {field('eyebrow', data.eyebrow)}
          </p>
        ) : null}
        <h1 className="text-balance font-heading text-[clamp(52px,8vw,116px)] font-extrabold leading-[0.98] tracking-[-0.025em] text-onInk"><Fit ch={18}>
          {field('title', data.title)}
        </Fit></h1>
        {data.sub ? (
          <p className="mt-5 max-w-[48ch] text-[17px] leading-[1.6] text-onInkSoft sm:text-[18px]">
            {field('sub', data.sub)}
          </p>
        ) : null}
        {data.cta ? (
          <a
            href={data.cta.href}
            className="mt-7 inline-flex items-center max-sm:w-full max-sm:justify-center rounded-[14px] bg-accent px-[22px] py-[14px] text-[16px] font-bold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98]"
            style={{ boxShadow: '0 10px 24px -8px color-mix(in srgb, var(--accent) 55%, transparent)' }}
          >
            {data.cta.label}
          </a>
        ) : null}
      </div>
    </section>
  );
}
