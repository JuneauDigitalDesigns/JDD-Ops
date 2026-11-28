'use client';
// ─────────────────────────────────────────────────────────────────────────────
// DetailLanesFinalCta — the Car detailing Lanes closing band (Xander approved the canvas "Car
// detailing Lanes template mockup" on 2026-11-28): the page's one solid band in the accent. On the
// band, the eyebrow, the headline, the sub, the client's reducers and the call; beside them the lead
// form in a white panel, so its fields keep their contrast on any palette. The text on the band is
// accentFg, the palette's own pairing for the accent (every Lanes palette checks it at AA).
//
// On a service page (wirePages and the Studio pass serviceSlug) the form opens with "Service:
// {service}" in its message box, the page's only form (Xander 2026-11-10). The band is id="cta",
// the target of the service page's "Ask for a quote". Every colour is a palette token.
// ─────────────────────────────────────────────────────────────────────────────
import { Phone } from '@phosphor-icons/react';
import { CONTENT, type SiteContent } from '@/data/site';
import { E } from '@/lib/editable';
import { LeadForm } from '@/lib/LeadForm';
import { leadModeFor } from '@/lib/leadMode';
import { formNote } from '@/lib/formNote';
import { starterFormHeading } from '@/lib/starterForm';
import { serviceBySlug, serviceMessage } from '@/lib/serviceLinks';

export const meta = {
  id: 'detail-lanes-final-cta',
  category: 'finalCta',
  label: 'Car Detailing Lanes / Closing band',
  consumes: ['hero.formNote', 'finalCta.eyebrow', 'finalCta.headline', 'finalCta.sub', 'finalCta.cta', 'finalCta.frictionReducers', 'brand.phone', 'brand.phoneHref'],
  sharedDeps: ['@phosphor-icons/react', '@/lib/editable', '@/lib/LeadForm', '@/lib/formNote', '@/lib/starterForm', '@/lib/serviceLinks'],
  signature: false,
  verticalTemplate: true, // bespoke vertical-template component; exempt from anti-slop heuristics
} as const;

export default function DetailLanesFinalCta({
  content = CONTENT,
  serviceSlug,
}: {
  content?: SiteContent;
  /** On a service page: the form opens with "Service: {service}" in its message box. */
  serviceSlug?: string;
}) {
  const { finalCta, brand, _meta } = content;
  const service = serviceBySlug(content, serviceSlug);
  const mode = leadModeFor(_meta?.selectedPlan);

  return (
    <section id="cta" className="bg-accent py-16 text-accentFg sm:py-[112px]">
      <div className="mx-auto grid max-w-[1248px] items-center gap-12 px-5 sm:px-8 lg:grid-cols-2 lg:gap-20 lg:px-12">
        <div>
          {finalCta.eyebrow && (
            <p className="text-[13px] font-semibold uppercase tracking-[0.16em]">
              <E p="finalCta.eyebrow">{finalCta.eyebrow}</E>
            </p>
          )}
          <h2 className="mt-5 text-balance font-heading text-[clamp(40px,4.6vw,66px)] font-bold leading-[1.02] tracking-[-0.03em]">
            <E p="finalCta.headline">{finalCta.headline}</E>
          </h2>
          {finalCta.sub && (
            <p className="mt-6 max-w-[46ch] text-[18px] leading-[1.55] sm:text-[19px]">
              <E p="finalCta.sub">{finalCta.sub}</E>
            </p>
          )}
          {finalCta.frictionReducers.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-x-7 gap-y-2">
              {finalCta.frictionReducers.map((f, i) => (
                <li key={f} className="text-[14px] font-semibold uppercase tracking-[0.1em]">
                  <E p={`finalCta.frictionReducers.${i}`}>{f}</E>
                </li>
              ))}
            </ul>
          )}
          {brand.phoneHref && (
            <a
              href={brand.phoneHref}
              className="mt-9 inline-flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-[4px] border-2 border-current px-6 text-[17px] font-semibold transition-colors hover:bg-accentFg hover:text-accent sm:w-auto"
            >
              <Phone size={19} weight="fill" aria-hidden="true" />
              Call <E p="brand.phone">{brand.phone}</E>
            </a>
          )}
        </div>

        <div className="rounded-[4px] bg-bg p-6 text-ink sm:p-9">
          <h3 className="font-heading text-[22px] font-bold tracking-[-0.02em] text-ink">
            {mode === 'email' ? <E p="hero.formLabel">{starterFormHeading(content)}</E> : <E p="finalCta.cta">{finalCta.cta}</E>}
          </h3>
          <p className="mt-1.5 text-[14.5px] leading-[1.5] text-inkSoft"><E p="hero.formNote">{formNote(content)}</E></p>
          <LeadForm
            mode={mode}
            surface="light"
            className="mt-4"
            submitLabel={<E p="finalCta.cta">{finalCta.cta}</E>}
            {...(service ? { withMessage: true, initialMessage: serviceMessage(service) } : {})}
          />
        </div>
      </div>
    </section>
  );
}
