'use client';
// ─────────────────────────────────────────────────────────────────────────────
// WashContact — pressure washing contact block (Xander approved the mockup 2026-11-18). Details on
// the left as a hairline list (phone, email, address; the address links to the map when intake gave
// a maps link), the shared LeadForm on the right in the white card, with the message box. The form
// POSTs {name, phone|email} to /api/contact: Starter captures email, Growth and Enterprise a phone,
// and onboard.js sets LEAD_DELIVERY_MODE to match. Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Envelope, MapPin, Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { starterFormHeading } from '@/lib/starterForm';

export const meta = {
  id: 'wash-contact',
  category: 'contact',
  label: 'Pressure Washing / Contact',
  consumes: [
    'finalCta.cta', 'brand.phone', 'brand.phoneHref', 'brand.email', 'brand.address',
    'extensions.contactDetails',
  ],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/starterForm'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function WashContact({ content = CONTENT }: { content?: SiteContent }) {
  const { brand, finalCta, extensions } = content;
  const mode = leadModeFor(content._meta?.selectedPlan);
  const mapsUrl = extensions.contactDetails?.mapsUrl;
  const row = 'flex items-start gap-3 border-b border-rule py-4';

  return (
    <section id="contact" className="bg-bg py-16 lg:py-24">
      <div className="mx-auto grid max-w-[1120px] items-start gap-10 px-5 sm:px-6 lg:grid-cols-[0.9fr_1.1fr] lg:gap-12">
        <div>
          <span className="block h-1 w-11 bg-[color:var(--accent-2)]" aria-hidden="true" />
          <div className="mt-6 border-t border-rule text-[16px] text-ink">
            {/* The phone set large, the first thing you see (visual upgrade, Xander 2026-11-26). */}
            <a href={brand.phoneHref} className={`${row} items-center font-heading text-[clamp(30px,3.4vw,44px)] font-bold leading-[1.05] tracking-[-0.02em]`}>
              <Phone size={30} weight="fill" className="shrink-0 text-accent" aria-hidden="true" />
              <E p="brand.phone">{brand.phone}</E>
            </a>
            {brand.email && (
              <a href={`mailto:${brand.email}`} className={`${row} font-semibold text-inkSoft transition-colors hover:text-ink`}>
                <Envelope size={18} weight="bold" className="mt-0.5 text-accent" aria-hidden="true" />
                <E p="brand.email">{brand.email}</E>
              </a>
            )}
            {mapsUrl ? (
              <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={`${row} text-inkSoft transition-colors hover:text-ink`}>
                <MapPin size={18} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                <E p="brand.address">{brand.address}</E>
              </a>
            ) : (
              <div className={`${row} text-inkSoft`}>
                <MapPin size={18} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                <E p="brand.address">{brand.address}</E>
              </div>
            )}
          </div>
        </div>

        <div className="shadow-brand-3 rounded-[14px] border border-rule bg-bg p-6 sm:p-7">
          <h2 className="font-heading text-[22px] font-bold tracking-[-0.016em] text-ink">
            {mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : <E p="finalCta.cta">{finalCta.cta}</E>}
          </h2>
          <LeadForm
            mode={mode}
            withMessage
            surface="light"
            className="mt-3.5"
            submitLabel={<E p="finalCta.cta">{finalCta.cta}</E>}
          />
        </div>
      </div>
    </section>
  );
}
