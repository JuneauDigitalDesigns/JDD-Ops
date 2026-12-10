'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingDeskPageHeader — opens Services, About and Contact in Plumbing Front desk (canvas approved
// 2026-11-28). Xander's About header: the panel fills the top of the page under the nav, its words
// centred on the white (eyebrow, title, sub, the page's button), and the photo comes right under it
// as a band about half the hero's height, cropped to fill and never stretched, set in to the page's
// margins. Copy is per route: SiteContent.subpages[route].header, passed as `data` by wirePages.
//
// Two pages put their own content where this header would: the About section draws the client's
// About photo as this band (data-desk-about-photo), so this band steps aside there; and Contact's
// panel is the whole page header (data-desk-contact), so this header steps aside there. Both by the
// rules below. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type PageHeaderContent, type SiteContent } from '@/data/site';
import { CoverImage } from '@/lib/CoverImage';
import { E } from '@/lib/editable';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'plumbing-desk-page-header',
  category: 'pageHeader',
  label: 'Plumbing / Front desk page header',
  consumes: ['subpages.*.header', 'images.hero.slides'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@/lib/editable'],
  signature: false,
  verticalTemplate: true,
} as const;

/** The band steps aside where the About section draws the About photo; the header where Contact is the header. */
export const DESK_HEADER_RULES =
  'html:has([data-desk-about-photo]) [data-desk-band]{display:none!important}html:has([data-desk-contact]) [data-desk-header]{display:none!important}';

export default function PlumbingDeskPageHeader({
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
  const slides = content.images?.hero?.slides ?? [];
  const photo = slides[1]?.url ? slides[1] : slides[0];

  return (
    <section id="page-header" data-desk-header="" className="bg-bg">
      <style>{DESK_HEADER_RULES}</style>
      <div className="mx-auto grid max-w-[920px] justify-items-center gap-5 px-5 pb-10 pt-12 text-center sm:px-8 lg:pb-[72px] lg:pt-24">
        {data.eyebrow ? (
          <p className="text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">{field('eyebrow', data.eyebrow)}</p>
        ) : null}
        <h1 className="text-balance font-heading text-[34px] font-extrabold leading-[1.04] tracking-[-0.03em] text-ink sm:text-[clamp(40px,4.4vw,60px)]"><Fit ch={18}>
          {field('title', data.title)}
        </Fit></h1>
        {data.sub ? (
          <p className="max-w-[56ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[19px]">{field('sub', data.sub)}</p>
        ) : null}
        {data.cta ? (
          <a
            href={data.cta.href}
            className="mt-1 inline-flex items-center justify-center rounded-[6px] bg-accent px-[26px] py-[15px] text-[17px] font-bold text-accentFg transition-[transform,filter] hover:-translate-y-px hover:brightness-105 active:scale-[0.98] max-sm:w-full"
          >
            {data.cta.label}
          </a>
        ) : null}
      </div>

      {photo?.url && (
        <div data-desk-band="" className="mx-auto max-w-[1440px] px-5 sm:px-8 lg:px-12">
          <div className="relative isolate h-[220px] overflow-hidden rounded-[6px] bg-bgSoft sm:h-[300px] lg:h-[380px]">
            <CoverImage url={photo.url} alt={photo.alt} sizes="100vw" priority position="object-[center_45%]" />
          </div>
        </div>
      )}
    </section>
  );
}
