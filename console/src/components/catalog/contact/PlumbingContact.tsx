'use client';
// ─────────────────────────────────────────────────────────────────────────────
// PlumbingContact — details on the left, the shared LeadForm on the right, premium pass
// (2026-11-09, approved mockup's shared language). Mirrors HvacContact's structure with plumbing's
// 20px card: the phone in the display face, email and address as hairline rows with accent icons,
// and the capture card on the brand shadow. The form POSTs {name, phone|email} to /api/contact;
// mode is plan-derived (starter -> email, growth/enterprise -> phone, D11).
// Every colour is a palette token. Fixed design, no skin.
//
// Visual upgrade (Xander, 2026-11-21, canvas "Plumbing template visual upgrade"): each detail is a
// soft rounded row with its icon in a round light-blue badge, the phone set large. The form and its
// message box are unchanged.
// ─────────────────────────────────────────────────────────────────────────────
import { Envelope, MapPin, Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { starterFormHeading } from '@/lib/starterForm';

export const meta = {
  id: 'plumbing-contact',
  category: 'contact',
  label: 'Plumbing / Contact',
  consumes: [
    'finalCta.cta', 'brand.phone', 'brand.phoneHref', 'brand.email', 'brand.address',
    'extensions.contactDetails',
  ],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/starterForm'],
  signature: false,
  verticalTemplate: true,
} as const;

export default function PlumbingContact({ content = CONTENT }: { content?: SiteContent }) {
  const { brand, finalCta, extensions } = content;
  const mode = leadModeFor(content._meta?.selectedPlan);
  const mapsUrl = extensions.contactDetails?.mapsUrl;
  const row = 'flex items-center gap-5 rounded-[20px] bg-bgSoft px-[22px] py-[18px]';
  const badge = 'grid h-[52px] w-[52px] shrink-0 place-items-center rounded-full bg-[color:var(--accent-2-soft)] text-accent';
  const address = brand.address?.trim();

  return (
    <section className="bg-bg py-16 lg:py-[112px]">
      <div className="mx-auto grid max-w-[1120px] items-start gap-10 px-5 sm:px-6 lg:grid-cols-[1fr_1fr] lg:gap-[72px]">
        <div className="flex min-w-0 flex-col gap-3.5 text-ink">
            <a href={brand.phoneHref} className={`${row} font-heading text-[clamp(26px,3.4vw,44px)] font-extrabold leading-none tracking-[-0.03em] transition-colors hover:text-accent`}>
              <span className={badge} aria-hidden="true"><Phone size={22} weight="fill" /></span>
              <E p="brand.phone">{brand.phone}</E>
            </a>
          {brand.email && (
            <a href={`mailto:${brand.email}`} className={`${row} break-all text-[17px] font-bold transition-colors hover:text-accent sm:text-[18px]`}>
              <span className={badge} aria-hidden="true"><Envelope size={22} weight="bold" /></span>
              <E p="brand.email">{brand.email}</E>
            </a>
          )}
          {address && (
            <>
              {mapsUrl ? (
                <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className={`${row} text-[17px] font-bold transition-colors hover:text-accent sm:text-[18px]`}>
                  <span className={badge} aria-hidden="true"><MapPin size={22} weight="fill" /></span>
                  <E p="brand.address">{address}</E>
                </a>
              ) : (
                <div className={`${row} text-[17px] font-bold sm:text-[18px]`}>
                  <span className={badge} aria-hidden="true"><MapPin size={22} weight="fill" /></span>
                  <E p="brand.address">{address}</E>
                </div>
              )}
            </>
          )}
        </div>

        <div className="shadow-brand-3 w-full max-w-[560px] rounded-[20px] border border-rule bg-bg p-6 sm:px-8 sm:pb-8 sm:pt-[30px] lg:justify-self-end">
          <h2 className="font-heading text-[28px] font-extrabold tracking-[-0.02em] text-ink">
            {mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : <E p="finalCta.cta">{finalCta.cta}</E>}
          </h2>
          <LeadForm mode={mode} withMessage surface="light" className="mt-3.5" submitLabel={<E p="finalCta.cta">{finalCta.cta}</E>} />
        </div>
      </div>
    </section>
  );
}
