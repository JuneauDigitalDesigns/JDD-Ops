'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingDeskContact — Plumbing Front desk (canvas approved 2026-11-28). The desk is the page, as
// on home: a photo on the left with nothing printed on it, and the white panel on the right,
// overlapping its edge, holding the Contact page's own header words (subpages.contact.header), the
// phone set large, the email and the address the site may show (a link to the map when given), the
// opening hours, then Plumbing Standard's contact form with its message box on the soft surface.
//
// With header words here, the page header steps aside (data-desk-contact, PlumbingDeskPageHeader),
// so the page opens on this panel. Without them the page header stays and this panel skips them.
// On a phone the photo is a strip above the panel. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { CoverImage } from '@/lib/CoverImage';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { formNote } from '@/lib/formNote';
import { starterFormHeading } from '@/lib/starterForm';
import { displayAddress } from '@/lib/serviceLinks';
import { Fit } from '@/lib/fitHeading';

export const meta = {
  id: 'plumbing-desk-contact',
  category: 'contact',
  label: 'Plumbing / Front desk contact',
  consumes: [
    'subpages.*.header', 'images.hero.slides', 'finalCta.cta', 'brand.phone', 'brand.phoneHref', 'brand.email', 'brand.address', 'hero.formNote', 'hero.formLabel',
    'extensions.contactDetails', 'extensions.hours', 'extensions.serviceAreaBusiness',
  ],
  sharedDeps: ['@/lib/fitHeading', '@phosphor-icons/react', '@/lib/CoverImage', '@/lib/editable', '@/lib/LeadForm', '@/lib/formNote', '@/lib/starterForm', '@/lib/serviceLinks'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function PlumbingDeskContact({ content = CONTENT }: { content?: SiteContent }) {
  const { brand, finalCta, extensions } = content;
  const mode = leadModeFor(content._meta?.selectedPlan);
  const header = content.subpages?.contact?.header;
  const hasHeader = Boolean(header?.title?.trim());
  const mapsUrl = extensions.contactDetails?.mapsUrl;
  const address = displayAddress(content);
  const hours = Object.entries(extensions.hours ?? {}).filter(([d, h]) => d.trim() && h?.trim());
  const isAllDays = (d: string) => /^all$/i.test(d.trim());
  const slides = content.images?.hero?.slides ?? [];
  const photo = slides[1]?.url ? slides[1] : slides[0];
  const fact = 'transition-colors hover:text-[color:var(--accent-text)]';

  return (
    <section id="contact" {...(hasHeader ? { 'data-desk-contact': '' } : {})} className="relative isolate bg-bg">
      {photo?.url && (
        <div className="relative h-[260px] overflow-hidden bg-bgSoft sm:h-[380px] lg:absolute lg:inset-y-0 lg:left-0 lg:h-auto lg:w-[66%]">
          <CoverImage url={photo.url} alt={photo.alt} sizes="(min-width: 1024px) 66vw, 100vw" priority position="object-[center_45%]" />
        </div>
      )}

      <div className="relative z-[2] mx-auto max-w-[1344px] lg:px-12 lg:py-[72px]">
        <div className={`bg-bg px-5 pb-10 pt-8 sm:px-8 lg:ml-auto lg:max-w-[680px] lg:px-14 lg:pb-12 lg:pt-14 ${photo?.url ? '-mt-[60px] lg:mt-0' : ''}`}>
          {hasHeader && header && (
            <>
              {header.eyebrow ? (
                <p className="mb-4 text-[13px] font-bold uppercase tracking-[0.16em] text-[color:var(--accent-text)]">
                  <E p="subpages.contact.header.eyebrow">{header.eyebrow}</E>
                </p>
              ) : null}
              <h1 className="text-balance font-heading text-[34px] font-extrabold leading-[1.04] tracking-[-0.03em] text-ink sm:text-[clamp(38px,3.8vw,54px)]"><Fit>
                <E p="subpages.contact.header.title">{header.title}</E>
              </Fit></h1>
              {header.sub ? (
                <p className="mt-4 max-w-[52ch] text-[17px] leading-[1.6] text-inkSoft sm:text-[19px]">
                  <E p="subpages.contact.header.sub">{header.sub}</E>
                </p>
              ) : null}
            </>
          )}

          <a
            href={brand.phoneHref}
            className={`${hasHeader ? 'mt-6' : ''} inline-flex items-center gap-3 font-heading text-[26px] font-extrabold tracking-[-0.02em] text-ink transition-colors hover:text-[color:var(--accent-text)] sm:text-[34px]`}
          >
            <Phone size={26} weight="fill" className="text-accent" aria-hidden="true" />
            <E p="brand.phone">{brand.phone}</E>
          </a>
          <div className="mt-3 flex flex-col gap-1.5 text-[16px] text-inkSoft sm:flex-row sm:flex-wrap sm:gap-x-9">
            {brand.email && (
              <a href={`mailto:${brand.email}`} className={`break-all ${fact}`}><E p="brand.email">{brand.email}</E></a>
            )}
            {address && (mapsUrl ? (
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={fact}>
                {address === brand.address ? <E p="brand.address">{brand.address}</E> : address}
              </a>
            ) : (
              <span>{address === brand.address ? <E p="brand.address">{brand.address}</E> : address}</span>
            ))}
          </div>
          {hours.length > 0 && (
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 text-[16px] text-inkSoft">
              {hours.map(([d, h]) => (
                <div key={d} className="contents">
                  {!isAllDays(d) && <dt className="font-bold text-ink">{d}</dt>}
                  <dd className={isAllDays(d) ? 'col-span-2' : undefined}><E p={`extensions.hours.${d}`}>{h}</E></dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-7 rounded-[6px] bg-bgSoft p-5 sm:p-8">
            <h2 className="font-heading text-[22px] font-extrabold leading-[1.15] tracking-[-0.02em] text-ink sm:text-[24px]">
              {mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : <E p="finalCta.cta">{finalCta.cta}</E>}
            </h2>
            <p className="mt-1.5 text-[15px] leading-[1.5] text-inkSoft"><E p="hero.formNote">{formNote(content)}</E></p>
            <LeadForm
              mode={mode}
              withMessage
              surface="light"
              className="mt-4"
              submitLabel={<E p="finalCta.cta">{finalCta.cta}</E>}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
