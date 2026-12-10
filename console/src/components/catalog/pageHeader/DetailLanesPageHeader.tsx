'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailLanesPageHeader — the Car detailing Lanes opener for Services, About and Contact (Xander
// approved the canvas "Car detailing Lanes template mockup" on 2026-11-28): the words on the white
// at left (eyebrow, title, sub, the page's button) and the second hero photo at right, running to the
// page's right edge at the header's full height, nothing printed on it. On a phone the photo follows
// the words. With no photo the header is the words alone.
//
// Copy is per route: SiteContent.subpages[route].header, passed as `data` by wirePages; editPrefix
// keeps the fields inline-editable in the Studio. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type PageHeaderContent, type SiteContent } from '@/data/site';
import { CoverImage } from '@/lib/CoverImage';
import { E } from '@/lib/editable';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'detail-lanes-page-header',
  category: 'pageHeader',
  label: 'Car Detailing Lanes / Page header',
  consumes: ['subpages.*.header', 'images.hero.slides'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function DetailLanesPageHeader({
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
    <section id="page-header" className={`border-b border-rule bg-bg text-ink ${onPhoto ? 'lg:grid lg:min-h-[520px] lg:grid-cols-2' : ''}`}>
      <div
        className={`flex flex-col justify-center px-5 py-14 sm:px-8 sm:py-20 ${
          onPhoto ? 'lg:py-[88px] lg:pl-[max(48px,calc((100vw-1248px)/2+48px))] lg:pr-16' : 'mx-auto max-w-[1248px] lg:px-12 lg:py-[104px]'
        }`}
      >
        {data.eyebrow ? (
          <p className="text-[13px] font-semibold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
            {field('eyebrow', data.eyebrow)}
          </p>
        ) : null}
        <h1 className="mt-4 text-balance font-heading text-[40px] font-bold leading-[1.04] tracking-[-0.03em] text-ink sm:text-[clamp(46px,4.6vw,68px)]"><Fit ch={18}>
          {field('title', data.title)}
        </Fit></h1>
        {data.sub ? (
          <p className="mt-5 max-w-[50ch] text-[18px] leading-[1.6] text-inkSoft sm:text-[19px]">
            {field('sub', data.sub)}
          </p>
        ) : null}
        {data.cta ? (
          <div className="mt-8">
            <a
              href={data.cta.href}
              className="inline-flex min-h-[56px] items-center justify-center rounded-[4px] bg-accent px-6 text-[17px] font-semibold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-110 max-sm:w-full"
            >
              {data.cta.label}
            </a>
          </div>
        ) : null}
      </div>
      {onPhoto && (
        <div className="relative isolate h-[280px] overflow-hidden bg-bgSoft sm:h-[360px] lg:h-auto">
          <CoverImage url={photo!.url} alt={photo!.alt} sizes="(min-width: 1024px) 50vw, 100vw" priority avif />
        </div>
      )}
    </section>
  );
}
