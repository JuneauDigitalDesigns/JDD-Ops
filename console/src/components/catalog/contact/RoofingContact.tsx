'use client';
// ─────────────────────────────────────────────────────────────────────────────
// RoofingContact — premium pass (2026-11-09, approved mockup's roofing language). Details on the
// left as a hairline list, the shared LeadForm on the right in a white card with the emphasis-
// colour top rule (the storm card's language) and the premium shadow, 6px lower corners. The
// form POSTs {name, phone|email} to /api/contact; mode is plan-derived (starter -> email,
// growth/enterprise -> phone, D11) so the Retell callback keeps working. The mapsUrl link/div
// split is kept. Colours are palette tokens (ink, ink-soft, rule, accent, --accent-2).
// ─────────────────────────────────────────────────────────────────────────────
import { Envelope, MapPin, Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { starterFormHeading } from '@/lib/starterForm';

export const meta = {
  id: 'roofing-contact',
  category: 'contact',
  label: 'Roofing / Contact',
  consumes: [
    'finalCta.cta', 'brand.phone', 'brand.phoneHref', 'brand.email', 'brand.address',
    'extensions.contactDetails',
  ],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/starterForm'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function RoofingContact({ content = CONTENT }: { content?: SiteContent }) {
  const { brand, finalCta, extensions } = content;
  const mode = leadModeFor(content._meta?.selectedPlan);
  const mapsUrl = extensions.contactDetails?.mapsUrl;
  // Visual upgrade (2026-11-21, canvas Contact board): each detail beside a square icon tile, the
  // phone set large, under a heavy rule.
  const row = 'flex items-center gap-5 border-b border-rule py-[22px]';
  const tile = 'grid h-12 w-12 shrink-0 place-items-center rounded-[4px] bg-bgSoft text-accent';

  return (
    <section id="contact" className="bg-bg py-16 lg:py-[120px]">
      <div className="mx-auto grid max-w-[1120px] items-start gap-12 px-5 sm:px-6 lg:grid-cols-[1fr_1.05fr] lg:gap-[72px]">
        <div className="min-w-0 border-t-2 border-ink text-ink">
          <a href={brand.phoneHref} className={`${row} py-[26px] font-heading text-[clamp(30px,3.8vw,50px)] font-extrabold leading-none tracking-[-0.03em]`}>
            <span className={tile} aria-hidden="true"><Phone size={22} weight="fill" /></span>
            <E p="brand.phone">{brand.phone}</E>
          </a>
          {brand.email && (
            <a href={`mailto:${brand.email}`} className={`${row} min-w-0 text-[17px] font-bold transition-colors hover:text-accent lg:text-[18px]`}>
              <span className={tile} aria-hidden="true"><Envelope size={22} weight="bold" /></span>
              <span className="min-w-0 break-all"><E p="brand.email">{brand.email}</E></span>
            </a>
          )}
          {mapsUrl ? (
            <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={`${row} text-[17px] font-bold transition-colors hover:text-accent lg:text-[18px]`}>
              <span className={tile} aria-hidden="true"><MapPin size={22} weight="fill" /></span>
              <E p="brand.address">{brand.address}</E>
            </a>
          ) : (
            <div className={`${row} text-[17px] font-bold lg:text-[18px]`}>
              <span className={tile} aria-hidden="true"><MapPin size={22} weight="fill" /></span>
              <E p="brand.address">{brand.address}</E>
            </div>
          )}
        </div>

        <div className="shadow-brand-3 w-full max-w-[540px] rounded-b-[6px] border border-t-[5px] border-rule border-t-[color:var(--accent-2)] bg-bg p-6 sm:px-8 sm:py-[30px] lg:justify-self-end">
          <h2 className="font-heading text-[26px] font-extrabold tracking-[-0.024em] text-ink lg:text-[30px]">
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
    </section>
  );
}
