'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacFrameContact — the HVAC Full frame contact block (Xander approved the canvas "HVAC Full frame
// template mockup" on 2026-11-28). The phone set large, then the email and the address (never the
// street of a service-area business: lib/serviceLinks.ts displayAddress), and the shared LeadForm
// with its message box in a white card beside them. This page's form is the page's form, so it marks
// data-frame-norail and the form rail stays off here. The form POSTs {name, phone|email} to
// /api/contact; the plan sets its mode. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Envelope, MapPin, Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { starterFormHeading } from '@/lib/starterForm';
import { displayAddress } from '@/lib/serviceLinks';

export const meta = {
  id: 'hvac-frame-contact',
  category: 'contact',
  label: 'HVAC Full frame / Contact',
  consumes: ['finalCta.cta', 'brand.phone', 'brand.phoneHref', 'brand.email', 'brand.address', 'extensions.contactDetails', 'extensions.serviceAreaBusiness'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/starterForm', '@/lib/serviceLinks'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function HvacFrameContact({ content = CONTENT }: { content?: SiteContent }) {
  const { brand, finalCta, extensions } = content;
  const mode = leadModeFor(content._meta?.selectedPlan);
  const mapsUrl = extensions.contactDetails?.mapsUrl;
  const address = displayAddress(content);
  const row = 'flex items-start gap-3 border-b border-rule py-4';

  return (
    <section id="contact" data-frame-norail="" className="bg-bg py-16 lg:py-24">
      <div className="mx-auto grid max-w-[1280px] items-start gap-10 px-5 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14 xl:px-12">
        <div>
          <a href={brand.phoneHref} className="flex items-center gap-3.5 font-heading text-[clamp(34px,3.6vw,52px)] font-bold leading-[1.05] tracking-[-0.03em] text-ink">
            <Phone size={34} weight="fill" className="shrink-0 text-accent" aria-hidden="true" />
            <E p="brand.phone">{brand.phone}</E>
          </a>
          <div className="mt-7 border-t border-rule text-[16px] text-inkSoft">
            {brand.email && (
              <a href={`mailto:${brand.email}`} className={`${row} font-semibold transition-colors hover:text-ink`}>
                <Envelope size={18} weight="bold" className="mt-0.5 text-accent" aria-hidden="true" />
                <E p="brand.email">{brand.email}</E>
              </a>
            )}
            {address && (mapsUrl ? (
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={`${row} transition-colors hover:text-ink`}>
                <MapPin size={18} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                {address === brand.address ? <E p="brand.address">{brand.address}</E> : address}
              </a>
            ) : (
              <div className={row}>
                <MapPin size={18} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                {address === brand.address ? <E p="brand.address">{brand.address}</E> : address}
              </div>
            ))}
          </div>
        </div>

        <div className="shadow-brand-3 rounded-[18px] bg-bg p-6 ring-1 ring-rule sm:p-8">
          <h2 className="font-heading text-[22px] font-bold tracking-[-0.016em] text-ink">
            {mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : <E p="finalCta.cta">{finalCta.cta}</E>}
          </h2>
          <LeadForm mode={mode} withMessage surface="light" className="mt-3.5" submitLabel={<E p="finalCta.cta">{finalCta.cta}</E>} />
        </div>
      </div>
    </section>
  );
}
