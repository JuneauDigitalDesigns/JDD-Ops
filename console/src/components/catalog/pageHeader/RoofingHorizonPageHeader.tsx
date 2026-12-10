'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingHorizonPageHeader — opens Services, About and Contact in Roofing Horizon (canvas approved
// 2026-11-28). The hero's shape: the words on white (eyebrow and title on the left; the sub and the
// page's button on the right), then a wide photo with nothing on it (the second hero photo, else the
// first), then the lead form docked on the photo's lower edge. Copy is per route:
// SiteContent.subpages[route].header, passed as `data` by wirePages.
//
// The Contact page's own form is the page's form: RoofingHorizonContact marks the page
// (data-horizon-noform) and this header's docked form steps aside there, by the rule below.
// ─────────────────────────────────────────────────────────────────────────────
import { CONTENT, type PageHeaderContent, type SiteContent } from '@/data/site';
import { isOwnTrade } from '@/lib/townLinks';
import { CoverImage } from '@/lib/CoverImage';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { formNote } from '@/lib/formNote';
import { starterFormHeading } from '@/lib/starterForm';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'roofing-horizon-page-header',
  category: 'pageHeader',
  label: 'Roofing / Horizon page header',
  consumes: ['subpages.*.header', 'images.hero.slides', 'hero.formNote', 'hero.formLabel', 'finalCta.cta'],
  sharedDeps: ['@/lib/fitHeading', '@/lib/CoverImage', '@/lib/editable', '@/lib/LeadForm', '@/lib/formNote', '@/lib/starterForm', '@/lib/townLinks'],
  signature: false,
  verticalTemplate: true,
} as const;

/** The docked form steps aside on a page whose own content is the form (Contact). */
export const HORIZON_NOFORM_RULE = 'html:has([data-horizon-noform]) [data-horizon-dock]{display:none!important}';

export default function RoofingHorizonPageHeader({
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
  const mode = leadModeFor(content._meta?.selectedPlan);
  // Roofing's own form words for a roofing client; the client's own for anyone else.
  const own = isOwnTrade(content, 'Roofing');

  return (
    <section id="page-header" className="bg-bg">
      <style>{HORIZON_NOFORM_RULE}</style>
      <div className="mx-auto grid max-w-[1280px] gap-7 px-5 pb-10 pt-12 sm:px-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-16 lg:px-12 lg:pb-14 lg:pt-[72px]">
        <div className="min-w-0">
          {data.eyebrow ? (
            <p className="mb-5 flex items-center gap-3 text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)] lg:mb-6">
              <span className="h-[2px] w-[22px] shrink-0 bg-accent" aria-hidden="true" />
              {field('eyebrow', data.eyebrow)}
            </p>
          ) : null}
          <h1 className="text-balance font-heading text-[46px] font-extrabold leading-[0.94] tracking-[-0.02em] text-ink sm:text-[clamp(56px,7vw,104px)] sm:leading-[0.92]"><Fit ch={16}>
            {field('title', data.title)}
          </Fit></h1>
        </div>
        {(data.sub || data.cta) && (
          <div className="min-w-0 lg:pb-1.5">
            {data.sub ? (
              <p className="max-w-[46ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[19px]">{field('sub', data.sub)}</p>
            ) : null}
            {data.cta ? (
              <a
                href={data.cta.href}
                className="mt-6 inline-flex items-center justify-center rounded-[6px] bg-accent px-[26px] py-[15px] text-[17px] font-bold text-accentFg transition-[transform,filter] hover:-translate-y-px hover:brightness-105 active:scale-[0.98] max-sm:w-full"
              >
                {data.cta.label}
              </a>
            ) : null}
          </div>
        )}
      </div>

      {photo?.url && (
        <div className="relative isolate h-[240px] overflow-hidden bg-bgSoft sm:h-[380px] lg:h-[540px]">
          <CoverImage url={photo.url} alt={photo.alt} sizes="100vw" priority position="object-[center_45%]" />
        </div>
      )}

      <div data-horizon-dock="" className="mx-auto max-w-[1280px] px-3 sm:px-8 lg:px-12">
        <div className={`shadow-brand-3 relative z-[2] rounded-[10px] bg-bg p-5 sm:p-7 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2.5fr)] lg:items-start lg:gap-10 lg:px-8 lg:py-7 ${photo?.url ? '-mt-12 sm:-mt-20 lg:-mt-[104px]' : 'border border-rule'}`}>
          <div className="mb-5 lg:mb-0 lg:pt-1">
            <p className="font-heading text-[24px] font-extrabold leading-[1.05] tracking-[-0.01em] text-ink sm:text-[27px]">
              {mode === 'email' || !own ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : 'Storm damage?'}
            </p>
            <p className="mt-2 text-[15px] leading-[1.5] text-inkSoft">
              <E p="hero.formNote">{formNote(content)}</E>
            </p>
          </div>
          <LeadForm mode={mode} surface="light" layout="row" submitLabel={own ? 'Book an inspection' : <E p="finalCta.cta">{content.finalCta.cta}</E>} />
        </div>
      </div>
    </section>
  );
}
