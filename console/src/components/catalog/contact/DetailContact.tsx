'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailContact — details on the left, the shared LeadForm on the right, premium pass
// (2026-11-09, approved mockup's material). Mirrors HvacContact's structure: the phone in the
// display face, email and address with accent icons (brighten on hover), and the dark form card
// (ink-panel, rule border) with surface="dark" to match the final CTA's card rather than a white
// card on a dark page. The form POSTs {name, phone|email} to /api/contact; mode is plan-derived
// (starter -> email, growth/enterprise -> phone, D11). Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Envelope, MapPin, Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { starterFormHeading } from '@/lib/starterForm';

export const meta = {
  id: 'detail-contact',
  category: 'contact',
  label: 'Car Detailing / Contact',
  consumes: [
    'finalCta.cta', 'brand.phone', 'brand.phoneHref', 'brand.email', 'brand.address',
    'extensions.contactDetails',
  ],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/starterForm'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function DetailContact({ content = CONTENT }: { content?: SiteContent }) {
  const { brand, finalCta, extensions } = content;
  const mode = leadModeFor(content._meta?.selectedPlan);
  const mapsUrl = extensions.contactDetails?.mapsUrl;

  return (
    // Visual upgrade (Xander, 2026-11-26): the phone set large; the form and its message box unchanged.
    <section className="bg-bg py-16 sm:py-[112px]">
      <div className="mx-auto grid max-w-[1120px] items-start gap-10 px-5 sm:px-6 lg:grid-cols-[1fr_1fr] lg:gap-[72px]">
        <div className="min-w-0 space-y-5 text-[17px] text-ink sm:text-[18px]">
          <a href={brand.phoneHref} className="flex items-center gap-4 font-heading text-[clamp(30px,3.6vw,46px)] font-extrabold leading-none tracking-[-0.03em] transition-colors hover:text-accent">
            <Phone size={24} weight="fill" className="shrink-0 text-accent" aria-hidden="true" />
            <E p="brand.phone">{brand.phone}</E>
          </a>
          {brand.email && (
            <a href={`mailto:${brand.email}`} className="flex items-center gap-3 font-semibold text-inkSoft transition-colors [overflow-wrap:anywhere] hover:text-ink">
              <Envelope size={18} weight="bold" className="shrink-0 text-accent" aria-hidden="true" />
              <E p="brand.email">{brand.email}</E>
            </a>
          )}
          {mapsUrl ? (
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="flex items-start gap-3 text-inkSoft transition-colors hover:text-ink">
              <MapPin size={18} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
              <E p="brand.address">{brand.address}</E>
            </a>
          ) : (
            <div className="flex items-start gap-3 text-inkSoft">
              <MapPin size={18} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
              <E p="brand.address">{brand.address}</E>
            </div>
          )}
        </div>

        <div className="rounded-[12px] border border-rule bg-inkPanel p-6 text-onInk sm:p-[30px]">
          <h2 className="font-heading text-[21px] font-extrabold tracking-[-0.02em] text-onInk">
            {mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : <E p="finalCta.cta">{finalCta.cta}</E>}
          </h2>
          <LeadForm mode={mode} withMessage surface="dark" className="mt-3.5" submitLabel={<E p="finalCta.cta">{finalCta.cta}</E>} />
        </div>
      </div>
    </section>
  );
}
