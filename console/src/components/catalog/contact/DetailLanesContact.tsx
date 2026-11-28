'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailLanesContact — the Car detailing Lanes contact block (Xander approved the canvas "Car
// detailing Lanes template mockup" on 2026-11-28): the phone set large on the left with the email
// and address under it as rows split by hairlines (accent icons, no labels), and on the right the
// shared lead form straight on the white, with its message box. The contact page has no closing band:
// this form is the page's form. Mode is plan-derived (starter -> email, growth/enterprise -> phone,
// D11). A service-area business never shows its street (displayAddress). Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Envelope, MapPin, Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { starterFormHeading } from '@/lib/starterForm';
import { displayAddress } from '@/lib/serviceLinks';

export const meta = {
  id: 'detail-lanes-contact',
  category: 'contact',
  label: 'Car Detailing Lanes / Contact',
  consumes: [
    'finalCta.cta', 'brand.phone', 'brand.phoneHref', 'brand.email', 'brand.address',
    'extensions.contactDetails', 'extensions.serviceAreaBusiness',
  ],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/starterForm', '@/lib/serviceLinks'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function DetailLanesContact({ content = CONTENT }: { content?: SiteContent }) {
  const { brand, finalCta, extensions } = content;
  const mode = leadModeFor(content._meta?.selectedPlan);
  const mapsUrl = extensions.contactDetails?.mapsUrl;
  const address = displayAddress(content);
  const row = 'flex items-start gap-3 border-t border-rule py-[18px] text-[17px] text-inkSoft';
  const icon = 'mt-1 shrink-0 text-[color:var(--accent-text)]';
  const addressText = address === brand.address ? <E p="brand.address">{brand.address}</E> : address;

  return (
    <section className="bg-bg py-16 sm:py-[112px]">
      <div className="mx-auto grid max-w-[1248px] items-start gap-12 px-5 sm:px-8 lg:grid-cols-[5fr_6fr] lg:gap-24 lg:px-12">
        <div className="min-w-0">
          <a
            href={brand.phoneHref}
            className="flex items-center gap-3.5 font-heading text-[clamp(32px,3.4vw,46px)] font-bold leading-none tracking-[-0.03em] text-[color:var(--accent-text)] transition-opacity hover:opacity-80"
          >
            <Phone size={28} weight="fill" className="shrink-0" aria-hidden="true" />
            <E p="brand.phone">{brand.phone}</E>
          </a>
          <div className="mt-9 border-b border-rule">
            {brand.email && (
              <a href={`mailto:${brand.email}`} className={`${row} transition-colors [overflow-wrap:anywhere] hover:text-ink`}>
                <Envelope size={18} weight="bold" className={icon} aria-hidden="true" />
                <E p="brand.email">{brand.email}</E>
              </a>
            )}
            {address &&
              (mapsUrl ? (
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={`${row} transition-colors hover:text-ink`}>
                  <MapPin size={18} weight="fill" className={icon} aria-hidden="true" />
                  {addressText}
                </a>
              ) : (
                <div className={row}>
                  <MapPin size={18} weight="fill" className={icon} aria-hidden="true" />
                  {addressText}
                </div>
              ))}
          </div>
        </div>

        <div className="min-w-0">
          <h2 className="font-heading text-[24px] font-bold tracking-[-0.02em] text-ink">
            {mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : <E p="finalCta.cta">{finalCta.cta}</E>}
          </h2>
          <LeadForm mode={mode} withMessage surface="light" className="mt-4" submitLabel={<E p="finalCta.cta">{finalCta.cta}</E>} />
        </div>
      </div>
    </section>
  );
}
