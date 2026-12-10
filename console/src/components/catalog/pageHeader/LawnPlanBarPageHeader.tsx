'use client';
// ─────────────────────────────────────────────────────────────────────────────
// LawnPlanBarPageHeader — opens Services, About and Contact in Lawn Plan bar (canvas approved
// 2026-11-28). The hero's shape: a photo edge to edge with nothing on it (the second hero photo, else
// the first), then the title row on white: eyebrow, title and the page's line on the left; the phone,
// and the page's own button when it has one, in a column of their own beyond a thin line. Copy is per
// route: SiteContent.subpages[route].header, passed as `data` by wirePages (the page's name until
// that copy exists). No form here: the page's form is its closing band (or, on Contact, the page).
// ─────────────────────────────────────────────────────────────────────────────
import { Phone } from '@phosphor-icons/react';
import { CONTENT, type PageHeaderContent, type SiteContent } from '@/data/site';
import { CoverImage } from '@/lib/CoverImage';
import { E } from '@/lib/editable';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'lawn-planbar-page-header',
  category: 'pageHeader',
  label: 'Lawn / Plan bar page header',
  consumes: ['subpages.*.header', 'images.hero.slides', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@/lib/editable', '@phosphor-icons/react'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function LawnPlanBarPageHeader({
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
  const { brand } = content;
  const slides = content.images?.hero?.slides ?? [];
  const photo = slides[1]?.url ? slides[1] : slides[0];

  return (
    <section id="page-header" className="bg-bg">
      {photo?.url && (
        <div className="relative isolate h-[220px] overflow-hidden bg-bgSoft sm:h-[340px] lg:h-[400px]">
          <CoverImage url={photo.url} alt={photo.alt} sizes="100vw" priority position="object-[center_50%]" />
        </div>
      )}
      <div className="mx-auto grid max-w-[1280px] px-5 sm:px-8 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] lg:px-12">
        <div className="min-w-0 pb-8 pt-10 lg:py-14 lg:pr-12">
          {data.eyebrow ? (
            <p className="mb-4 text-[13px] font-bold uppercase tracking-[0.14em] text-[color:var(--accent-text)]">
              {field('eyebrow', data.eyebrow)}
            </p>
          ) : null}
          <h1 className="text-balance font-heading text-[44px] font-extrabold leading-[0.96] tracking-[-0.03em] text-ink sm:text-[clamp(54px,6.2vw,92px)] sm:leading-[0.95]"><Fit ch={18}>
            {field('title', data.title)}
          </Fit></h1>
          {data.sub ? (
            <p className="mt-5 max-w-[52ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[19px]">{field('sub', data.sub)}</p>
          ) : null}
        </div>
        <div className="flex min-w-0 flex-col justify-center gap-3 pb-10 lg:border-l lg:border-rule lg:py-14 lg:pl-12">
          {brand.phoneHref && brand.phone && (
            <a
              href={brand.phoneHref}
              className="inline-flex items-center justify-center gap-2.5 bg-accent px-6 py-4 font-heading text-[20px] font-extrabold tracking-[-0.01em] text-accentFg transition-[filter] hover:brightness-105 max-lg:self-start max-sm:self-stretch"
            >
              <Phone size={20} weight="fill" aria-hidden="true" />
              <E p="brand.phone">{brand.phone}</E>
            </a>
          )}
          {data.cta ? (
            <a
              href={data.cta.href}
              className="inline-flex items-center justify-center border-2 border-ink px-6 py-3.5 text-[17px] font-bold text-ink transition-colors hover:border-accent hover:text-[color:var(--accent-text)] max-lg:self-start max-sm:self-stretch"
            >
              {data.cta.label}
            </a>
          ) : null}
        </div>
      </div>
    </section>
  );
}
