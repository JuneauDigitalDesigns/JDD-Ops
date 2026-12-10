'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacPageHeader — Northstar page opener for Services, About, and Contact, premium pass
// (2026-11-09, approved mockup). Visual upgrade 2026-11-20 (canvas About and Contact boards): a flat
// NAVY band, no glow; the title large on the left (steel eyebrow, sub and CTA when the page has
// them), and the photo (the second hero slide under the navy wash) filling the right of the band
// to its edge, faded into the navy. On a phone the photo is a strip under the title. Copy is per-route:
// SiteContent.subpages[route].header, passed as `data` by wirePages. Studio sets editPrefix so the
// fields stay inline-editable. Every colour is a palette token.
// Desktop size (Xander, 2026-11-27): a long title broke over five or six lines at 1440, so the
// title tops out at 72px in a 58% column beside a 42% photo. Phones are unchanged.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type PageHeaderContent, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'hvac-page-header',
  category: 'pageHeader',
  label: 'HVAC / Page header',
  consumes: ['subpages.*.header', 'images.hero.slides'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function HvacPageHeader({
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
      <div className="relative mx-auto max-w-[1120px] px-5 py-14 sm:px-6 lg:py-[104px]">
        <div className={photo ? 'lg:max-w-[58%] lg:pr-10' : ''}>
          {data.eyebrow ? (
            <p className="mb-5 flex items-center gap-2.5 text-[12px] font-bold uppercase tracking-[0.16em] text-onInkSoft">
              <span className="accent-bar !h-[3px] !w-[34px]" aria-hidden="true" />
              {field('eyebrow', data.eyebrow)}
            </p>
          ) : null}
          <h1 className="font-heading text-[clamp(48px,5vw,72px)] font-semibold leading-[0.98] tracking-[-0.01em] text-onInk [text-wrap:balance]"><Fit ch={18}>
            {field('title', data.title)}
          </Fit></h1>
          {data.sub ? (
              <p className="mt-5 max-w-[46ch] text-[17px] leading-[1.6] text-onInkSoft sm:text-[18px]">
              {field('sub', data.sub)}
            </p>
          ) : null}
          {data.cta ? (
            <a
              href={data.cta.href}
              className="mt-7 inline-flex items-center max-sm:w-full max-sm:justify-center rounded-[10px] bg-accent px-[22px] py-[14px] text-[16px] font-bold text-accentFg transition-[transform,filter] hover:-translate-y-0.5 hover:brightness-105 active:scale-[0.98]"
              style={{ boxShadow: '0 10px 24px -8px color-mix(in srgb, var(--accent) 50%, transparent)' }}
            >
              {data.cta.label}
            </a>
          ) : null}
        </div>
      </div>
      {photo && (
        <div className="relative isolate h-[240px] overflow-hidden sm:h-[300px] lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[42%]">
          <CoverImage url={photo.url} alt={photo.alt} sizes="(min-width: 1024px) 42vw, 100vw" priority />
          <div className="absolute inset-0 bg-[color:var(--accent-2)] opacity-45 mix-blend-color" aria-hidden="true" />
          <div
            className="absolute inset-0 hidden lg:block"
            aria-hidden="true"
            style={{
              background:
                'linear-gradient(90deg, var(--ink-panel) 0%, color-mix(in srgb, var(--ink-panel) 35%, transparent) 38%, color-mix(in srgb, var(--ink-panel) 15%, transparent) 100%)',
            }}
          />
        </div>
      )}
    </section>
  );
}
