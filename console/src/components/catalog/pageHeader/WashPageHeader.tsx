'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashPageHeader — pressure washing page opener for Services, About and Contact (Xander approved
// the mockup 2026-11-18). The wet-asphalt band of the home hero: lime clean line and eyebrow, the
// H1, the sub and the CTA, and on desktop a photo on the right (the second hero slide, else the
// first) cut by the clean line. Copy is per-route: SiteContent.subpages[route].header, passed as
// `data` by wirePages; Studio sets editPrefix so the fields stay inline-editable.
// Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type PageHeaderContent, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';

export const meta = {
  id: 'wash-page-header',
  category: 'pageHeader',
  label: 'Pressure Washing / Page header',
  consumes: ['subpages.*.header', 'images.hero.slides'],
  sharedDeps: ['@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function WashPageHeader({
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
  const slides = content.images.hero?.slides ?? [];
  const photo = slides[1] ?? slides[0];

  return (
    <section id="page-header" className="relative isolate overflow-hidden bg-inkPanel text-onInk">
      <div className={`mx-auto grid max-w-[1120px] items-center gap-8 px-5 py-12 sm:px-6 lg:py-[72px] ${photo ? 'lg:grid-cols-[1.1fr_0.9fr] lg:gap-12' : ''}`}>
        <div>
          <span className="block h-1 w-11 bg-[color:var(--accent-2)] [transform:skewX(-24deg)]" aria-hidden="true" />
          {data.eyebrow ? (
            <p className="mt-4 text-[13px] font-bold uppercase tracking-[0.14em] text-[color:var(--accent-2)]">
              {field('eyebrow', data.eyebrow)}
            </p>
          ) : null}
          <h1 className="mt-3.5 max-w-[18ch] font-heading text-[clamp(38px,4.8vw,62px)] font-bold leading-[1.02] tracking-[-0.022em] text-onInk">
            {field('title', data.title)}
          </h1>
          {data.sub ? (
            <p className="mt-4 max-w-[48ch] text-[17px] leading-[1.6] text-onInkSoft">
              {field('sub', data.sub)}
            </p>
          ) : null}
          {data.cta ? (
            <a
              href={data.cta.href}
              className="mt-7 inline-flex items-center max-sm:w-full max-sm:justify-center rounded-[8px] bg-accent px-6 py-[14px] text-[16px] font-semibold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98]"
              style={{ boxShadow: '0 10px 24px -8px color-mix(in srgb, var(--accent) 55%, transparent)' }}
            >
              {data.cta.label}
            </a>
          ) : null}
        </div>
        {photo && (
          <div className="shadow-brand-3 relative isolate hidden aspect-[4/3] overflow-hidden rounded-[14px] lg:block">
            <CoverImage url={photo.url} alt={photo.alt} sizes="(min-width: 1024px) 50vw, 100vw" priority />
            <div
              className="absolute inset-0 bg-[color:var(--accent-2)]"
              style={{ clipPath: 'polygon(70% 0, 71.2% 0, 59.2% 100%, 58% 100%)' }}
              aria-hidden="true"
            />
          </div>
        )}
      </div>
    </section>
  );
}
