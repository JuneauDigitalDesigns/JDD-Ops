'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailPageHeader — page opener for Services, About, and Contact. Copy is per-route:
// SiteContent.subpages[route].header, passed as `data` by wirePages; editPrefix keeps the fields
// inline-editable in the Studio. Every colour is a palette token (ink-panel, on-ink, accent, rule).
//
// Visual upgrade (Xander, 2026-11-26, canvas "Car detailing template visual upgrade", his answer Q1):
// centred over the second hero photo, desaturated as the home hero's, under the same plain
// top-to-bottom scrim (no spotlight vignette), with a SOLID accent bar on the eyebrow (Q2). With no
// photo the band is the plain dark soft band; nothing is drawn in a photo's place. Below 640px the
// button spans the width (the mobile alignment pass, 2026-11-26, kept word for word).
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type PageHeaderContent, type SiteContent } from '@/data/site';
import { CoverImage } from '@/lib/CoverImage';
import { E } from '@/lib/editable';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'detail-page-header',
  category: 'pageHeader',
  label: 'Car Detailing / Page header',
  consumes: ['subpages.*.header', 'images.hero.slides'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

/** The near-black panel at a given opacity, for the scrim. */
const panel = (pct: number) => `color-mix(in srgb, var(--ink-panel) ${pct}%, transparent)`;

export default function DetailPageHeader({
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
  // The photo is the second hero slide, as the other trades' page headers.
  const slides = content.images?.hero?.slides ?? [];
  const photo = slides[1] ?? slides[0];
  const onPhoto = Boolean(photo?.url);

  return (
    <section
      id="page-header"
      className={`relative isolate overflow-hidden border-b border-rule text-center ${onPhoto ? 'bg-inkPanel text-onInk' : 'bg-bgSoft text-ink'}`}
    >
      {onPhoto && (
        <>
          <div className="absolute inset-0 isolate overflow-hidden" style={{ filter: 'saturate(.82) contrast(1.06)' }}>
            <CoverImage url={photo!.url} alt={photo!.alt} sizes="100vw" priority />
          </div>
          <div
            className="absolute inset-0"
            aria-hidden="true"
            style={{ background: `linear-gradient(180deg, ${panel(76)}, ${panel(66)} 50%, ${panel(92)})` }}
          />
        </>
      )}
      <div className="relative mx-auto max-w-[1120px] px-5 py-16 sm:px-6 sm:py-[120px]">
        {data.eyebrow ? (
          <p className="flex items-center justify-center gap-2.5 text-[11.5px] font-semibold uppercase leading-none tracking-[0.26em] text-accent">
            <span className="h-[3px] w-7 shrink-0 rounded-sm bg-accent" aria-hidden="true" />
            {field('eyebrow', data.eyebrow)}
          </p>
        ) : null}
        <h1
          className={`mx-auto mt-5 text-balance font-heading text-[clamp(52px,8vw,116px)] font-extrabold leading-[0.98] tracking-[-0.02em] ${
            onPhoto ? 'text-onInk [text-shadow:0_3px_18px_rgba(0,0,0,0.35)]' : 'text-ink'
          }`}
        ><Fit ch={18}>
          {field('title', data.title)}
        </Fit></h1>
        {data.sub ? (
          <p className={`mx-auto mt-5 max-w-[48ch] text-[17px] leading-[1.65] sm:text-[18px] ${onPhoto ? 'text-onInkSoft' : 'text-inkSoft'}`}>
            {field('sub', data.sub)}
          </p>
        ) : null}
        {data.cta ? (
          <a
            href={data.cta.href}
            className="mt-7 inline-flex items-center max-sm:w-full max-sm:justify-center rounded-[8px] bg-accent px-[22px] py-[14px] font-heading text-[16px] font-extrabold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98] max-sm:w-full max-sm:justify-center"
            style={{ boxShadow: '0 10px 24px -8px color-mix(in srgb, var(--accent) 55%, transparent)' }}
          >
            {data.cta.label}
          </a>
        ) : null}
      </div>
    </section>
  );
}
