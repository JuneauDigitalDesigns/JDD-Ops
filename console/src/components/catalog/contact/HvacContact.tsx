'use client';
// ─────────────────────────────────────────────────────────────────────────────
// HvacContact — Northstar contact block, premium pass (2026-11-09), visual upgrade 2026-11-20 (canvas
// Contact board). Details on the left under a heavy rule, each beside a tinted icon square, the
// phone number set large; the shared LeadForm on the right in the white card under the accent bar.
// The form POSTs {name, phone|email} to /api/contact. Starter captures email; Growth and Enterprise
// capture a phone. onboard.js sets LEAD_DELIVERY_MODE to match, and owns the route. The mapsUrl
// link/div split is kept. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Envelope, MapPin, Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { starterFormHeading } from '@/lib/starterForm';

export const meta = {
  id: 'hvac-contact',
  category: 'contact',
  label: 'HVAC / Contact',
  consumes: [
    'finalCta.cta', 'brand.phone', 'brand.phoneHref', 'brand.email', 'brand.address',
    'extensions.contactDetails',
  ],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/starterForm'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function HvacContact({ content = CONTENT }: { content?: SiteContent }) {
  const { brand, finalCta, extensions } = content;
  const mode = leadModeFor(content._meta?.selectedPlan);
  const mapsUrl = extensions.contactDetails?.mapsUrl;
  const row = 'flex items-center gap-5 border-b border-rule py-[22px]';
  const ico = 'grid h-12 w-12 shrink-0 place-items-center rounded-[10px] bg-[color:var(--accent-2-soft)] text-accent';

  return (
    <section id="contact" className="bg-bg py-16 lg:py-[112px]">
      <div className="mx-auto grid max-w-[1120px] items-start gap-12 px-5 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:gap-[72px]">
        <div className="border-t-2 border-ink text-ink">
          <a href={brand.phoneHref} className={`${row} py-[26px]`}>
            <span className={ico} aria-hidden="true"><Phone size={22} weight="fill" /></span>
            <span className="font-heading text-[clamp(30px,3.8vw,48px)] font-semibold leading-none">
              <E p="brand.phone">{brand.phone}</E>
            </span>
          </a>
          {brand.email && (
            <a href={`mailto:${brand.email}`} className={`${row} min-w-0 text-[17px] font-semibold transition-colors hover:text-accent lg:text-[18px]`}>
              <span className={ico} aria-hidden="true"><Envelope size={22} weight="bold" /></span>
              <span className="min-w-0 break-words"><E p="brand.email">{brand.email}</E></span>
            </a>
          )}
          {mapsUrl ? (
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={`${row} text-[17px] font-semibold transition-colors hover:text-accent lg:text-[18px]`}>
              <span className={ico} aria-hidden="true"><MapPin size={22} weight="fill" /></span>
              <E p="brand.address">{brand.address}</E>
            </a>
          ) : (
            <div className={`${row} text-[17px] font-semibold lg:text-[18px]`}>
              <span className={ico} aria-hidden="true"><MapPin size={22} weight="fill" /></span>
              <E p="brand.address">{brand.address}</E>
            </div>
          )}
        </div>

        <div className="shadow-brand-3 w-full max-w-[540px] overflow-hidden rounded-[14px] border border-rule bg-bg lg:justify-self-end">
          <span className="accent-bar block !h-[5px] !w-auto !rounded-none" aria-hidden="true" />
          <div className="p-6 sm:px-8 sm:py-[30px]">
            <h2 className="font-heading text-[26px] font-semibold leading-[1.1] text-ink lg:text-[30px]">
              {mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : <E p="finalCta.cta">{finalCta.cta}</E>}
            </h2>
            <LeadForm
              mode={mode}
              withMessage
              surface="light"
              className="mt-5"
              submitLabel={<E p="finalCta.cta">{finalCta.cta}</E>}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
